---
title: "Basic Configuration"
description: "Configure listen address, admin password, secret placeholders, hot reload, payload limits, and outbound proxies in config.yaml."
---

# Basic Configuration

GemMux is configured from a single declarative YAML file (`config.yaml`). When you edit `config.yaml` on disk—or save changes from the Web Console—GemMux validates and reloads the new settings automatically without dropping active requests.

## Core Server Settings

```yaml
server:
  listen: ":8080"                  # Use "127.0.0.1:8080" for local-only access
  admin_secret: "${GEMMUX_ADMIN_SECRET}"
  sqlite_path: "./data/gemmux.db"
  request_max_bytes: 104857600     # 100 MiB general API payload cap
  decisions_max_bytes: 115343360   # 110 MiB dedicated cap for /v1beta/decisions
  price_sync_url: ""               # Optional remote pricing JSON URL
  price_sync_interval_hours: 24
```

| Field | Default | What It Controls |
| :--- | :--- | :--- |
| `listen` | `":8080"` | Host and port GemMux listens on. Bind to `127.0.0.1:8080` if placing behind Nginx/Caddy/Cloudflare Tunnel. |
| `admin_secret` | `"gemmux-change-me"` | Password for the [Web Console](/management/web-console) and Admin API. Leaving the default `gemmux-change-me` triggers a blocking first-login rotation modal (`>= 8` characters, atomically written to `config.yaml`). Setting an empty value fails config validation (`Validate()`) and fails closed with HTTP `401` on `/api/admin/v1/*`. |
| `sqlite_path` | `"./data/gemmux.db"` | Local database path storing usage history, budgets, and 55-day session routing. |
| `request_max_bytes` | `104857600` (`100 MiB`) | Maximum JSON request size for standard chat/generation endpoints. |
| `decisions_max_bytes` | `115343360` (`110 MiB`) | Independent larger payload ceiling specifically for `/v1beta/decisions` bulk document ranking. |

::: info Admin API Hardening (`401` / `403` / `429`)
- **Fail-Closed Auth (`401`)**: `/api/admin/v1/*` rejects missing, invalid, or empty `server.admin_secret` values with HTTP `401`.
- **Cross-Origin CSRF Protection (`403`)**: Mutating admin requests (`POST`, `PUT`, `PATCH`, `DELETE`) with an `Origin` header are restricted to same-origin requests or the Wails desktop WebView (`wails://` / `wails.localhost`); other origins receive HTTP `403`.
- **Brute-Force Rate Limit (`429`)**: After `20` failed admin authentication attempts per IP within 1 minute, GemMux returns HTTP `429` with `Retry-After: 60`.

See [Security, Deposits & Plugins](../reference/security-and-plugins.md) for the full control-plane and gateway security model.
:::

## Secret References (`${ENV_VAR}` and `file://`) {#secret-references}

Never commit raw Google API keys or passwords to Git. Any secret field in `config.yaml` (`admin_secret`, AI Studio `api_key`, Vertex `express_api_key` / `credentials_json`, database DSN, Redis URL, and downstream token `key`) supports two dynamic formats:

```yaml
server:
  admin_secret: "${GEMMUX_ADMIN_SECRET}"

upstreams:
  aistudio:
    - id: "my-aistudio"
      enabled: true
      keys:
        - id: "key-from-env"
          api_key: "${GEMINI_AISTUDIO_KEY}"
          project_id: "proj-1"
          tier: "paid"
          enabled: true
        - id: "key-from-docker-secret"
          api_key: "file:///run/secrets/gemini_key"
          project_id: "proj-2"
          tier: "free"
          enabled: true
```

::: tip Comments and Placeholders Stay Intact
When you edit models, budgets, or tokens inside the Web Console, GemMux updates `config.yaml` in place without stripping your YAML comments or overwriting `${ENV_VAR}` / `file://` placeholders with expanded plaintext secrets.
:::

- **`file://` Secret Limits**: Secret file reads are capped at **`64 KiB`** (`64 << 10` bytes) and accept regular files only; directories and oversized files are rejected (left unresolved).
- **AI Studio `base_url` Restriction**: Non-secret URL fields such as AI Studio `base_url` expand `${ENV_VAR}` placeholders only (`ResolveEnvOnly`) and do **not** read `file://` paths.

## Downstream Client Tokens

Issue separate API keys (`gm-sk-*`) for each developer, CI pipeline, or application:

```yaml
tokens:
  - id: "local-dev"
    name: "Local Workstation"
    key: "gm-sk-local-dev"
    enabled: true
    allowed_models: []          # Empty = all enabled models; supports wildcards like "gemini-4-*"
    pinned_upstream: ""         # Optional: restrict this token to one specific upstream channel ID
    budget:
      daily_usd: 10.0
      monthly_usd: 100.0
      max_concurrency: 10
      max_bg_concurrency: 2
    overrides:
      force_set: {}             # Optional: force JSON parameters on requests
      default_set: {}           # Optional: fill defaults only if client omitted them
      strip_paths: []           # Optional: remove specific JSON paths before forwarding
```

::: warning Keep `overrides` Empty for Maximum Prefix Caching
On native Gemini endpoints, leaving `overrides` empty allows requests to flow through unmodified so Gemini 4's 95% implicit prefix cache stays warm. Only configure `force_set` / `default_set` / `strip_paths` when you deliberately need to alter client payloads. If applying `overrides` fails on a request, GemMux **fails closed** with HTTP `400` rather than forwarding an unpatched payload.
:::

## Proxy Settings (Restricted Networks)

Each upstream channel can declare its own outbound `proxy_url` (`socks5://`, `socks5h://`, `http://`, or `https://`):

```yaml
proxy_url: "socks5h://127.0.0.1:1080"
```

- **AI Studio channels** support **both** `proxy_url` and a custom `base_url` (for example, your own reverse proxy domain). `base_url` expands `${ENV_VAR}` only (not `file://`).
- **Google Cloud Gemini platform (Vertex AI) channels** always talk to official `googleapis.com` regional hosts and tunnel all API calls, OAuth2 token refreshes, GCS file uploads, and Live WebSockets through `proxy_url`.
- **Disabled Upstream Redirects**: All pooled upstream HTTP clients disable automatic redirect following (`CheckRedirect` returns `http.ErrUseLastResponse`) so upstream credentials (`Authorization`, `x-goog-api-key`) are never leaked to unintended redirect targets.
- When a channel uses `proxy_url`, WebRTC direct UDP endpoints (`:webrtc` / `auth_tokens`) are automatically blocked with HTTP `422` so clients fall back cleanly to proxied WebSocket mode (`WSS /v1beta/interactions/live`).

## Hot Reload Behavior

Saving `config.yaml` automatically triggers a validated reload:
- Invalid YAML or broken settings are rejected safely—GemMux keeps running on the last known good configuration and logs the exact error.
- Active streaming requests and Live WebSocket sessions finish gracefully under the settings they started with.
