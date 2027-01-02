---
title: "Protocol Routing & Fast-Path"
description: "Exact routing rules governing Zero-Parse Fast-Path, Smart Dual-Mode OpenAI, Anthropic Messages, /v1beta/decisions multi-region hosts, and cpa-translator."
---

# Protocol Routing & Fast-Path

Every inbound request passes through pre-routing path safety checks (`hasUnsafePath`), downstream token auth, explicit (or AI Studio Day-0 unlisted) model resolution, and fixed-tier concurrency deposit admission before entering one of five execution pipelines.

## Pre-Routing & Dispatch Security Checks

- **Path Traversal Rejection (`400`)**: Before routing or forwarding, `hasUnsafePath` inspects both `r.URL.Path` and `r.URL.RawPath` and rejects `.`, `..`, `\`, NUL (`\x00`), `%2e`, `%2f`, and `%5c` with HTTP `400`.
- **Required `model` Field (`400`)**: Bridged OpenAI cloud pass-through routes (`/v1/embeddings`, `/v1/images/*`) and native body-model routes (`/v1beta/decisions`, `cachedContents`, `batches`) require an explicit top-level `"model"` field and return HTTP `400` when missing.
- **Fail-Closed `overrides` (`400`)**: When global, channel, or token `overrides` are configured, `override.Apply` errors abort the request with HTTP `400` instead of forwarding an unpatched payload.
- **Cross-Token Stateful Isolation (`404`)**: Stateful subroutes (`GET`/`DELETE`/`/cancel`) and body references (`previous_interaction_id`, `previous_response_id`, `cachedContent`) verify `token_id` ownership in `resource_affinity` and return HTTP `404` on cross-token access.
- **Disabled Upstream Redirects**: All pooled upstream HTTP clients set `CheckRedirect` to return `http.ErrUseLastResponse`, preventing upstream redirects from leaking credentials.

## Zero-Parse Fast-Path Preservation

Gemini 4's **95% implicit prefix cache** is sensitive to exact JSON key order and byte layout across leading `4,096+` tokens. When handling native Google routes:
- `/v1beta/models/{model}:generateContent` and `:streamGenerateContent` carry the model ID in the URL path—when no `overrides`, `files/gmux_*` URIs, or request-mutating `OnBeforeRequest` plugins apply, GemMux streams the raw `http.Request.Body` buffer untouched past JSON unmarshal/marshal.
- `/v1beta/interactions` and `/v1beta/decisions` carry `"model"` in JSON—when an alias rewrite is needed without overrides or virtual files, `internal/override` performs a surgical byte splice on the top-level `"model"` value rather than re-marshaling the entire document.

## Routing Decision Matrix

| Inbound Route | Default Execution Mode | Local Rewrite / Translation Trigger | Stateful Affinity & Special Rules |
| :--- | :--- | :--- | :--- |
| `GET /v1beta/models`, `GET /v1beta/models/{model}`, `GET /v1/models/{id}` | **Local Zero-Upstream Response** | None | Served directly from allowlist (`gemini-api models get` works offline from upstream) |
| `POST /v1beta/models/{model}:countTokens` | **Zero-Parse Fast-Path** | Virtual file / override | `skipDeposit: true` (never holds concurrency deposit or charges budget) |
| `POST /v1beta/models/{model}:generateContent` & `:streamGenerateContent` | **Zero-Parse Fast-Path** | `files/gmux_*`, token `overrides`, Vertex `role` normalization, or mutating hook | `thoughtSignature` family pin (`AI Studio <-> Vertex` forbidden) |
| `POST /v1beta/interactions` | **Zero-Parse Fast-Path** (surgical `"model"` splice on alias) | `files/gmux_*`, token `overrides`, or mutating hook | `previous_interaction_id` project pin + synchronous DB commit for `background: true` |
| `POST /v1beta/decisions` | **Zero-Parse Fast-Path** (`decisions_max_bytes` 110 MiB cap) | Surgical `"model"` splice / virtual file | `gemini-decision-1` locked to AI Studio; Vertex `gemini-decision-2` routed via `aiplatform.{us\|eu}.rep.googleapis.com`; `X-Vertex-AI-LLM-Shared-Request-Type: priority` enables `1.8×` billing |
| `GET/DELETE /v1beta/{interactions,cachedContents,batches,voices,agents,environments,fileSearchStores,operations,webhooks}/{id}` | **Direct Pin Pass-Through** | `:cancel` normalized to `/cancel` | Mandatory `resource_affinity` lookup + `token_id` isolation (`404`); `skipDeposit: true` |
| `POST /v1/chat/completions` | **Official Cloud Pass-Through** (`/v1beta/openai/chat/completions`) | `files/gmux_*`, native JSONPath overrides, `SupportsOpenAICompat=false`, or mutating WASM plugin → `cpa-translator` | Alias backfill + family pin |
| `POST /v1/embeddings`, `POST /v1/images/*` | **Official Cloud Pass-Through** (`/v1beta/openai/*`) | None | Requires explicit `model` (`400` if missing) + alias backfill |
| `POST /v1/responses` | **Local `cpa-translator`** (`Responses <-> Interactions/Gemini`) | Always | `previous_response_id` wired via `SetExternalPreviousResponseResolver` |
| `POST /v1/messages` | **Local `cpa-translator`** (`Anthropic <-> Gemini`) | Always | `thoughtSignature` family isolation + alias backfill |
| `POST /v1/audio/transcriptions` & `/translations` | **Verbatim Lock Engine** (`gemini-transcribe-1`) | Always (`> 14 MiB` auto-stages via Files engine) | Strictly locked to `mode: verbatim`, `diarization_mode: "none"`, discarding `prompt`/`temperature` |
| `POST /v1/audio/speech` | **TTS Disguise Engine** (`gemini-3.8-flash-tts`, 24 kHz PCM → WAV) | Always | Stateless |
| `/upload/v1beta/files`, `/v1beta/files/{id}` | **Store-and-Forward Files Engine** | Always (`singleflight` lazy push on reference) | Token-scoped `files/gmux_*` registry |
| `WSS /v1beta/interactions/live`, `WSS ...BidiGenerateContent` | **Dual-Generation Live Proxy** | Minimal setup rewrite (`store: false`) | 15 s spend pulse + unexpected-disconnect `interaction.complete` frame |
| `POST /v1beta/interactions/{id}:webrtc`, `.../auth_tokens` | **Direct-Only Pass-Through + Watchdog** | Auto-disabled (`422`) when channel sets `proxy_url` | Background Watchdog cancels on budget/duration expiry |

## Tiered Allowlist & `allow_unlisted_models`

- **Strict Default**: Models not listed in `models:` return `404` before scheduler selection.
- **AI Studio Day-0 Escape Hatch**: When an AI Studio channel sets `allow_unlisted_models: true`, `internal/catalog` marks the resolved model `UnlistedOnly: true`, instructing `internal/scheduler` (`RequireAllowUnlisted: true`) to restrict candidates strictly to AI Studio channels with `allow_unlisted_models: true`. Vertex AI channels are **excluded unconditionally** from unlisted traffic.
