---
title: "OpenAI SDK 与 Codex CLI"
description: "通过 /v1/chat/completions、/v1/responses、Embeddings 与 Images 接口将 OpenAI SDK、Codex CLI 与各类兼容应用接入 GemMux。"
---

# OpenAI SDK 与 Codex CLI

GemMux 在 `/v1` 下提供标准 OpenAI 兼容接口，支持 OpenAI 官方 SDK、**Codex CLI** 以及各类 IDE 插件和聊天前端无缝使用 Google AI Studio 与 Vertex AI。

## 支持的 OpenAI 接口

| 接口路径 | 支持能力 |
| :--- | :--- |
| `POST /v1/chat/completions` | 流式/非流式对话、结构化 JSON 输出、函数/工具调用 |
| `POST /v1/responses` | 有状态多轮 `previous_response_id` 会话链（重启不丢失，最长保留 55 天） |
| `POST /v1/embeddings` | 文本与多模态向量嵌入（如 `gemini-embedding-2`） |
| `POST /v1/images/generations` | 图像生成（映射到 Gemini / Nano Banana 图像模型） |
| `POST /v1/audio/*` | 语音转写与语音合成 — 详见 [语音、大文件与实时音视频](/zh/clients/audio-files-live) |
| `GET /v1/models` 与 `/v1/models/{id}` | 列出当前令牌可用模型与别名 |

## 1. 配置 OpenAI 模型别名（可选）

客户端既可以直接传入 Gemini 模型名（如 `gemini-4-neon`），也可以在 `config.yaml` 中添加习惯的 OpenAI 别名：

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

## 2. 配置 Codex CLI

### 一键配置

打开 `http://127.0.0.1:8080/` → **Plugins & CLI**，选择令牌并点击 **Codex CLI** 右侧的 **Inject**（自动备份 `~/.codex/config.toml`）。

### 手工编辑 `~/.codex/config.toml`

```toml
model_provider = "gemmux"
model = "gemini-4-neon"

[model_providers.gemmux]
name = "GemMux"
base_url = "http://127.0.0.1:8080/v1"
env_key = "GEMMUX_API_KEY"
wire_api = "responses"
```

导出密钥后即可启动 Codex：

```bash
export GEMMUX_API_KEY="gm-sk-local-dev"
codex
```

## 3. OpenAI Python 与 TypeScript SDK

### Python（`openai`）

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8080/v1",
    api_key="gm-sk-local-dev",
)

# Chat Completions
resp = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "给我三条 PostgreSQL 索引优化建议。"}],
)
print(resp.choices[0].message.content)

# 有状态 Responses API
r1 = client.responses.create(model="gemini-4-neon", input="起草一份版本发布检查清单。")
r2 = client.responses.create(
    model="gemini-4-neon",
    previous_response_id=r1.id,
    input="把它整理成 Markdown 表格。",
)
print(r2.output_text)
```

### TypeScript（`openai`）

```ts
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://127.0.0.1:8080/v1",
  apiKey: "gm-sk-local-dev",
});

const completion = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "用两句话介绍 HTTP/3 的核心优势。" }],
});
console.log(completion.choices[0].message.content);
```

::: tip OpenAI 客户端请保留末尾的 `/v1`
与 Google GenAI SDK 和 Claude Code 不同，OpenAI SDK 与 Codex CLI 的 `base_url` 必须包含 `/v1`（即 `http://127.0.0.1:8080/v1`）。
:::
