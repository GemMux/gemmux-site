---
title: "协议路由与零解析 Fast-Path"
description: "详述零解析 Fast-Path 字节剪接、OpenAI 智能双模、Anthropic Messages、/v1beta/decisions 多区域主机与 cpa-translator 边界。"
---

# 协议路由与零解析 Fast-Path

每个入站请求都会依次经过路由前路径安全校验（`hasUnsafePath`）、下游令牌鉴权、显式（或 AI Studio Day-0 未登记）模型解析以及固定并发押金准入，再分派至五条专用执行管线之一。

## 路由前与分发期安全校验

- **路径穿越拦截（`400`）**：在路由或转发之前，`hasUnsafePath` 会同时检查 `r.URL.Path` 与 `r.URL.RawPath`，拦截 `.`、`..`、`\`、NUL（`\x00`）、`%2e`、`%2f` 与 `%5c`，直接返回 HTTP `400`。
- **必填 `model` 字段校验（`400`）**：桥接 OpenAI 云端直通路由（`/v1/embeddings`、`/v1/images/*`）及原生正文模型路由（`/v1beta/decisions`、`cachedContents`、`batches`）要求显式提供顶层 `"model"` 字段，缺失时返回 HTTP `400`。
- **`overrides` 故障关闭（`400`）**：配置了全局、渠道或令牌 `overrides` 时，若 `override.Apply` 执行报错，网关会立即返回 HTTP `400` 中止请求，而不会转发未改写的原始请求体。
- **跨令牌有状态隔离（`404`）**：有状态子路由（`GET`/`DELETE`/`/cancel`）以及请求体引用（`previous_interaction_id`、`previous_response_id`、`cachedContent`）均会校验 `resource_affinity` 中的 `token_id` 所有权，跨令牌访问一律返回 HTTP `404`。
- **禁用上游自动重定向**：所有上游 HTTP 客户端池均将 `CheckRedirect` 设为返回 `http.ErrUseLastResponse`，防止上游重定向泄露凭据。

## 零解析 Fast-Path 缓存保全机制

Gemini 4 的 **95% 隐式前缀缓存** 对前 `4,096+` Token 的 JSON 字节序与键序极其敏感：
- `/v1beta/models/{model}:generateContent` 与 `:streamGenerateContent` 的模型名位于 URL Path 而非 JSON Body——只要未配置 `overrides`、不含 `files/gmux_*` 虚拟文件 URI、且未挂载修改请求正文的 `OnBeforeRequest` 插件，GemMux 会跳过所有 JSON 反序列化与重序列化，直接将原始 `http.Request.Body` 字节流原样透传至上游。
- `/v1beta/interactions` 与 `/v1beta/decisions` 的 `"model"` 位于 JSON 体中——当需要改写模型别名且不涉及其他覆写时，`internal/override` 直接对顶层 `"model"` 字符串执行外科手术式字节剪接，其余字节纹丝不动。

## 多协议路由决策矩阵

| 入站路由 | 默认执行模式 | 触发本地改写 / 转换条件 | 有状态粘性与特殊规则 |
| :--- | :--- | :--- | :--- |
| `GET /v1beta/models`、`GET /v1beta/models/{model}`、`GET /v1/models/{id}` | **本地零上游直出** | 无 | 直接从白名单组装返回（支撑 `gemini-api models get` 无上游延迟） |
| `POST /v1beta/models/{model}:countTokens` | **零解析 Fast-Path** | 虚拟文件 / 覆写 | `skipDeposit: true`（绝不预占并发押金或计费） |
| `POST /v1beta/models/{model}:generateContent` 与 `:streamGenerateContent` | **零解析 Fast-Path** | `files/gmux_*`、令牌 `overrides`、Vertex `role` 补全或改写型钩子 | `thoughtSignature` 体系隔离（严禁 `AI Studio <-> Vertex` 切换） |
| `POST /v1beta/interactions` | **零解析 Fast-Path**（别名时字节剪接 `"model"`） | `files/gmux_*`、令牌 `overrides` 或改写型钩子 | `previous_interaction_id` 项目锁定 + `background: true` 同步落盘 DB |
| `POST /v1beta/decisions` | **零解析 Fast-Path**（`decisions_max_bytes` 独立 110 MiB 上限） | 字节剪接 `"model"` / 虚拟文件 | `gemini-decision-1` 强锁 AI Studio；Vertex `gemini-decision-2` 自动映射 `aiplatform.{us\|eu}.rep.googleapis.com`；识别 `X-Vertex-AI-LLM-Shared-Request-Type: priority` 按 `1.8×` 计费 |
| `GET/DELETE /v1beta/{interactions,cachedContents,batches,voices,agents,environments,fileSearchStores,operations,webhooks}/{id}` | **直连粘性回源** | `:cancel` 规范化为 `/cancel` | 强制查询 `resource_affinity` 并校验 `token_id` 隔离（`404`）；`skipDeposit: true` |
| `POST /v1/chat/completions` | **Google 官方云端直通**（`/v1beta/openai/chat/completions`） | `files/gmux_*`、原生 JSONPath 覆写、`SupportsOpenAICompat=false` 或改写型 WASM 插件 → `cpa-translator` | 响应别名回填 + 体系隔离 |
| `POST /v1/embeddings`、`POST /v1/images/*` | **Google 官方云端直通**（`/v1beta/openai/*`） | 无 | 要求显式 `model`（缺失返回 `400`）+ 响应别名回填 |
| `POST /v1/responses` | **本地 `cpa-translator`**（`Responses <-> Interactions/Gemini`） | 始终 | 通过 `SetExternalPreviousResponseResolver` 对接粘性存储 |
| `POST /v1/messages` | **本地 `cpa-translator`**（`Anthropic <-> Gemini`） | 始终 | `thoughtSignature` 体系隔离 + 别名回填 |
| `POST /v1/audio/transcriptions` 与 `/translations` | **Verbatim 锁定引擎**（`gemini-transcribe-1`） | 始终（`> 14 MiB` 自动走 Files 桥接） | 严格锁定 `mode: verbatim`、`diarization_mode: "none"`，丢弃 `prompt`/`temperature` |
| `POST /v1/audio/speech` | **TTS 伪装引擎**（`gemini-3.8-flash-tts`，24 kHz PCM → WAV） | 始终 | 无状态 |
| `/upload/v1beta/files`、`/v1beta/files/{id}` | **暂存转发 Files 引擎** | 始终（引用时 `singleflight` 懒上推） | 令牌隔离的 `files/gmux_*` 注册表 |
| `WSS /v1beta/interactions/live`、`WSS ...BidiGenerateContent` | **双代际 Live 代理** | 最小化握手改写（`store: false`） | 15 秒实消脉冲 + 异常断连主动下发 `interaction.complete` |
| `POST /v1beta/interactions/{id}:webrtc`、`.../auth_tokens` | **直连透传 + 后台看门狗** | 渠道配置 `proxy_url` 时自动 `422` 拦截 | 后台看门狗在超时/超预算时主动终止 |

## 分层白名单与 `allow_unlisted_models`

- **默认严格白名单**：未在 `models:` 中启用的模型在进入调度器前即返回 `404`。
- **AI Studio 专属 Day-0 逃生舱**：当 AI Studio 渠道启用 `allow_unlisted_models: true` 时，`internal/catalog` 将该次解析标记为 `UnlistedOnly: true`，调度器（`RequireAllowUnlisted: true`）仅允许路由至启用了该选项的 AI Studio 渠道，**无条件屏蔽所有 Vertex AI 渠道**。
