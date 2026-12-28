---
title: "Anthropic Messages"
description: "通过 GemMux 的 /v1/messages 转换桥接层，让 Claude Code 与 Anthropic SDK 无缝调用 Google AI Studio 与 Vertex AI。"
---

# Anthropic Messages

GemMux 基于 [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) 提供完整的 `/v1/messages`（及 `/v1/messages/count_tokens`）协议支持，使 **Claude Code** 及各类 Anthropic SDK 能够透明调用你配置的 AI Studio 或 Vertex AI 模型池。

## 核心支持能力

- **流式与非流式 SSE 协议对齐**：将 Gemini 流式分片完整转换为 Anthropic 标准的 `message_start`、`content_block_start`、`content_block_delta`、`message_delta` 与 `message_stop` 事件序列。
- **工具调用与思考块**：精确映射 Anthropic `tool_use` / `tool_result` 与扩展思考参数到 Gemini 函数调用及思考配置。
- **跨协议模型别名**：在 `config.yaml` 中将 `claude-sonnet-4-5`、`claude-opus-4-5` 等别名映射到 `gemini-4-neon` / `gemini-4-hydrogen`，响应自动回填原始别名。
- **`thoughtSignature` 体系隔离**：上游返回加密思考签名后，调度器自动锁定会话所属后端体系，禁止跨 `AI Studio <-> Vertex AI` 重试。

## 接入 Claude Code

推荐直接在控制台 **Plugins & CLI** 页签点击一键注入（自动备份 `~/.claude/settings.json` 并支持一键回滚），或手动导出环境变量：

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_AUTH_TOKEN="gm-sk-local-dev"
claude
```

## 接入 Anthropic Python SDK

```python
import anthropic

client = anthropic.Anthropic(
    base_url="http://127.0.0.1:8080",
    api_key="gm-sk-local-dev",
)

message = client.messages.create(
    model="claude-sonnet-4-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "介绍零 CGO Go 编译的优势"}],
)
print(message.content[0].text)
```

::: tip 多认证头自动兼容
GemMux 同时识别 `x-api-key`、`Authorization: Bearer ...` 与 `x-goog-api-key` 请求头中的 `gm-sk-*` 密钥，各类官方 SDK 无需额外改造。
:::
