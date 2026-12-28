---
title: "Admin REST API"
description: "Reference for GemMux's /api/admin/v1/* control-plane endpoints powering the embedded React console and external automation."
---

# Admin REST API

All control-plane endpoints live under `/api/admin/v1/*` and authenticate via `server.admin_secret` supplied in either `Authorization: Bearer <secret>` or `X-Admin-Secret: <secret>`.

## Endpoint Summary

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/v1/dashboard` | Summary counters, channel/token spend & deposit scopes, and passive 429 key health table |
| `GET` | `/api/admin/v1/config` | Parsed active configuration JSON |
| `PUT` | `/api/admin/v1/config` | Validate, atomically write `config.yaml`, and hot-reload |
| `GET` | `/api/admin/v1/config/yaml` | Raw `config.yaml` text |
| `PUT` | `/api/admin/v1/config/yaml` | Validate and atomically save raw YAML |
| `GET` | `/api/admin/v1/pricing` | Active multi-tier official Google pricing catalog and remote sync status |
| `POST` | `/api/admin/v1/pricing/sync` | Trigger sanity-guarded remote pricing sync from `price_sync_url` or an explicit URL |
| `GET` | `/api/admin/v1/usage?limit=50` | Recent settled request audit rows from SQLite `usage_logs` |
| `POST` | `/api/admin/v1/upstreams/fetch-models` | Live-fetch available Google models from a configured AI Studio or Vertex channel |
| `POST` | `/api/admin/v1/models/upsert` | Enable, disable, or add a model/alias to the explicit allowlist |
| `POST` | `/api/admin/v1/tokens` | Mint a new scoped downstream `gm-sk-*` client token |
| `DELETE` | `/api/admin/v1/tokens/{id}` | Revoke and remove a downstream token |
| `GET` | `/api/admin/v1/files` | Local temp cache usage, active GCS bytes, `file_entries` list, and startup GCS Lifecycle warnings |
| `GET` | `/api/admin/v1/live` | Active Live Interactions & `BidiGenerateContent` sessions with real-time elapsed seconds and settled USD |
| `GET` | `/api/admin/v1/plugins` | Loaded `wazero` WASM plugins with SHA-256 checksums, hooks, HTTP allowlists, and diagnostics |
| `POST` | `/api/admin/v1/plugins/reload` | Hot-reload all `.wasm` plugins in `plugins.dir` without restarting the gateway |
| `GET` | `/api/admin/v1/plugins/registry` | Fetch `GemMux/gemmux-plugins` `index.json` annotated with local install & update status |
| `POST` | `/api/admin/v1/plugins/install` | Download, strictly SHA-256 verify, install, and hot-reload a registry `.wasm` plugin |
| `POST` | `/api/admin/v1/plugins/toggle` | Enable or disable a locally installed `.wasm` plugin via its sidecar manifest |
| `DELETE` | `/api/admin/v1/plugins/{name}` | Uninstall a `.wasm` plugin and its sidecar manifest cleanly |
| `GET` | `/metrics` | Built-in Prometheus exposition endpoint (when `telemetry.enabled: true`) |
| `GET` | `/api/admin/v1/desktop/clients` | Detect local Claude Code, Codex CLI, and `gemini-api` CLI configs and backup status |
| `POST` | `/api/admin/v1/desktop/inject` | Back up and inject GemMux endpoint + token into a selected local CLI tool |
| `POST` | `/api/admin/v1/desktop/restore` | Atomically restore a CLI tool's pre-injection backup |

## Example Calls

```bash
# Inspect dashboard health and deposits
curl -s http://127.0.0.1:8080/api/admin/v1/dashboard \
  -H "Authorization: Bearer gemmux-change-me" | jq

# Hot-reload WASM plugins after compiling an updated .wasm
curl -s -X POST http://127.0.0.1:8080/api/admin/v1/plugins/reload \
  -H "Authorization: Bearer gemmux-change-me" | jq
```
