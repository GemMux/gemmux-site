---
title: "Security, Deposits & Plugins"
description: "Defense-in-depth auth, fixed-tier deposit circuit breaker, Track A compile-time Go plugins (pkg/plugin), and Track B zero-CGO wazero WASM ABI."
---

# Security, Deposits & Plugins

## Control Plane & Secret Hygiene

- **Fail-Closed Constant-Time Admin Auth (`401`)**: `Validate()` rejects an empty `server.admin_secret` at config load/save time, and `/api/admin/v1/*` fails closed with HTTP `401` if `admin_secret` is empty, missing, or invalid. Secrets are compared via `crypto/subtle.ConstantTimeCompare` (`Authorization: Bearer` or `X-Admin-Secret`).
- **Same-Origin & Wails WebView CSRF Protection (`403`)**: Mutating admin methods (`POST`, `PUT`, `PATCH`, `DELETE`) carrying an `Origin` header are accepted only from same-origin hosts or the Wails desktop WebView (`wails://` / `wails.localhost`); cross-origin mutations are rejected with HTTP `403`.
- **Per-IP Auth Brute-Force Rate Limit (`429`)**: `/api/admin/v1/*` tracks failed authentication attempts per client IP; after **`20` failures within 1 minute**, subsequent requests receive HTTP `429` with `Retry-After: 60`.
- **Scoped Downstream Tokens**: Every `gm-sk-*` token carries independent `allowed_models`, optional `pinned_upstream`, `budget`, and `overrides`.
- **AST-Preserving Secret References & Bounds (`internal/config/secret_ast.go`)**: `${ENV_VAR}` and `file://` values are resolved into an in-memory runtime copy while disk saves merge changed nodes into the original `yaml.Node` AST, preserving comments and secret placeholders and suppressing `fsnotify` self-write reloads via SHA-256 content hashing. `file://` reads are capped at **`64 KiB`** (`64 << 10` bytes) and accept regular files only (directories and oversized files are rejected). AI Studio `base_url` is resolved with `ResolveEnvOnly` (`${ENV_VAR}` only; `file://` is disallowed).

## Multi-Tenant `token_id` Isolation & Gateway Hardening

- **Stateful Resource Ownership (`404`)**: `resource_affinity` records the owning `token_id` for every tracked resource. Cross-token access to stateful subroutes (`GET`/`DELETE`/`/cancel`), stateful body references (`previous_interaction_id`, `previous_response_id`, `cachedContent`), or WebRTC `auth_tokens` returns HTTP `404`.
- **Token-Scoped Files & Pinning**: Resumable upload sessions, SHA-256 deduplication, file metadata/deletions (`DeleteFileForToken`), and lazy upstream resolution (`ResolveForTokenCandidateWithModel`) are strictly scoped to `token_id`. Client token `pinned_upstream` is enforced uniformly across gateway inference, Audio (`/v1/audio/*`), and Live WebSocket flows.
- **Live Lease & Token Validation (`403` / `401`)**: WebRTC `:webrtc` signaling verifies that the ephemeral `auth_token` is bound to the target `interaction_id` (`403` on mismatch) and that the owning client token remains active (`401` if invalid, expired, or revoked/disabled).
- **Gateway Request Hardening (`400`)**: Before routing, `hasUnsafePath` rejects path traversal and encoded dot-segments (`.`, `..`, `\`, NUL, `%2e`, `%2f`, `%5c`) with HTTP `400`. Bridged/body-model routes require an explicit `model` field (`400` when missing), and `override.Apply` fails closed with HTTP `400` on override errors rather than forwarding unpatched payloads.
- **Disabled Upstream Redirects**: All pooled upstream HTTP clients (`internal/upstream/proxy`) set `CheckRedirect` to return `http.ErrUseLastResponse`, preventing upstream redirects from leaking `Authorization` or `x-goog-api-key` headers.

For operator configuration examples, see [Basic Configuration](../config/basic.md) and [Upstream Providers & Models](../config/upstreams.md).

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
