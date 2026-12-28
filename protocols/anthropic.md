---
title: "Anthropic Messages"
description: "Connect Claude Code and Anthropic SDKs to Google AI Studio and Vertex AI through GemMux's /v1/messages translation bridge."
---

# Anthropic Messages

GemMux exposes `/v1/messages` (and `/v1/messages/count_tokens`) powered by [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator), allowing **Claude Code** and standard Anthropic SDKs to run smoothly on Gemini 4 models backed by your AI Studio or Vertex AI pools.

## Capabilities Supported

- **Streaming & Non-Streaming SSE**: Translates Gemini SSE events into Anthropic `message_start`, `content_block_start`, `content_block_delta`, `message_delta`, and `message_stop` frames.
- **Tool Use & Thinking Blocks**: Maps Anthropic `tool_use` / `tool_result` blocks and extended thinking parameters cleanly onto Gemini function calls and thinking configurations.
- **Cross-Protocol Model Aliases**: Map `claude-sonnet-4-5`, `claude-opus-4-5`, or custom aliases in `config.yaml` to `gemini-4-neon` / `gemini-4-hydrogen` with automatic response alias backfill.
- **`thoughtSignature` Isolation**: When upstream Gemini returns encrypted thinking signatures, GemMux tags the session family so retries never cross between AI Studio and Vertex AI.

## Connecting Claude Code

Use the WebUI **Plugins & CLI** 1-click injector (with automatic backup/restore of `~/.claude/settings.json`), or set environment variables directly:

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_AUTH_TOKEN="gm-sk-local-dev"
claude
```

## Connecting Anthropic Python SDK

```python
import anthropic

client = anthropic.Anthropic(
    base_url="http://127.0.0.1:8080",
    api_key="gm-sk-local-dev",
)

message = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Explain zero-CGO Go builds."}],
)
print(message.content[0].text)
```

::: tip Authentication Header Flexibility
GemMux accepts downstream `gm-sk-*` tokens via `x-api-key`, `Authorization: Bearer ...`, or `x-goog-api-key`, so Anthropic, OpenAI, and Google SDKs all authenticate transparently.
:::
