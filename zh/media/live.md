---
title: "双代际 Live 与 WebRTC 门控"
description: "同时支持新一代 Live Interactions (gemini-live-duplex-1) 与旧版 BidiGenerateContent 的 15 秒实消脉冲熔断，以及代理感知 WebRTC 看门狗。"
---

# 双代际 Live 与 WebRTC 门控

Google 实时音视频 API 横跨两代协议。GemMux 在 `internal/live` 与 `sdk/live` 中原生支持**双代际全双工代理**，并针对长连接流式场景构建实时防账单失控护栏。

## 双代际 WebSocket 通道支持

| 协议代际 | 接入端点 | 目标模型 | 关键差异 |
| :--- | :--- | :--- | :--- |
| **新一代 Live Interactions** | `WSS /v1beta/interactions/live` | `gemini-live-duplex-1` | 旗舰全双工音视频模型，强制要求 `"store": false`（**不支持旧版 `BidiGenerateContent`**） |
| **经典 BidiGenerateContent** | `WSS /ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent` | 传统 Multimodal Live 模型 | 完整向后兼容现有 Gemini Live SDK |

## 15 秒实消脉冲与连接熔断护栏

WebSocket 长连接无法等待请求结束才扣费。GemMux 为每条活跃 Live 会话运行持续记账循环：
- **15 秒实消脉冲（`live.billing_pulse_sec`）**：每 15 秒按实时音视频用量向 SQLite WAL 结算增量费用并校验 Token/通道硬上限，一旦越线立刻主动下发优雅关闭帧掐断连接。
- **单次会话最长时长（`live.max_session_minutes`，默认 `30` 分钟）**：防止遗忘关闭的网页标签页持续空烧费用。
- **静音超时断开（`live.silence_timeout_sec`，默认 `90` 秒）**：连续 90 秒无有效交互帧自动释放连接。
- **二进制音频帧零 WASM 旁路**：原始 PCM 音视频帧绝不进入 `wazero` 沙箱，确保端到端低延迟。

## 代理感知 `:webrtc` 与 `/auth_tokens` 看门狗

WebRTC 媒体流走客户端与 Google 边缘节点的 UDP 直连，**无法穿透网关的 HTTP/SOCKS5 `proxy_url`**。

GemMux 根据通道网络拓扑自动切换安全策略：
- **受限代理环境（`proxy_url != ""`）**：自动拦截 `POST /v1beta/interactions/{id}:webrtc` 与 `/auth_tokens`，明确引导客户端切换至可穿透代理的 `WSS /v1beta/interactions/live` 模式。
- **海外直连环境（`proxy_url == ""` 且 `live.allow_webrtc_direct: true`）**：允许透传签发临时 `auth_tokens`，同时在后台立刻拉起 **Watchdog 看门狗协程**持续轮询会话状态；一旦触及预算上限或时长红线，主动调用远端 `DELETE .../auth_tokens` 与 `POST .../cancel` 强制终结会话。

在控制台 **Live & Files** 页签或 `GET /api/admin/v1/live` 可实时查看所有活跃会话时长与累计费用。
