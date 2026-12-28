---
title: "Admin API & Telemetry"
description: "Reference for GemMux's /api/admin/v1/* control-plane REST endpoints, Prometheus /metrics, and OpenTelemetry OTLP exports."
---

# Admin API & Telemetry

All control-plane endpoints live under `/api/admin/v1/*` and authenticate via `server.admin_secret` supplied in either `Authorization: Bearer <secret>` or `X-Admin-Secret: <secret>`.

## Control-Plane Endpoint Summary

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/v1/dashboard` | Summary counters, channel/token spend & deposit scopes, and passive 429 key health table |
| `GET` | `/api/admin/v1/config` | Parsed active configuration JSON |
| `PUT` | `/api/admin/v1/config` | Validate, AST-merge into `config.yaml` (preserving comments & `${ENV_VAR}` placeholders), and hot-reload |
| `GET` | `/api/admin/v1/config/yaml` | Raw `config.yaml` text |
| `PUT` | `/api/admin/v1/config/yaml` | Validate and atomically save raw YAML |
| `GET` | `/api/admin/v1/pricing` | Active 2026.12 multi-tier Google pricing catalog and remote sync status |
| `POST` | `/api/admin/v1/pricing/sync` | Trigger sanity-guarded remote pricing sync from `price_sync_url` or an explicit URL |
| `GET` | `/api/admin/v1/usage?limit=50` | Recent settled request audit rows from `usage_logs` |
| `POST` | `/api/admin/v1/upstreams/fetch-models` | Live-fetch available Google models from a configured AI Studio or Vertex channel |
| `POST` | `/api/admin/v1/models/upsert` | Enable, disable, or add a model/alias to the explicit allowlist |
| `POST` | `/api/admin/v1/tokens` | Mint a new scoped downstream `gm-sk-*` client token |
| `DELETE` | `/api/admin/v1/tokens/{id}` | Revoke and remove a downstream token |
| `GET` | `/api/admin/v1/files` | Local temp cache usage, active GCS bytes, `file_entries` list, and multi-bucket GCS Lifecycle warnings |
| `GET` | `/api/admin/v1/live` | Active Live Interactions & `BidiGenerateContent` sessions with elapsed seconds and settled USD |
| `GET` | `/api/admin/v1/plugins` | Loaded `wazero` WASM plugins with SHA-256 digests, hooks, HTTP allowlists, and diagnostics |
| `POST` | `/api/admin/v1/plugins/reload` | Hot-reload all `.wasm` plugins in `plugins.dir` without restarting |
| `GET` | `/api/admin/v1/plugins/registry` | Fetch `GemMux/gemmux-plugins` `index.json` annotated with local install & update status |
| `POST` | `/api/admin/v1/plugins/install` | Download, strictly SHA-256 verify, install, and hot-reload a registry `.wasm` plugin |
| `POST` | `/api/admin/v1/plugins/toggle` | Enable or disable a locally installed `.wasm` plugin via its sidecar manifest |
| `DELETE` | `/api/admin/v1/plugins/{name}` | Uninstall a `.wasm` plugin and its sidecar manifest cleanly |
| `GET` | `/api/admin/v1/desktop/clients` | Detect local Claude Code, Codex CLI, and `gemini-api` CLI (`~/.config/gemini-api/config.yaml`) configs & backups |
| `POST` | `/api/admin/v1/desktop/inject` | Back up and inject GemMux endpoint + token into a selected local CLI tool |
| `POST` | `/api/admin/v1/desktop/restore` | Atomically restore a CLI tool's pre-injection backup |

## Prometheus `/metrics` & OpenTelemetry (`internal/telemetry`)

When `telemetry.enabled: true`:
- **Prometheus Scrape Endpoint** (`GET /metrics`, configurable via `telemetry.prometheus_path`): Zero-CGO exposition covering total requests by protocol/status, request latency histograms, Zero-Parse Fast-Path hits, cumulative prefix cache hit ratio, settled USD, passive `429` counts, and current inflight deposits.
- **OTLP HTTP Traces & Metrics** (`telemetry.otlp_endpoint`): Standard OpenTelemetry OTLP/HTTP export with configurable `sample_ratio` and TLS (`insecure: true|false`).

## Example Calls

```bash
# Inspect dashboard health and deposits
curl -s http://127.0.0.1:8080/api/admin/v1/dashboard \
  -H "Authorization: Bearer gemmux-change-me" | jq

# Hot-reload WASM plugins after compiling an updated .wasm
curl -s -X POST http://127.0.0.1:8080/api/admin/v1/plugins/reload \
  -H "Authorization: Bearer gemmux-change-me" | jq
```
