---
title: "OpenAI SDK & Codex CLI"
description: "Use OpenAI Python/Node SDKs, Codex CLI, and any OpenAI-compatible app with GemMux across /v1/chat/completions, /v1/responses, embeddings, and images."
---

# OpenAI SDK & Codex CLI

GemMux supports the standard OpenAI API surface under `/v1`, allowing OpenAI SDKs, **Codex CLI**, IDE extensions, and chat UIs to run against Google AI Studio and Vertex AI seamlessly.

## Supported OpenAI Routes

| Route | What It Supports |
| :--- | :--- |
| `POST /v1/chat/completions` | Streaming & non-streaming chat, structured JSON output, function/tool calling |
| `POST /v1/responses` | Stateful multi-turn `previous_response_id` chains (surviving restarts for 55 days) |
| `POST /v1/embeddings` | Text & multimodal embeddings (e.g., `gemini-embedding-2`) |
| `POST /v1/images/generations` | Image generation mapped to Gemini / Nano Banana image models |
| `POST /v1/audio/*` | Speech-to-text and text-to-speech — see [Audio, Files & Live Voice](/clients/audio-files-live) |
| `GET /v1/models` & `/v1/models/{id}` | Lists enabled models and aliases for your token |

## 1. Map OpenAI Aliases (Optional)

You can call Gemini model names directly (e.g., `model="gemini-4-neon"`), or add familiar aliases in `config.yaml`:

```yaml
models:
  - id: "gpt-4o"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gpt-4o-mini"
    upstream_model: "gemini-4-hydrogen"
    enabled: true
  - id: "text-embedding-3-large"
    upstream_model: "gemini-embedding-2"
    enabled: true
```

## 2. Configure Codex CLI

### 1-Click Setup

Open `http://127.0.0.1:8080/` → **Plugins & CLI**, choose a token, and click **Inject** next to **Codex CLI** (backs up `~/.codex/config.toml` automatically).

### Manual `~/.codex/config.toml`

```toml
model_provider = "gemmux"
model = "gemini-4-neon"

[model_providers.gemmux]
name = "GemMux"
base_url = "http://127.0.0.1:8080/v1"
env_key = "GEMMUX_API_KEY"
wire_api = "responses"
```

Then export your token and run Codex:

```bash
export GEMMUX_API_KEY="gm-sk-local-dev"
codex
```

## 3. OpenAI Python & TypeScript SDKs

### Python (`openai`)

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8080/v1",
    api_key="gm-sk-local-dev",
)

# Chat Completions
resp = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "Give me 3 PostgreSQL indexing tips."}],
)
print(resp.choices[0].message.content)

# Stateful Responses API
r1 = client.responses.create(model="gemini-4-neon", input="Draft a release checklist.")
r2 = client.responses.create(
    model="gemini-4-neon",
    previous_response_id=r1.id,
    input="Now turn it into a Markdown table.",
)
print(r2.output_text)
```

### TypeScript (`openai`)

```ts
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://127.0.0.1:8080/v1",
  apiKey: "gm-sk-local-dev",
});

const completion = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Explain HTTP/3 in two sentences." }],
});
console.log(completion.choices[0].message.content);
```

::: tip Include `/v1` in OpenAI Base URLs
Unlike Google GenAI SDKs and Claude Code, OpenAI SDKs and Codex CLI expect `/v1` at the end of `base_url` (`http://127.0.0.1:8080/v1`).
:::
