---
title: "Security, Deposits & Plugins"
description: "Defense-in-depth auth, fixed-tier deposit circuit breaker, Track A compile-time Go plugins (pkg/plugin), and Track B zero-CGO wazero WASM ABI."
---

# Security, Deposits & Plugins

## Control Plane & Secret Hygiene

- **Constant-Time Admin Auth**: `/api/admin/v1/*` verifies `server.admin_secret` via `crypto/subtle.ConstantTimeCompare` (`Authorization: Bearer` or `X-Admin-Secret`).
- **Scoped Downstream Tokens**: Every `gm-sk-*` token carries independent `allowed_models`, optional `pinned_upstream`, `budget`, and `overrides`.
- **AST-Preserving Secret References (`internal/config/secret_ast.go`)**: `${ENV_VAR}` and `file://` values are resolved into an in-memory runtime copy while disk saves merge changed nodes into the original `yaml.Node` AST, preserving comments and secret placeholders and suppressing `fsnotify` self-write reloads via SHA-256 content hashing.

## Fixed-Tier Concurrency Deposit Gate (`internal/ledger`)

Rather than running slow local tokenizers or falsely rejecting Base64 images via `Content-Length / 4`, GemMux enforces budgets in `< 1 µs` using model-tiered fixed deposits:
1. On admission, both the upstream channel scope and downstream token scope atomically check `spent + inflight_deposit + deposit <= limit` and `inflight_concurrency + 1 <= max_concurrency`.
2. For `background: true` jobs, deposits persist in `active_background_deposits` across restarts and release only when a terminal status (`completed`/`failed`/`cancelled`) or `DELETE` is observed.
3. On completion, the deposit is released and exact multi-tier spend (`Flex 0.5×`, `Standard 1.0×`, `Priority 1.8×`, `0.05×` cached reads, split `gemini-omni-1.2-flash` `$9/1M` text vs `$12/1M` video output) is recorded.

## Track A: Compile-Time Go Plugins (`pkg/plugin`)

When embedding GemMux via `pkg/server` or compiling a custom binary, implement `pkg/plugin.Plugin` to hook all **6 lifecycle stages** with zero serialization overhead:

1. `OnBeforeRequest` — Inspect or mutate incoming JSON requests (mutating native JSON disables Fast-Path for that request).
2. `OnAfterResponse` — Inspect or rewrite non-streaming responses.
3. `OnStreamChunk` — Observe or rewrite streaming SSE chunks.
4. `OnFileUpload` — Custom scanning or auditing on binary file uploads.
5. `OnLiveFrame` — Observe Live WebSocket audio/video frames.
6. `OnBillingSettled` — Emit custom billing events after ledger settlement.

## Track B: Zero-CGO `wazero` WASM Sandbox (`internal/wasmhost`)

Drop compiled `.wasm` modules (with optional `<name>.json` sidecar manifests) into `plugins.dir` (`./plugins`) and hot-reload via `POST /api/admin/v1/plugins/reload` or the WebUI **Community WASM Plugin Registry** (strictly SHA-256 verified against `GemMux/gemmux-plugins/index.json`).

### Hard Sandbox Invariants

- **Zero CGO**: Pure-Go `github.com/tetratelabs/wazero` WASI runtime.
- **Memory & Time Caps**: Linear memory capped at `plugins.max_memory_pages` (default `256` pages = **`16 MiB`**); execution deadline enforced at `plugins.timeout_ms` (default **`500 ms`**).
- **Binary Stream Bypass**: Binary Files uploads and Live PCM WebSocket frames **never** enter WASM linear memory.
- **Host-Allowlisted Outbound HTTP**: Guests have zero raw socket or filesystem access. Outbound HTTP is exclusively mediated by host import `env.gemmux_http_call`, requiring `allow_http: true` and an exact hostname match in `allowed_hosts`.

### Compiling Official Go WASI Examples

```bash
GOOS=wasip1 GOARCH=wasm go build -o plugins/dlp-mask.wasm ./plugins/examples/dlp-mask
GOOS=wasip1 GOARCH=wasm go build -o plugins/hotwords.wasm ./plugins/examples/hotwords
GOOS=wasip1 GOARCH=wasm go build -o plugins/billing-webhook.wasm ./plugins/examples/billing-webhook
```

Example sidecar manifest (`plugins/billing-webhook.json`):

```json
{
  "enabled": true,
  "hooks": ["OnBillingSettled"],
  "allow_http": true,
  "allowed_hosts": ["hooks.example.com"]
}
```
