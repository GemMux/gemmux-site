---
title: "Store-and-Forward Files & GCS"
description: "How GemMux decouples file uploads from upstream backends with magic-byte validation, SHA-256 deduplication, singleflight lazy push, Vertex mimeType backfill, and 48h GCS GC."
---

# Store-and-Forward Files & GCS

Google AI Studio Files API URIs (`https://generativelanguage.googleapis.com/v1beta/files/...`) are bound to one API key's project, while Google Cloud Vertex AI requires `gs://bucket/object` URIs **plus an explicit matching `mimeType`**. If a client uploads a 500 MB video directly to one AI Studio key and that key hits `429`, traditional proxies fail immediately.

GemMux solves this with a hardened **Store-and-Forward Files Engine** (`internal/files` + `sdk/resumable`).

## Upload & Lazy Push Lifecycle

```mermaid
flowchart LR
    C["Client Resumable Upload (/upload/v1beta/files)"] --> V["4 KB Magic-Byte + MIME Allowlist + SHA-256 Dedup"]
    V --> S[("Local Temp Cache + SQLite file_entries")]
    S --> ID["Return Virtual URI: files/gmux_xxx"]
    ID --> Q["Inference Request (1..N Concurrent Calls)"]
    Q --> SF["singleflight.Group (gmux_id + target_backend)"]
    SF --> AS["AI Studio Files API (io.Pipe Streaming)"]
    SF --> VX["Vertex GCS JSON API + Auto mimeType Backfill"]
```

### Security & Storage Guardrails

1. **4 KB Magic-Byte + Official MIME Allowlist**: Every upload is sniffed from its first 4 KB against official Google supported media types (PDF, PNG/JPEG/WebP, MP3/WAV/AAC/FLAC/OGG, MP4/WebM/MOV, plain text/code). Spoofed extensions or disallowed binaries are rejected before hitting disk.
2. **Per-Type & Global Caps**: Enforces `files.max_file_bytes` (`2 GiB`), `files.max_pdf_bytes` (`50 MiB`), `files.max_local_bytes` (`20 GiB` with **85% watermark LRU eviction** of already-pushed copies), and `files.gcs_max_active_bytes` (`50 GiB` active Vertex GCS ceiling).
3. **Streaming SHA-256 Deduplication & Idle Chunk Reaper**: Identical content uploaded by the same client token deduplicates cleanly on disk; abandoned resumable upload sessions are reaped after `files.upload_idle_min` (`30 min`).
4. **Concurrency Stampede Protection (`singleflight.Group`)**: If a client uploads a 500 MB video (`files/gmux_abc`) and fires 4 parallel questions simultaneously, GemMux deduplicates the upstream push via `singleflight.Group` keyed on `{gmux_id, target_key_or_bucket}`—streaming the file once via `io.Pipe` instead of 4×.
5. **Vertex AI Mandatory `mimeType` Backfill**: Stored `mime_type` in `file_entries` is automatically injected alongside every rewritten `gs://` `fileUri` so Vertex AI never rejects with `400 Missing mimeType`.
6. **AI Studio 20 GB Quota Overflow Rotation**: When an AI Studio key returns storage quota exhaustion, GemMux seamlessly rotates to another healthy key in the pool and re-streams from local cache.

## Vertex GCS 48-Hour Garbage Collection & Startup Lifecycle Probe

AI Studio auto-deletes files after 48 hours, whereas objects pushed to your Google Cloud Storage bucket (`upstreams.vertex[].gcs_bucket`) accrue cloud storage fees if left orphaned.

GemMux enforces dual protection:
- **Active 48h GC Goroutine**: Tracks every object pushed under `files.gcs_prefix` (`gemmux-tmp/`) in `file_upstream_maps` and issues authenticated GCS `DELETE` calls via the channel's `proxy_url` once expired.
- **Startup Bucket Lifecycle Probe**: At boot, GemMux inspects each configured Vertex bucket's Lifecycle policy via the GCS JSON REST API. If no `<= 2 day` expiration rule covers `gemmux-tmp/`, GemMux surfaces an actionable warning and copy-paste `gcloud` command in the WebUI **Live & Files** tab (`GET /api/admin/v1/files`).
