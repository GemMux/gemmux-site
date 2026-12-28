---
title: "Security & WASM Sandbox"
description: "Authentication boundaries, explicit model allowlisting, magic-byte file verification, proxy isolation, and wazero WebAssembly sandboxing."
---

# Security & WASM Sandbox

GemMux enforces defense-in-depth across its control plane, media upload surface, upstream proxy layer, and plugin execution environment.

## Control Plane & Credential Isolation

- **Single Admin Secret**: `/api/admin/v1/*` requires constant-time verified (`crypto/subtle.ConstantTimeCompare`) `server.admin_secret` via `Authorization: Bearer` or `X-Admin-Secret`.
- **Scoped Downstream Tokens (`gm-sk-*`)**: Downstream tokens can be restricted to explicit `allowed_models`, independent daily/monthly USD caps, and independent `max_concurrency` / `max_bg_concurrency` limits.
- **Explicit Model Onboarding Allowlist**: Requests targeting any model not explicitly enabled in `models:` are rejected prior to upstream dispatch.
- **No Upstream Secret Leakage**: AI Studio API keys and Vertex Service Account OAuth2 bearer tokens are injected strictly inside upstream transport layers and never returned to downstream clients.

## Upload & Storage Defense (`internal/files`)

- **Request Body Cap**: `server.request_max_bytes` (default `100 MiB`) bounds standard JSON endpoints while resumable uploads stream cleanly under `files.max_file_bytes` (`2 GiB`) and `files.max_pdf_bytes` (`50 MiB`).
- **4 KB Magic-Byte Sniffing**: File types are verified from raw leading header bytes against Google's official media allowlist rather than trusting client-supplied filenames or `Content-Type` headers.
- **Disk & Cloud Quota Ceilings**: Local temp storage caps at `files.max_local_bytes` (85% LRU eviction of pushed copies) and Vertex GCS active storage caps at `files.gcs_max_active_bytes`, preventing storage-exhaustion attacks.

## `wazero` WebAssembly Sandbox (`internal/wasmhost`)

Every `.wasm` plugin executes inside an isolated pure-Go `wazero` WASI runtime:
- **Linear Memory Cap**: Enforced by `plugins.max_memory_pages` (default `256` pages = `16 MiB`).
- **Execution Timeout**: Context deadline enforced per invocation (`plugins.timeout_ms`, default `500 ms`).
- **No Filesystem / Raw Socket Access**: Guests cannot open host files or raw TCP sockets.
- **Host-Allowlisted Outbound HTTP**: `env.gemmux_http_call` is disabled unless `allow_http: true` is declared in the plugin manifest and the destination hostname exactly matches an entry in `allowed_hosts`.
- **Binary Stream Bypass**: Raw file uploads and Live PCM frames never enter WASM memory.
