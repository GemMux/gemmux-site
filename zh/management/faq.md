---
title: "常见问题与排错"
description: "快速排查常见 HTTP 状态码、代理与 WebRTC 报错、gemini-api 凭据优先级以及 Google Cloud Gemini 平台（原 Vertex AI）路由规则。"
---

# 常见问题与排错

## 常见错误码速查

### HTTP `401 Unauthorized`

- **检查令牌是否有效**：确认请求携带的 `gm-sk-*` 存在于 `config.yaml` 的 `tokens:` 列表中且 `enabled: true`。
- **`gemini-api` CLI 携带了错误的 Key**：终端里导出的 `GEMINI_API_KEY` 环境变量优先级高于 `~/.config/gemini-api/config.yaml` 和系统钥匙串。请运行 `gemini-api whoami` 排查当前生效来源，若被旧环境变量覆盖请执行 `unset GEMINI_API_KEY`。

### HTTP `404 Not Found`（明明是合法的 Google 模型）

- **模型尚未加入白名单**：为防误调高价模型，GemMux 默认只放行 `models:` 中启用的模型。请在 `config.yaml` 或 [Web 控制台](/zh/management/web-console) 的 **Models & Pricing** 页面启用该模型。
- **想抢先测试 Day-0 新模型**：可在 **AI Studio** 渠道设置 `allow_unlisted_models: true`。为防云账单意外暴涨，Google Cloud Gemini 平台（原 Vertex AI）渠道始终保持严格白名单，不接受未登记模型。
- **轮询后台任务或有状态 ID 报 404**：如果创建任务后清空了 `./data/gemmux.db`，GemMux 将无法找回该任务归属的 Google 项目。请妥善持久化数据目录（集群部署请使用 PostgreSQL）。

### HTTP `413 Request Entity Too Large`

- 常规 JSON 请求受 `server.request_max_bytes` 限制（默认 `100 MiB`）。
- `/v1beta/decisions` 享有独立的更大上限 `server.decisions_max_bytes`（默认 `110 MiB`）。
- 上传视频、长音频或大 PDF 请使用 `/upload/v1beta/files`（`gemini-api files upload <文件> --wait`），单文件最高支持 `2 GiB`（PDF 上限 `50 MiB`）。

### HTTP `422 Unprocessable Entity`（Live WebRTC 接口）

- WebRTC 实时媒体流（`:webrtc` / `/auth_tokens`）走 UDP 直连，无法经由 HTTP / SOCKS5 代理转发。
- 当渠道配置了 `proxy_url` 时，GemMux 会主动返回 `422`，提醒客户端切换至可穿代理的 WebSocket 模式（`WSS /v1beta/interactions/live`）。

### HTTP `429 Too Many Requests`

根据返回文案区分两种原因：
1. **触发 GemMux 预算或并发上限**：当前渠道或令牌达到了 `daily_usd`、`monthly_usd`、`max_concurrency` 或 `max_bg_concurrency`。打开 [Web 控制台](/zh/management/web-console) 的 **Overview** 页面查看实时消费与在途押金，或适当调高阈值。
2. **所有可用 Google Key 正在冷却**：每分钟限流（RPM）会在 `15–120 秒` 内自动恢复；每日配额耗尽（RPD）会在美国太平洋午夜（`America/Los_Angeles`）自动恢复。建议在更低优先级（如 `priority: 1` 或 `2`）添加付费 AI Studio 或 Google Cloud Gemini 平台（原 Vertex AI）渠道兜底。

## 常见疑问

### 为什么 `gemini-decision-1` 不会路由到我的 Gemini 平台（原 Vertex AI）渠道？

Google 仅在 AI Studio 提供 `gemini-decision-1`（Google Cloud Gemini 平台 / 原 Vertex AI 仅提供 `gemini-decision-2`）。GemMux 会自动将 `gemini-decision-1` 锁定在 AI Studio 渠道上，避免无谓的云端 404 报错。

### 为什么我的请求没有命中 Gemini 4 的 95% 前缀缓存？

隐式前缀缓存要求连续轮次的前 `4,096+` Token 字节完全一致。请确认：
1. 尽量使用原生 Google 接口（`gemini-api` CLI 或官方 GenAI SDK），而非经由 `/v1/chat/completions` 翻译。
2. 未配置会改写请求体的 `overrides`（`force_set` / `default_set` / `strip_paths`），且未启用会修改请求正文的 WASM 插件（如 `dlp-mask` / `hotwords`）。

### 在 Web 控制台修改配置后，会把我写好的 YAML 注释或 `${ENV_VAR}` 弄丢吗？

不会。GemMux 会保留原有的 YAML 注释结构，并将 `${ENV_VAR}` 与 `file://` 占位符原样写回磁盘，不会展开成明文密钥。

### GemMux 支持非官方 OAuth 或个人订阅反代吗？

不支持。GemMux 仅支持官方 Google AI Studio（Gemini Developer API）密钥与官方 Google Cloud Gemini 平台（原 Vertex AI）凭据（`service_account`、`adc`、`express`）。
