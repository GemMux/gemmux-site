---
title: "Backup & Maintenance"
description: "SQLite WAL backup procedures, zero-downtime hot-reload, graceful restarts with background job preservation, and operational troubleshooting."
---

# Backup & Maintenance

GemMux stores all persistent runtime state inside a single SQLite WAL database (`server.sqlite_path`, default `./data/gemmux.db`), making backup and disaster recovery straightforward.

## Hot-Reloading Configuration

Editing `config.yaml` on disk or saving changes via the WebUI **config.yaml** tab writes atomically via temp-file rename and notifies the running gateway through `fsnotify`:
- Updated channels, keys, model allowlists, downstream tokens, and budgets apply immediately without dropping active HTTP/SSE or WebSocket streams.
- Invalid YAML syntax is rejected before swapping the active in-memory snapshot, keeping the gateway serving uninterrupted.

## Online SQLite WAL Backup

Because GemMux runs SQLite in **WAL (Write-Ahead Logging)** mode (`modernc.org/sqlite`), never copy only `gemmux.db` with `cp` while the server is under active write load without including `-wal` and `-shm` or using SQLite's online backup API.

Recommended zero-downtime backup command:

```bash
sqlite3 ./data/gemmux.db ".backup './backups/gemmux-$(date +%F-%H%M).db'"
```

Include both your `config.yaml` and the SQLite backup snapshot in your backup schedule. Temporary cached uploads in `files.temp_dir` (`./data/files`) do not require archival because upstream Google files expire after 48 hours.

## Graceful Restarts & Background Job Recovery

When restarting or upgrading GemMux:
1. Send `SIGTERM` (e.g. `docker restart gemmux`).
2. **Stateful Affinity Survives**: `resource_affinity` mappings (`interactions/{id}`, `batches`, `cachedContents`, `agents`) persist in SQLite WAL and pre-warm into the sharded Memory-LRU on startup. In-flight 15-minute Deep Research tasks (`background: true`) commit synchronously to WAL upon creation, so clients polling `GET /v1beta/interactions/{id}` immediately resume after restart.
3. **Background Deposits Survive**: Active `background: true` holds stored in `active_background_deposits` reload automatically at boot so concurrent budget protection cannot be bypassed by restarting the gateway.

## Routine Health Checks

- **GCS Lifecycle Warnings**: Open **Live & Files** in the WebUI (or `GET /api/admin/v1/files`) after adding a Vertex AI bucket. If the bucket lacks a 2-day Lifecycle expiration rule for `files.gcs_prefix` (`gemmux-tmp/`), GemMux displays an exact `gcloud storage buckets update` command to configure it.
- **Key Pool Cooldowns**: Inspect **Overview** (`GET /api/admin/v1/dashboard`) to see keys currently in `rpm_cooldown`, `rpd_sleep` (resets at `00:00 America/Los_Angeles`), or `dead` state.
- **WASM Plugin Diagnostics**: Check **Plugins & CLI** (`GET /api/admin/v1/plugins`) for SHA-256 hashes, loaded hook lists, and any load-time validation errors; click **Reload Plugins** to hot-swap updated `.wasm` modules without restarting the server.
