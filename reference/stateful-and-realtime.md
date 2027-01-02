---
title: "Stateful Affinity, Files & Live Engine"
description: "Deep dive into 55-day sharded LRU + SQLite/PostgreSQL affinity, thoughtSignature isolation, Store-and-Forward Files singleflight/GCS GC, and Dual-Gen Live stop-loss."
---

# Stateful Affinity, Files & Live Engine

## 55-Day Stateful Affinity (`internal/affinity`)

Google's Paid Tier retains server-side interaction and resource state for up to **55 days** scoped strictly to the originating Google project. GemMux keeps the read path lock-minimal and zero-blocking while guaranteeing restart survival:

```mermaid
flowchart LR
    Req["Incoming Stateful<br/>Request"] --> LRU["Sharded Memory-LRU<br/>(Read Path: 0 DB Block)"]
    LRU -- "Miss" --> DB[("SQLite WAL / PostgreSQL<br/>resource_affinity")]
    Create["New Resource ID"] -- "Sync Commit<br/>(background: true)" --> DB
    Create -- "Async Batch Channel<br/>(Interactive)" --> DB
    Create --> LRU
```

- **Covered Resource Families**: `interactions` (`GET`/`DELETE`/`/cancel`/`:cancel`), `cachedContents`, `batches`, `voices`, `agents`, `environments`, `fileSearchStores`, `operations`, and `webhooks`.
- **Multi-Tenant `token_id` Ownership (`404`)**: Every `resource_affinity` record stores the creating client's `token_id`. Cross-token requests to stateful subroutes (`GET`/`DELETE`/`/cancel`) or stateful body references (`previous_interaction_id`, `previous_response_id`, `cachedContent`) are rejected with HTTP `404`.
- **Warm Boot**: On startup, GemMux preloads the most recent 7 days of active records into the sharded LRU and falls back to indexed DB lookup for older records up to 55 days.
- **`thoughtSignature` Family Isolation**: AI Studio and Google Cloud Gemini platform (formerly Vertex AI) encrypt `thoughtSignature` tokens with incompatible key domains. Whenever a request contains `thoughtSignature` (or pins an existing resource), `internal/scheduler` locks `PinBackendFamily` and strictly forbids `AI Studio <-> Vertex AI` failover.

## Store-and-Forward Files Engine (`internal/files`)

`/upload/v1beta/files` terminates Google's Resumable Upload protocol locally and bridges virtual `files/gmux_*` URIs onto whichever upstream project executes inference:

1. **First-Chunk 4 KB Magic-Byte Sniffing**: `gemmux-sdk/resumable.ValidateMagicAndMIME` inspects the leading 4,096 bytes against Google's official MIME allowlist before committing bytes, rejecting forged extensions with `415`.
2. **Token-Scoped Upload, SHA-256 Deduplication & Deletion**: Resumable upload sessions, streaming SHA-256 deduplication, metadata reads (`GET /v1beta/files/{id}`), and deletions (`DELETE /v1beta/files/{id}` via `DeleteFileForToken`) are strictly scoped to the owning `token_id`; cross-token access returns HTTP `404` and never cross-exposes virtual file IDs.
3. **Abandoned Upload Reaper & 85% Watermark LRU**: Idle upload sessions are reaped after `files.upload_idle_min` (default `30 min`). When local staging exceeds 85% of `files.max_local_bytes`, already-pushed copies are evicted LRU-first.
4. **`singleflight.Group` Lazy Push**: Concurrent prompts referencing the same 500 MB video against the same target key or GCS bucket coalesce into a single streaming upload (`< 8 MiB` RAM via `io.Pipe`).
5. **Multi-Region Vertex GCS, Tenant Ownership & Mandatory `mimeType` Backfill**: `ResolveForTokenCandidateWithModel` verifies `token_id` ownership before selecting the channel bucket matching `vertexnorm.RegionForModel(model, ch.DefaultLocation)` via `ch.BucketForLocation(loc)` (`gcs_buckets` → `gcs_bucket` fallback), injects the mandatory `mimeType` field alongside every `gs://` URI, enforces `files.gcs_max_active_bytes`, runs active 48-hour GC, and probes every configured bucket at startup (`ProbeGCSLifecycle`) for a 2-day Lifecycle Delete rule on `gemmux-tmp/`.
6. **AI Studio 20 GB Storage Overflow Rotation**: If an AI Studio key returns project file-quota overflow, the scheduler rotates transparently to the next project key.

## Dual-Generation Live & Disconnect Stop-Loss (`internal/live`)

- **WebSocket Proxying & `pinned_upstream` Enforcement**: Supports both `WSS /v1beta/interactions/live` (`ModeLiveInteractions`) and `WSS .../BidiGenerateContent` (`ModeBidiGenerateContent`), tunneling through each channel's configured `proxy_url`. Both Live WebSocket and Audio (`/v1/audio/*`) handlers enforce the client token's `pinned_upstream` constraint during candidate selection.
- **15-Second Spend Pulse & Watchdog**: Every `live.billing_pulse_sec` seconds, active sessions settle incremental audio/video/world rendering spend (including `genie-4` at `$6.00/min` = `$0.10/sec`) against the ledger and tear down the socket immediately if budget, `max_session_minutes`, or `silence_timeout_sec` is exceeded.
- **Proactive Unexpected-Disconnect `interaction.complete`**: If the downstream client read loop returns an error on `ModeLiveInteractions` (e.g. crashed browser tab or dropped mobile network), GemMux writes `sdklive.BuildCompleteFrame(interactionID)` directly to the upstream Google WebSocket (with a 2-second write deadline) before closing, immediately halting server-side continuous billing.
- **WebRTC Isolation, Lease Binding & Proxy Gating**: `POST`/`DELETE /v1beta/interactions/{id}/auth_tokens` enforces `token_id` ownership (`404` on cross-token access) and rejects revoked/disabled tokens with `401`. `POST /v1beta/interactions/{id}:webrtc` validates the ephemeral `auth_token` (`401` if invalid/expired or if the owning client token is revoked/disabled) and enforces interaction lease binding (`403` if `auth_token` is not bound to `{id}`). Both `:webrtc` and `/auth_tokens` return HTTP `422` whenever the pinned or target channel configures `proxy_url` (or `live.allow_webrtc_direct: false`), preventing broken UDP hole-punching in proxied networks.
