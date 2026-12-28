---
title: "OpenAI Dual-Mode & Responses"
description: "Smart Dual-Mode routing for /v1/chat/completions, official cloud pass-through for embeddings and images, and stateful /v1/responses translation via cpa-translator."
---

# OpenAI Dual-Mode & Responses

GemMux supports OpenAI-compatible SDKs, IDE agents, and Codex CLI across `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, `/v1/images/*`, and `/v1/models`.

## Smart Dual-Mode for `/v1/chat/completions`

Rather than forcing every Chat Completions request through local JSON translation, GemMux picks the optimal path per request:

| Condition | Execution Path | Why |
| :--- | :--- | :--- |
| Standard request without `files/gmux_*`, native overrides, or mutating WASM hooks | **Official Cloud Pass-Through** (`/v1beta/openai/chat/completions`) | Zero translation overhead, full Google official OpenAI parity, minimal latency |
| Request references `files/gmux_*`, configures native JSONPath overrides, or activates a mutating WASM plugin | **Local `GemMux/cpa-translator`** (`OpenAI <-> Gemini`) | Enables virtual file URI injection, native Gemini parameter overrides, and hook inspection |

`/v1/embeddings` and `/v1/images/generations` route through Google's official `/v1beta/openai/*` cloud pass-through while still passing through GemMux's authentication, model allowlist, concurrency deposits, and usage accounting.

## OpenAI Responses API (`/v1/responses`)

`/v1/responses` (used by Codex CLI and newer agentic SDKs) is translated locally via [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) into Google's native **Interactions / Gemini** wire format:
- Supports streaming SSE deltas, tool/function calls, reasoning items, and structured outputs.
- Hooks `SetExternalPreviousResponseResolver` directly into GemMux's SQLite WAL `resource_affinity` table so `previous_response_id` chains survive gateway restarts and stay pinned to the originating project.

## Usage Example (`openai` Python SDK)

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8080/v1",
    api_key="gm-sk-local-dev",
)

# Chat Completions (supports aliases like gpt-4o -> gemini-4-neon)
completion = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "Write a Go singleflight example."}],
)
print(completion.choices[0].message.content)
```

## Model Alias Backfill

If your downstream client strictly validates that the returned `"model"` matches the requested ID (for example `gpt-4o` mapped to `gemini-4-neon` in `config.yaml`), GemMux automatically restores the requested alias in both non-streaming JSON responses and streaming SSE chunks.
