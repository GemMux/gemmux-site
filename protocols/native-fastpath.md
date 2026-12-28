---
title: "Native Fast-Path & Cache"
description: "How GemMux exposes a clean root domain for Google GenAI SDKs and protects Gemini 4's 95% implicit prefix cache with Zero-Parse byte pass-through."
---

# Native Fast-Path & Cache

Gemini 4 models automatically apply **95% implicit prefix caching** when consecutive requests share an identical leading byte sequence (4,096+ tokens). Standard JSON proxy middlewares that decode payloads into Go maps (`map[string]any`) and re-marshal them scramble JSON object key ordering, silently destroying cache hit rates and multiplying input bills by up to 20×.

## How the Zero-Parse Fast-Path Works

For all native Google routes (`:generateContent`, `:streamGenerateContent`, `:countTokens`, `/v1beta/interactions`, `/v1beta/decisions`, and stateful resources), GemMux evaluates a fast pre-check before touching any JSON parser:

1. No `files/gmux_*` virtual URI replacement is needed in the payload.
2. No JSONPath `overrides` (`force_set`, `default_set`, `strip_paths`) apply to the downstream token.
3. No request-mutating Track A Go or Track B `wazero` WASM plugin is active on `OnBeforeRequest`.

When all three hold:
- **Path-parameterized routes (`:generateContent`)**: Model routing happens entirely in the URL path. GemMux forwards the original `http.Request.Body` byte slice untouched—the JSON parser never runs.
- **Body-parameterized routes (`/v1beta/interactions`)**: If a model alias differs from the upstream model ID, GemMux performs a **surgical top-level `"model"` byte-span splice**, preserving every remaining byte, key order, and whitespace in the prompt prefix.

## Supported Native Google Endpoints

GemMux serves native routes directly at the **clean root domain** (`https://your-gemmux-host`) with no extra prefix:

- `POST /v1beta/models/{model}:generateContent` & `:streamGenerateContent`
- `POST /v1beta/models/{model}:countTokens` & `:embedContent`
- `POST /v1beta/interactions` (including `background: true` Deep Research and Managed Agents)
- `GET /v1beta/interactions/{id}`, `DELETE /v1beta/interactions/{id}`, `POST /v1beta/interactions/{id}/cancel` (and `:cancel`)
- `POST /v1beta/decisions`
- Stateful CRUD: `/v1beta/cachedContents`, `/v1beta/batches`, `/v1beta/voices`, `/v1beta/agents`, `/v1beta/environments`, `/v1beta/fileSearchStores`

## Connecting Official Clients

### `gemini-api` CLI

```bash
export GEMINI_API_KEY="gm-sk-local-dev"
gemini-api --server-url "http://127.0.0.1:8080" \
  interact --model gemini-4-neon "Analyze the Go scheduler work-stealing algorithm"
```

### Python `google-genai` SDK

```python
from google import genai
from google.genai import types

client = genai.Client(
    api_key="gm-sk-local-dev",
    http_options=types.HttpOptions(base_url="http://127.0.0.1:8080"),
)

response = client.models.generate_content(
    model="gemini-4-neon",
    contents="Explain prefix cache key-order sensitivity.",
)
print(response.text)
```

## Vertex AI Payload Normalization

When a native AI Studio client request fails over or routes to a **Vertex AI** backend channel, `sdk/vertexnorm` applies minimal surgical adjustments required by Vertex AI (`systemInstruction` formatting, regional endpoint mapping, OAuth2 Bearer injection, and Vertex-required `mimeType` for `gs://` file URIs) without altering AI Studio direct paths.
