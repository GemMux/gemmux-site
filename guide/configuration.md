---
title: "Configuration & Proxy"
description: "Complete config.yaml reference covering server settings, AI Studio & Vertex AI upstreams, unified SOCKS5/HTTP(S) proxies, explicit model allowlists, and hot-reload."
---

# Configuration & Proxy

GemMux cleanly separates **declarative configuration** (`config.yaml`, watched via `fsnotify` for zero-downtime hot-reload) from **runtime transactional state** (SQLite WAL ledger, affinity table, file registry).

## Minimal Working Example

```yaml
server:
  listen: ":8080"
  admin_secret: "replace-with-strong-secret"
  sqlite_path: "./data/gemmux.db"
  request_max_bytes: 104857600 # 100 MiB

upstreams:
  aistudio:
    - id: "aistudio-free-pool"
      name: "AI Studio Free Keys"
      enabled: true
      priority: 0
      weight: 1
      base_url: "https://generativelanguage.googleapis.com"
      proxy_url: "" # e.g. socks5h://127.0.0.1:1080 or http://127.0.0.1:7890
      keys:
        - id: "free-key-1"
          api_key: "AIzaSy-REPLACE-ME"
          project_id: "aistudio-proj-1"
          tier: "free" # free | paid
          enabled: true

  vertex:
    - id: "vertex-prod"
      name: "Vertex AI Enterprise Fallback"
      enabled: false
      priority: 2
      weight: 1
      project_id: "my-gcp-project"
      default_location: "global" # gemini-transcribe-1 auto-routes to "us"
      gcs_bucket: "my-gemmux-tmp-bucket"
      proxy_url: "" # Unified proxy for inference, OAuth2, GCS & WebSockets
      auth_type: "service_account" # service_account | adc | express
      credentials_file: "./service-account.json"
      budget:
        daily_usd: 20.0
        monthly_usd: 200.0
        max_concurrency: 20
        max_bg_concurrency: 3
        webhooks:
          - url: "https://example.com/webhook"
            format: "generic" # generic | feishu | telegram | slack
            thresholds: [50, 80, 100]
```

## Upstream Architecture Rules

| Backend | Custom `base_url` | `proxy_url` (`socks5` / `socks5h` / `http` / `https`) | Authentication |
| :--- | :--- | :--- | :--- |
| **Google AI Studio** | Supported (defaults to `https://generativelanguage.googleapis.com`) | Supported across REST, Files, and WebSockets | Multi-key pool (`free` or `paid` tier) |
| **Google Cloud Vertex AI** | **Intentionally disallowed** (official regional `googleapis.com` endpoints only) | Supported uniformly across inference, OAuth2 token exchange, GCS REST uploads/deletes, and Live WebSockets | `service_account` JSON, GCP `adc`, or `express` API key |

::: warning Why Vertex AI Has No Custom `base_url`
Vertex AI regional routing (`global`, `us`, `us-central1`, `europe-west4`), GCS Storage APIs, and Google OAuth2 token exchanges rely on verified official `googleapis.com` domains. In restricted networks, configure `proxy_url` on the Vertex channel so every sub-transport tunnels reliably through the same SOCKS5/HTTP(S) proxy.
:::

## Storage, Telemetry, Files, Live & Plugin Sections

```yaml
# Optional distributed cluster storage (zero-dep SQLite WAL is the default)
storage:
  driver: "sqlite"                  # sqlite | postgres
  postgres_dsn: ""                  # e.g. postgres://user:pass@localhost:5432/gemmux?sslmode=disable
  redis_url: ""                     # e.g. redis://127.0.0.1:6379/0 (Lua atomic deposit gate)
  redis_key_prefix: "gemmux:"
  redis_lease_ttl_sec: 900

# Optional OpenTelemetry tracing/metrics & Prometheus /metrics scrape endpoint
telemetry:
  enabled: false
  service_name: "gemmux"
  otlp_endpoint: ""                 # e.g. http://127.0.0.1:4318
  insecure: true
  sample_ratio: 1.0
  prometheus_enabled: true
  prometheus_path: "/metrics"

files:
  temp_dir: "./data/files"
  max_local_bytes: 21474836480      # 20 GiB local cache (85% LRU watermark)
  max_file_bytes: 2147483648        # 2 GiB per file
  max_pdf_bytes: 52428800           # 50 MiB per PDF
  gcs_max_active_bytes: 53687091200 # 50 GiB active GCS quota ceiling
  retention_hours: 48
  upload_idle_min: 30
  gcs_prefix: "gemmux-tmp/"

live:
  max_session_minutes: 30
  silence_timeout_sec: 90
  billing_pulse_sec: 15
  allow_webrtc_direct: true         # Auto-disabled when channel sets proxy_url

plugins:
  dir: "./plugins"
  registry_url: "https://raw.githubusercontent.com/GemMux/gemmux-plugins/main/index.json"
  timeout_ms: 500
  max_memory_pages: 256             # 16 MiB linear memory cap (256 × 64 KiB)
  entries: []                       # Auto-discovers *.wasm + <name>.json sidecar
```

## Explicit Model Allowlist & Cross-Protocol Aliases

GemMux blocks unlisted or disabled models by default (`403` / `404`), preventing clients from accidentally invoking expensive preview models you have not vetted. Use the WebUI **Fetch Models** button (`POST /api/admin/v1/upstreams/fetch-models`) to onboard live Google models in one click, or define explicit entries and cross-protocol aliases:

```yaml
models:
  - id: "gemini-4-neon"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "whisper-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "tts-1"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
  - id: "claude-sonnet-4-5"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gpt-4o"
    upstream_model: "gemini-4-neon"
    enabled: true
```

When a client calls an alias such as `claude-sonnet-4-5` or `gpt-4o`, GemMux maps the upstream request to `gemini-4-neon` and automatically backfills the requested alias in the response so strict SDKs validate cleanly.

## Downstream Client Tokens & Overrides

```yaml
tokens:
  - id: "team-coding"
    name: "Engineering Agents"
    key: "gm-sk-team-coding"
    enabled: true
    allowed_models: ["gemini-4-neon", "gemini-4-hydrogen", "claude-sonnet-4-5"]
    budget:
      daily_usd: 15.0
      monthly_usd: 150.0
      max_concurrency: 10
      max_bg_concurrency: 2
    overrides:
      force_set: {}
      default_set: {}
      strip_paths: []
```

::: tip Preserving the Zero-Parse Fast-Path
Leave `overrides.force_set`, `overrides.default_set`, and `overrides.strip_paths` empty on native Gemini tokens when you want maximum 95% implicit prefix cache hit rates. Adding any JSONPath override automatically engages the override engine on matching requests.
:::
