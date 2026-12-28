---
title: "Claude Code & Anthropic"
description: "Connect Claude Code CLI and official Anthropic SDKs to GemMux using /v1/messages and seamless model aliases."
---

# Claude Code & Anthropic SDKs

GemMux exposes an Anthropic-compatible `/v1/messages` endpoint (supporting streaming SSE, tool calling, and thinking blocks) so you can drive **Claude Code** and Anthropic SDK applications with your Google AI Studio or Vertex AI Gemini models.

## 1. Enable Claude Model Aliases in `config.yaml`

Map the Claude model IDs your client requests onto the Gemini models you want to run underneath:

```yaml
models:
  - id: "claude-sonnet-4-5"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "claude-opus-4-5"
    upstream_model: "gemini-4-carbon"
    enabled: true
  - id: "claude-haiku-4-5"
    upstream_model: "gemini-4-hydrogen"
    enabled: true
```

GemMux automatically returns your requested alias (e.g., `claude-sonnet-4-5`) in responses so client tooling never complains about unexpected model names.

## 2. Configure Claude Code CLI

### Option A: 1-Click Setup from the Web Console

1. Open `http://127.0.0.1:8080/` and navigate to **Plugins & CLI**.
2. Select your downstream token (`gm-sk-*`) and click **Inject** next to **Claude Code**.
3. GemMux backs up your existing `~/.claude/settings.json` automatically before updating it—you can click **Restore** anytime.

### Option B: Environment Variables (Manual)

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_API_KEY="gm-sk-local-dev"
export ANTHROPIC_MODEL="claude-sonnet-4-5"

claude
```

### Option C: `~/.claude/settings.json`

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "http://127.0.0.1:8080",
    "ANTHROPIC_API_KEY": "gm-sk-local-dev",
    "ANTHROPIC_MODEL": "claude-sonnet-4-5"
  }
}
```

## 3. Official Anthropic Python SDK

```python
import anthropic

client = anthropic.Anthropic(
    base_url="http://127.0.0.1:8080",
    api_key="gm-sk-local-dev",
)

message = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Review this Go mutex usage for deadlocks."}],
)
print(message.content[0].text)
```

## Good to Know

- **Do not include `/v1` in `ANTHROPIC_BASE_URL`**: Anthropic SDKs and Claude Code append `/v1/messages` automatically.
- **Seamless Failover on `429`**: If your P0 free AI Studio key hits a rate limit before streaming begins, GemMux transparently retries on the next available key or channel without aborting your Claude Code turn.
