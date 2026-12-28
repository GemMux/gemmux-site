---
title: "Claude Code 与 Anthropic"
description: "通过 /v1/messages 与模型别名将 Claude Code CLI 及官方 Anthropic SDK 接入 GemMux。"
---

# Claude Code 与 Anthropic SDK

GemMux 原生暴露兼容 Anthropic Messages 标准的 `/v1/messages` 接口（完整支持 SSE 流式输出、工具调用与思维块），让你可以直接使用 **Claude Code** 与 Anthropic SDK 调用自己的 Google AI Studio 或 Vertex AI Gemini 模型。

## 1. 在 `config.yaml` 中映射 Claude 模型别名

将客户端请求的 Claude 模型名映射到目标 Gemini 模型：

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

响应中会自动回填客户端请求的别名（例如 `claude-sonnet-4-5`），确保客户端逻辑不会因为模型名不一致而报错。

## 2. 配置 Claude Code CLI

### 方式一：Web 控制台一键配置（推荐）

1. 打开 `http://127.0.0.1:8080/`，进入 **Plugins & CLI** 页面。
2. 选择一个下游令牌（`gm-sk-*`），点击 **Claude Code** 右侧的 **Inject**。
3. GemMux 会先自动备份现有的 `~/.claude/settings.json`，随时可点击 **Restore** 无损还原。

### 方式二：通过环境变量启动

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_API_KEY="gm-sk-local-dev"
export ANTHROPIC_MODEL="claude-sonnet-4-5"

claude
```

### 方式三：手工编辑 `~/.claude/settings.json`

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "http://127.0.0.1:8080",
    "ANTHROPIC_API_KEY": "gm-sk-local-dev",
    "ANTHROPIC_MODEL": "claude-sonnet-4-5"
  }
}
```

## 3. 官方 Anthropic Python SDK

```python
import anthropic

client = anthropic.Anthropic(
    base_url="http://127.0.0.1:8080",
    api_key="gm-sk-local-dev",
)

message = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "帮我检查这段 Go 互斥锁代码是否存在死锁风险。"}],
)
print(message.content[0].text)
```

## 注意事项

- **`ANTHROPIC_BASE_URL` 末尾不要加 `/v1`**：Claude Code 和官方 Anthropic SDK 会自动追加 `/v1/messages`。
- **首字节前无感故障切换**：若 P0 免费 AI Studio Key 在输出首字节前遇到 `429` 限流，GemMux 会自动换下一把健康 Key 或渠道重试，不会打断当前 Claude Code 会话。
