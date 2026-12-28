---
title: "Protocol Decision Matrix"
description: "Exact routing rules governing Native Fast-Path, Smart Dual-Mode OpenAI, Anthropic Messages, Audio, Files, and Dual-Generation Live."
---

# Protocol Decision Matrix

Every inbound request passes through authentication, explicit model allowlist resolution, and fixed-tier concurrency deposit admission before entering one of five specialized execution pipelines.

## Routing Matrix

| Inbound Route | Default Execution Mode | Local Translation Trigger | Stateful Affinity |
| :--- | :--- | :--- | :--- |
| `POST /v1beta/models/{model}:generateContent` & `:streamGenerateContent` | **Zero-Parse Fast-Path** | `files/gmux_*`, token `overrides`, Vertex normalization, or mutating `OnBeforeRequest` hook | `thoughtSignature` family pin |
| `POST /v1beta/interactions` | **Zero-Parse Fast-Path** (surgical `"model"` splice on alias) | `files/gmux_*`, token `overrides`, or mutating hook | `previous_interaction_id` project pin + synchronous WAL commit for `background: true` |
| `GET/DELETE /v1beta/interactions/{id}`, `POST .../cancel` & `:cancel` | **Direct Pin Pass-Through** | None | Mandatory lookup in `resource_affinity` |
| `/v1beta/cachedContents`, `/batches`, `/voices`, `/agents`, `/environments`, `/fileSearchStores` | **Direct Pin Pass-Through** | None | Originating project pin in `resource_affinity` |
| `POST /v1/chat/completions` | **Official Cloud Pass-Through** (`/v1beta/openai/chat/completions`) | `files/gmux_*`, native JSONPath overrides, or mutating WASM plugin → `cpa-translator` | Alias backfill + family pin |
| `POST /v1/embeddings`, `POST /v1/images/*` | **Official Cloud Pass-Through** (`/v1beta/openai/*`) | None | Alias backfill |
| `POST /v1/responses` | **Local `cpa-translator`** (`Responses <-> Interactions/Gemini`) | Always | `previous_response_id` wired to SQLite WAL affinity via `SetExternalPreviousResponseResolver` |
| `POST /v1/messages` | **Local `cpa-translator`** (`Anthropic <-> Gemini`) | Always | `thoughtSignature` family isolation + alias backfill |
| `POST /v1/audio/transcriptions` & `/translations` | **Verbatim Lock Engine** (`gemini-transcribe-1`) | Always (`> 14 MiB` auto-stages via Files engine) | Temporary Files URI cleaned after 48 h |
| `POST /v1/audio/speech` | **TTS Disguise Engine** (`gemini-3.8-flash-tts`, PCM → WAV) | Always | Stateless |
| `/upload/v1beta/files`, `/v1beta/files/{id}` | **Store-and-Forward Files Engine** | Always (`singleflight` lazy push on reference) | Token-scoped `files/gmux_*` registry |
| `WSS /v1beta/interactions/live`, `WSS ...BidiGenerateContent` | **Dual-Generation Live Proxy** | Minimal header/setup normalization (`store: false`) | 15 s spend pulse + channel proxy tunnel |
| `POST /v1beta/interactions/{id}:webrtc`, `.../auth_tokens` | **Direct-Only Pass-Through + Watchdog** | Auto-disabled when channel configures `proxy_url` | Background Watchdog cancels on budget/time expiry |
