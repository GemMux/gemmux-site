---
title: "SQLite Ledger Schema"
description: "Complete reference of GemMux's SQLite WAL tables covering usage logs, spend buckets, background deposits, 55-day resource affinity, and file mappings."
---

# SQLite Ledger Schema

GemMux initializes all tables automatically inside `server.sqlite_path` (`./data/gemmux.db`) in pure-Go `modernc.org/sqlite` with `journal_mode=WAL` enabled.

## Core Tables

### 1. `usage_logs`

Records every settled inference, audio, and live-session pulse event for auditing and console display:

| Column | Type | Purpose |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY` | Monotonic audit log ID |
| `request_id` | `TEXT` | Correlation ID for the request or live session |
| `token_id` | `TEXT` | Downstream client token identifier |
| `channel_id` / `key_id` | `TEXT` | Originating AI Studio or Vertex AI upstream target |
| `backend_family` | `TEXT` | `aistudio` or `vertex` |
| `protocol` | `TEXT` | `native`, `openai`, `anthropic`, `audio`, `live` |
| `model` / `upstream_model` | `TEXT` | Requested alias vs upstream Google model ID |
| `service_tier` | `TEXT` | `flex` (`0.5×`), `standard` (`1.0×`), `priority` (`1.8×`) |
| `input_tokens`, `cached_tokens`, `output_tokens`, `thinking_tokens` | `INTEGER` | Token breakdown extracted from `usageMetadata` |
| `cost_usd` | `REAL` | Settled USD cost |
| `status_code` / `latency_ms` | `INTEGER` | Upstream HTTP status and total duration |
| `created_at` | `DATETIME` | UTC settlement timestamp |

### 2. `spend_buckets`

Aggregates daily (`YYYY-MM-DD`), monthly (`YYYY-MM`), and lifetime spend per scope (`channel` or `token`) for fast O(1) budget enforcement and webhook threshold deduplication (`50%`, `80%`, `100%`).

### 3. `active_background_deposits`

Stores restart-durable deposit reservations for asynchronous `background: true` jobs (such as Deep Research):

| Column | Type | Purpose |
| :--- | :--- | :--- |
| `interaction_id` | `TEXT PRIMARY KEY` | Upstream Google interaction ID |
| `channel_id` / `token_id` | `TEXT` | Scopes whose concurrent budget holds the deposit |
| `deposit_usd` | `REAL` | Reserved USD amount reloaded on gateway boot |
| `created_at` | `DATETIME` | Creation timestamp (released upon terminal poll/cancel/delete) |

### 4. `resource_affinity`

Persists 55-day stateful routing pins (`interactions`, `cachedContents`, `batches`, `voices`, `agents`, `environments`, `fileSearchStores`) synchronized with the in-memory sharded LRU:

| Column | Type | Purpose |
| :--- | :--- | :--- |
| `resource_id` | `TEXT PRIMARY KEY` | Canonical stateful resource identifier |
| `resource_type` | `TEXT` | `interaction`, `cached_content`, `batch`, `voice`, `agent`, `environment`, `file_search_store` |
| `backend_family` | `TEXT` | `aistudio` or `vertex` (enforces strict isolation) |
| `channel_id` / `key_id` / `project_id` | `TEXT` | Exact project & key ownership pin |
| `expires_at` | `DATETIME` | 55-day default expiration horizon |

### 5. `file_entries` & `file_upstream_maps`

- **`file_entries`**: Tracks virtual `gmux_id`, owning `token_id`, streaming `sha256`, verified `mime_type`, `size_bytes`, local path, `local_evicted` flag, and 48-hour `expires_at`.
- **`file_upstream_maps`**: Maps `(gmux_id, backend_key_or_bucket)` to the upstream AI Studio File URI or Vertex `gs://bucket/gemmux-tmp/...` URI, driving `singleflight` reuse and active 48-hour GCS garbage collection.
