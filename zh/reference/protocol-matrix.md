---
title: "多协议决策矩阵"
description: "完整列出原生 Fast-Path、OpenAI 智能双模、Anthropic Messages、Audio、Files 与双代际 Live 的路由与转换判定条件。"
---

# 多协议决策矩阵

所有入站请求在完成下游 Token 鉴权、显式模型白名单解析与固定并发押金预占后，依据下表进入对应数据面流水线：

| 入站路由 | 默认执行路径 | 触发本地转换条件 | 状态粘性与隔离策略 |
| :--- | :--- | :--- | :--- |
| `POST /v1beta/models/{model}:generateContent` 与 `:streamGenerateContent` | **零解析 Fast-Path** | 含 `files/gmux_*`、配置了 `overrides`、需 Vertex 归一化或触发请求改写钩子 | `thoughtSignature` 严禁跨体系切流 |
| `POST /v1beta/interactions` | **零解析 Fast-Path**（别名仅做顶层 `"model"` 字节切片替换） | 含 `files/gmux_*`、配置了 `overrides` 或触发请求改写钩子 | `previous_interaction_id` 锁 Project；`background: true` 同步写 WAL |
| `GET/DELETE /v1beta/interactions/{id}`、`POST .../cancel` 与 `:cancel` | **粘性直通透传** | 无 | 强查 `resource_affinity` 锁定原后端 |
| `/v1beta/cachedContents`、`/batches`、`/voices`、`/agents`、`/environments`、`/fileSearchStores` | **粘性直通透传** | 无 | 按创建 Project 锁定 |
| `POST /v1/chat/completions` | **Google 官方云端直通**（`/v1beta/openai/chat/completions`） | 含 `files/gmux_*`、配置原生 JSONPath 覆写或启用改写型 WASM 插件 → `cpa-translator` | 自动回填请求别名 + 体系隔离 |
| `POST /v1/embeddings`、`POST /v1/images/*` | **Google 官方云端直通**（`/v1beta/openai/*`） | 无 | 自动回填请求别名 |
| `POST /v1/responses` | **本地 `cpa-translator`**（`Responses <-> Interactions/Gemini`） | 始终 | `previous_response_id` 经 `SetExternalPreviousResponseResolver` 接入 SQLite WAL |
| `POST /v1/messages` | **本地 `cpa-translator`**（`Anthropic <-> Gemini`） | 始终 | `thoughtSignature` 体系隔离 + 别名回填 |
| `POST /v1/audio/transcriptions` 与 `/translations` | **Verbatim 锁定引擎**（`gemini-transcribe-1`） | 始终（`> 14 MiB` 自动转入 Files 引擎） | 临时文件 48 小时后自动回收 |
| `POST /v1/audio/speech` | **TTS 伪装引擎**（`gemini-3.8-flash-tts`，PCM → WAV） | 始终 | 无状态 |
| `/upload/v1beta/files`、`/v1beta/files/{id}` | **暂存转发 Files 引擎** | 始终（推理引用时 `singleflight` 懒上推） | Token 隔离的 `files/gmux_*` 注册表 |
| `WSS /v1beta/interactions/live`、`WSS ...BidiGenerateContent` | **双代际 Live WebSocket 代理** | 最小化握手适配（`store: false`） | 15 秒实消脉冲 + 统一代理隧道 |
| `POST /v1beta/interactions/{id}:webrtc`、`.../auth_tokens` | **仅直连透传 + 看门狗** | 通道配置 `proxy_url` 时自动禁用 | 后台 Watchdog 超时/超预算远程撤销并取消 |
