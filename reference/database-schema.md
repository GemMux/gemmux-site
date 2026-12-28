---
title: "Storage Schema & Redis Lua"
description: "Complete reference of GemMux's SQLite WAL / PostgreSQL tables and atomic Redis Lua distributed deposit gate."
---

# Storage Schema & Redis Lua

GemMux defaults to zero-dependency pure-Go `modernc.org/sqlite` (`journal_mode=WAL`, busy timeout) at `server.sqlite_path`, and optionally supports pure-Go **PostgreSQL** (`github.com/jackc/pgx/v5/stdlib`) + **Redis Lua** (`github.com/redis/go-redis/v9`) under `storage:` for multi-replica clusters.

## Relational Tables (SQLite WAL & PostgreSQL)

### 1. `usage_logs`

Records every settled inference, audio, and live-session pulse event:

| Column | Purpose |
| :--- | :--- |
| `id`, `request_id` | Monotonic audit log ID and request/session correlation ID |
| `token_id`, `channel_id`, `key_id`, `backend_family` | Downstream token and originating `aistudio` / `vertex` target |
| `protocol`, `model`, `upstream_model`, `service_tier` | Protocol family, requested alias vs upstream model, tier (`flex`/`standard`/`priority`) |
| `input_tokens`, `cached_tokens`, `output_tokens`, `thinking_tokens` | Usage breakdown extracted from `usageMetadata` / Interactions `usage` |
| `cost_usd`, `status_code`, `latency_ms`, `created_at` | Settled USD cost, HTTP status, duration, UTC timestamp |

### 2. `spend_buckets`

Aggregates daily (`YYYY-MM-DD`), monthly (`YYYY-MM`), and lifetime spend per scope (`channel` or `token`) for O(1) budget enforcement and deduplicated webhook alerts (`50%`, `80%`, `100%`).

### 3. `active_background_deposits`

Stores restart-durable deposit reservations for asynchronous `background: true` jobs (such as Deep Research):

| Column | Purpose |
| :--- | :--- |
| `interaction_id` (`PRIMARY KEY`) | Upstream Google interaction ID |
| `channel_id`, `token_id` | Scopes holding the concurrent background deposit |
| `deposit_usd`, `created_at` | Reserved USD reloaded on boot and released upon terminal poll/cancel/delete |

### 4. `resource_affinity`

Persists 55-day stateful routing pins synchronized with the sharded Memory-LRU:

| Column | Purpose |
| :--- | :--- |
| `resource_id` (`PRIMARY KEY`) | Canonical stateful resource ID |
| `resource_type` | `interaction`, `cached_content`, `batch`, `voice`, `agent`, `environment`, `file_search_store`, `operation`, `webhook` |
| `backend_family`, `channel_id`, `key_id`, `project_id` | Exact backend family & originating project pin |
| `expires_at` | 55-day expiration horizon |

### 5. `file_entries` & `file_upstream_maps`

- **`file_entries`**: Virtual `gmux_id`, owning `token_id`, streaming `sha256`, verified `mime_type`, `size_bytes`, `local_path`, `local_evicted`, and 48-hour `expires_at`.
- **`file_upstream_maps`**: Maps `(gmux_id, backend_key_or_bucket)` to the upstream AI Studio File URI or multi-region Vertex `gs://bucket/gemmux-tmp/...` URI, driving `singleflight` deduplication and active 48-hour GCS GC.

## Distributed Redis Lua Deposit Gate (`internal/ledger/redis_gate.go`)

When `storage.redis_url` is configured, all GemMux replicas share atomic budget & concurrency admission through two server-side Lua scripts:
- **Acquire Script**: Atomically evaluates both `channel` and `token` daily/monthly spend + inflight deposits + concurrency/background-concurrency counts across all replicas, writing a lease key with `storage.redis_lease_ttl_sec` (default `900s`) so crashed nodes cannot leak concurrency slots permanently.
- **Release / Settle Script**: Atomically removes the lease, decrements inflight deposit and concurrency counters, and increments shared daily/monthly spend buckets in a single round-trip.
