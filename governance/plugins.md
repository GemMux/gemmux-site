---
title: "Go & WASM Plugins"
description: "Extend GemMux using Track A compile-time Go plugins (pkg/plugin) or Track B zero-CGO wazero WASM hot-load plugins."
---

# Go & WASM Plugins

GemMux implements a **Dual-Track Plugin Architecture** so teams can choose between zero-overhead native Go extensions and safe, hot-loadable WebAssembly modules without ever introducing CGO.

## Track A: Compile-Time Go Plugins (`pkg/plugin`)

When embedding GemMux via `pkg/server` or building a custom binary, implement `pkg/plugin.Plugin` to hook all **6 lifecycle stages** with full access to Go types and binary/WebSocket frames:

1. `OnBeforeRequest` — Inspect or mutate incoming requests (note: mutating native JSON disables Fast-Path for that request).
2. `OnAfterResponse` — Inspect or transform non-streaming responses.
3. `OnStreamChunk` — Observe or rewrite streaming SSE chunks.
4. `OnFileUpload` — Custom scanning or auditing on binary file uploads.
5. `OnLiveFrame` — Observe Live WebSocket audio/video frames.
6. `OnBillingSettled` — Emit custom billing events after SQLite ledger settlement.

## Track B: Zero-CGO `wazero` WASM Sandbox (`./plugins/*.wasm`)

Drop compiled `.wasm` modules (with optional `<name>.json` sidecar manifests) into `plugins.dir` (`./plugins`) and hot-reload from the WebUI **Plugins & CLI** tab or `POST /api/admin/v1/plugins/reload`—zero restart required.

### Sandbox Safety Guarantees

- **Zero CGO**: Powered by pure-Go `github.com/tetratelabs/wazero`.
- **Hard Resource Ceilings**: Linear memory capped at `plugins.max_memory_pages` (default `256` pages = **16 MiB**) and execution timeout enforced at `plugins.timeout_ms` (default **`500 ms`**).
- **Binary Stream Bypass**: Binary file streams and Live PCM WebSocket frames **never** enter WASM guests, eliminating memory bloat and audio jitter.
- **Explicit Allowlisted Outbound HTTP**: Guests have zero direct socket access. Outbound HTTP is only permitted via the host import `env.gemmux_http_call`, strictly checked against the plugin's declared `allowed_hosts` list in its sidecar manifest.

### Official WASI Go Plugins & 1-Click Registry

Official plugins are published in the MIT-licensed registry [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) (`index.json`) with deterministic SHA-256 digests and mirrored as local examples under [`plugins/examples/`](https://github.com/GemMux/GemMux/tree/main/plugins/examples). Use **Plugins & CLI → Community WASM Plugin Registry** in the embedded WebUI to browse `index.json`, verify SHA-256 checksums automatically, and 1-click install, toggle, or uninstall plugins without restarting GemMux:

| Example | Hook | Purpose |
| :--- | :--- | :--- |
| `dlp-mask` | `OnBeforeRequest` | Redacts emails, API keys, and sensitive tokens before forwarding to Google |
| `hotwords` | `OnBeforeRequest` | Injects domain-specific system instructions or vocabulary hints |
| `billing-webhook` | `OnBillingSettled` | Sends custom JSON billing alerts via allowlisted `env.gemmux_http_call` |

Compile any Go WASI example directly with standard Go:

```bash
GOOS=wasip1 GOARCH=wasm go build -o plugins/dlp-mask.wasm ./plugins/examples/dlp-mask
GOOS=wasip1 GOARCH=wasm go build -o plugins/hotwords.wasm ./plugins/examples/hotwords
GOOS=wasip1 GOARCH=wasm go build -o plugins/billing-webhook.wasm ./plugins/examples/billing-webhook
```

Optional sidecar manifest (`plugins/billing-webhook.json`):

```json
{
  "enabled": true,
  "hooks": ["OnBillingSettled"],
  "allow_http": true,
  "allowed_hosts": ["hooks.example.com"]
}
```
