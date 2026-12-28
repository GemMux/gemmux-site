---
title: "OpenAI 双模与 Responses"
description: "/v1/chat/completions 智能双模路由、Embeddings/Images 云端直通，以及基于 cpa-translator 的有状态 /v1/responses 转换。"
---

# OpenAI 双模与 Responses

GemMux 完整覆盖 OpenAI 生态客户端、IDE 插件与 Codex CLI 所需的 `/v1/chat/completions`、`/v1/responses`、`/v1/embeddings`、`/v1/images/*` 与 `/v1/models` 接口。

## `/v1/chat/completions` 智能双模路由

GemMux 不会盲目将所有 Chat Completions 请求都拖入本地协议转换，而是按请求特征动态择优：

| 请求特征 | 执行路径 | 优势 |
| :--- | :--- | :--- |
| 常规请求（不含 `files/gmux_*`、无原生参数覆写、无请求改写型 WASM 插件） | **Google 官方云端直通**（`/v1beta/openai/chat/completions`） | 零本地协议转换开销、100% 紧跟 Google 官方 OpenAI 兼容层演进 |
| 命中 `files/gmux_*` 虚拟文件、配置了原生 JSONPath 覆写，或启用了请求改写型 WASM 插件 | **本地 [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator)**（`OpenAI <-> Gemini`） | 解锁跨体系文件注入、原生参数覆写与插件审查能力 |

`/v1/embeddings` 与 `/v1/images/generations` 默认走 Google 官方 `/v1beta/openai/*` 云端直通，同时完整受控于 GemMux 鉴权、模型白名单、固定并发押金与用量记账。

## OpenAI Responses API（`/v1/responses`）

面向 Codex CLI 与新一代 Agent SDK 的 `/v1/responses` 由 `GemMux/cpa-translator` 在本地双向转换为 Google 原生 **Interactions / Gemini** 协议：
- 完整支持流式 SSE 事件、工具调用、推理块与结构化输出。
- 通过 `SetExternalPreviousResponseResolver` 钩子直接接入 GemMux 的 SQLite WAL `resource_affinity` 表，确保 `previous_response_id` 会话链跨重启不失效并严格锁定原归属 Project。

## Python `openai` SDK 示例

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8080/v1",
    api_key="gm-sk-local-dev",
)

completion = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "写一段 Go singleflight 防缓存击穿示例"}],
)
print(completion.choices[0].message.content)
```

## 模型别名自动回填

如果在 `config.yaml` 中将 `gpt-4o` 映射到了 `gemini-4-neon`，GemMux 会在非流式响应体与 SSE 流式分片中自动将 `"model"` 回填为客户端请求的原始别名，避免严格校验模型名的 SDK 报错。
