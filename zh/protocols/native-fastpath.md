---
title: "原生 Fast-Path 与缓存保护"
description: "GemMux 如何以干净根域名承载原生 Google GenAI 流量，并通过零解析字节级透传保护 Gemini 4 的 95% 隐式前缀缓存。"
---

# 原生 Fast-Path 与缓存保护

Gemini 4 模型在连续请求共享相同前缀（4,096+ Token）时会自动触发 **95% 隐式前缀缓存折扣**。普通代理网关如果习惯将请求体反序列化进 Go `map[string]any` 再重新编码，会导致 JSON 对象键序随机打乱，隐式缓存直接失效，输入成本瞬间飙升高达 20 倍。

## 零解析 Fast-Path 短路机制

面对所有 Google 原生路由（`:generateContent`、`:streamGenerateContent`、`:countTokens`、`/v1beta/interactions`、`/v1beta/decisions` 及有状态资源端点），GemMux 在进入任何 JSON 解析器前执行快速短路判定：

1. 请求体不包含待替换的虚拟文件标识 `files/gmux_*`。
2. 当前下游 Token 未配置任何 JSONPath `overrides`（`force_set`、`default_set`、`strip_paths`）。
3. 当前无请求改写型 Track A Go 插件或 Track B `wazero` WASM 插件挂载在 `OnBeforeRequest`。

满足上述三个条件时：
- **URL Path 携带模型名的接口（如 `:generateContent`）**：完全不进 JSON 解析器，直接原字节流式透传 `http.Request.Body`。
- **JSON Body 携带模型名的接口（如 `/v1beta/interactions`）**：仅在模型别名与上游模型不同时，对顶层 `"model"` 字段做**字节区间外科手术级替换**，其余字节、键序与空白字符 100% 保持原样。

## 原生干净根域名路由列表

GemMux 直接在根路径暴露官方路由，客户端无需拼接任何非标准前缀：

- `POST /v1beta/models/{model}:generateContent` 与 `:streamGenerateContent`
- `POST /v1beta/models/{model}:countTokens` 与 `:embedContent`
- `POST /v1beta/interactions`（完整支持 `background: true` Deep Research 与托管 Agent）
- `GET /v1beta/interactions/{id}`、`DELETE /v1beta/interactions/{id}`、`POST /v1beta/interactions/{id}/cancel`（同时兼容 `:cancel`）
- `POST /v1beta/decisions`
- 全量有状态资源：`/v1beta/cachedContents`、`/v1beta/batches`、`/v1beta/voices`、`/v1beta/agents`、`/v1beta/environments`、`/v1beta/fileSearchStores`

## 官方客户端接入示例

### `gemini-api` CLI

```bash
export GEMINI_API_KEY="gm-sk-local-dev"
gemini-api --server-url "http://127.0.0.1:8080" \
  interact --model gemini-4-neon "分析 Go 调度器的工作窃取机制"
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
    contents="解释隐式前缀缓存对 JSON 键序的敏感性。",
)
print(response.text)
```

## Vertex AI 负载外科手术归一化

当原生 AI Studio 请求路由或容灾切换至 **Vertex AI** 后端时，`sdk/vertexnorm` 会自动完成 Vertex 所需最小化适配（`systemInstruction` 结构归一化、区域 Host 路由、OAuth2 Bearer 注入以及 `gs://` URI 必填 `mimeType` 补齐），同时绝不影响 AI Studio 直通链路。
