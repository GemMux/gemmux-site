# Changelog

All notable changes to **GemMux** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2026-12-28

### Added

- **Zero-CGO `wazero` WASM Plugin Runtime (`internal/wasmhost`)**: Added hot-loadable `./plugins/*.wasm` execution with JSON + WASI ABI, 16 MiB memory cap, 500 ms execution timeout, explicit host-allowlisted `env.gemmux_http_call`, and automatic bypass for binary Files and Live PCM streams.
- **Official Go WASI Plugin Examples (`plugins/examples/`)**: Shipped `dlp-mask`, `hotwords`, and `billing-webhook` reference plugins targeting `GOOS=wasip1 GOARCH=wasm`.
- **Embeddable Gateway Engine (`pkg/server`) & Isolated Wails Desktop (`desktop/`)**: Extracted the reusable server runtime shared between headless CLI and the isolated Wails v2 desktop app (`desktop/go.mod`), preserving `CGO_ENABLED=0` for server and Docker builds.
- **1-Click Local CLI Config Injector (`internal/desktop`)**: Added non-destructive backup, inject, and restore helpers for Claude Code, Codex CLI, and `gemini-api` CLI, exposed via the embedded WebUI **Plugins & CLI** tab.
- **Multi-Platform Packaging Wrappers**: Added `packaging/npm` (`npx gemmux`), `packaging/pypi` (`uvx gemmux`), `packaging/winget`, Homebrew Tap formula in `.goreleaser.yaml`, and multi-stage `Dockerfile`.
- **Brand Identity & Bilingual Documentation Suite**: Added geometric vector logos (`assets/logo-light.svg`, `assets/logo-dark.svg`, `assets/favicon.svg`, `assets/org-avatar.png`), synced WebUI branding, bilingual READMEs, `NOTICE`, and standalone VitePress documentation site (`GemMux/gemmux-site`).

### Changed

- **Licensing Alignment**: Standardized `GemMux/GemMux` under the **Apache License 2.0** while keeping `GemMux/cpa-translator` and future extracted ecosystem packages (`GemMux/gemmux-sdk`, `GemMux/gemmux-plugins`) under **MIT**.

## [0.2.0] - 2026-12-28

### Added

- **Strictly Locked Verbatim Audio Disguise (`internal/audio`, `sdk/audio`)**: Implemented `/v1/audio/transcriptions`, `/v1/audio/translations` (locked to `mode: verbatim`, `diarization_mode: "none"`, dropping `prompt`/`temperature`) over `gemini-transcribe-1`, and `/v1/audio/speech` over `gemini-3.8-flash-tts` (24 kHz PCM to WAV), automatically routing payloads `> 14 MiB` through the Store-and-Forward Files bridge.
- **Hardened Store-and-Forward Files Engine (`internal/files`, `sdk/resumable`)**: Implemented `/upload/v1beta/files` and `/v1beta/files/{id}` with 4 KB magic-byte + official MIME allowlist validation, streaming SHA-256 deduplication, 30-minute idle chunk reaper, 85% watermark local LRU eviction, `singleflight.Group` lazy streaming to AI Studio and Vertex GCS (auto-backfilling mandatory `mimeType`), AI Studio 20 GB overflow key rotation, 48-hour active GC, and startup GCS Lifecycle probes.
- **Dual-Generation Live WebSocket & WebRTC Watchdog (`internal/live`, `sdk/live`)**: Added full-duplex proxying for both `WSS /v1beta/interactions/live` (`gemini-live-duplex-1`) and `BidiGenerateContent` with 15-second real-spend pulse settlement and silence/duration cutoffs, plus proxy-gated `:webrtc` and `/auth_tokens` background Watchdog enforcement.

## [0.1.0] - 2026-12-28

### Added

- **Core Zero-CGO Gateway (`internal/gateway`, `cmd/gemmux`)**: Built native Google AI Studio and Vertex AI multi-protocol gateway on Go stdlib `net/http` and pure-Go `modernc.org/sqlite` with embedded React 19 + Vite 6 + Tailwind v4 WebUI console.
- **Zero-Parse Fast-Path & Prefix Cache Preservation**: Native requests without overrides, `files/gmux_*` rewriting, or request-mutating WASM plugins stream bit-for-bit without JSON re-serialization, preserving Gemini 4's 95% implicit prefix cache.
- **Protocol Translation Bridge (`GemMux/cpa-translator`)**: Integrated Smart Dual-Mode OpenAI `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, `/v1/images/*`, and Anthropic `/v1/messages` translation.
- **55-Day Sharded Memory-LRU + SQLite WAL Affinity (`internal/affinity`)**: Added persistent routing across `interactions/{id}` (`GET`/`DELETE`/`/cancel`/`:cancel`), `cachedContents`, `batches`, `voices`, `agents`, `environments`, and `fileSearchStores` with strict project pinning and `thoughtSignature` backend-family isolation.
- **Fixed-Tier Deposit Hard Circuit Breaker (`internal/ledger`, `internal/scheduler`)**: Implemented atomic per-concurrency deposits, `max_concurrency` / `max_bg_concurrency` gates, durable background task holds across restarts, official multi-tier Google pricing settlement, and passive `429` RPM / Pacific-Midnight RPD key pool scheduling.
- **Compile-Time Go Plugin Interface (`pkg/plugin`) & Zero-Dependency `sdk/`**: Defined 6 lifecycle hooks (`pkg/plugin`) and stateless wire codecs (`sdk/vertexnorm`, `sdk/resumable`, `sdk/audio`, `sdk/live`).
