---
title: "Dual-Generation Live & WebRTC"
description: "Full-duplex WebSocket proxying for Live Interactions (gemini-live-duplex-1) and BidiGenerateContent with 15-second spend pulses and proxy-gated WebRTC Watchdog."
---

# Dual-Generation Live & WebRTC

Google's real-time multimodal APIs span two distinct generations. GemMux supports **both** natively (`internal/live` + `sdk/live`) while preventing runaway voice/video sessions from draining your budget.

## Dual-Generation WebSocket Support

| Protocol | Endpoint | Target Models | Key Detail |
| :--- | :--- | :--- | :--- |
| **Live Interactions (Next-Gen)** | `WSS /v1beta/interactions/live` | `gemini-live-duplex-1` | Full-duplex audio/video; requires `"store": false` (not supported on `BidiGenerateContent`) |
| **Legacy BidiGenerateContent** | `WSS /ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent` | Classic Multimodal Live models | Full backward compatibility for existing Gemini Live SDK clients |

## 15-Second Real-Spend Pulse & Cutoff Guardrails

Long-lived WebSocket streams bypass per-HTTP-request accounting if left unchecked. GemMux monitors every active Live session continuously:
- **15-Second Billing Pulse (`live.billing_pulse_sec`)**: Accumulates audio/video session usage every 15 seconds into the SQLite WAL ledger and evaluates the token/channel hard budget ceiling in real time. The instant spend crosses the hard cap, GemMux cleanly terminates the WebSocket with an informative close frame.
- **Hard Session Duration (`live.max_session_minutes`, default `30`)**: Prevents forgotten open browser tabs from streaming indefinitely.
- **Silence Timeout (`live.silence_timeout_sec`, default `90`)**: Automatically closes idle audio sessions after 90 seconds of inactivity.
- **Zero-WASM Binary Bypass**: Raw PCM audio/video frames never cross the `wazero` WASM boundary, keeping real-time latency minimal.

## Proxy-Gated `:webrtc` & `/auth_tokens` Watchdog

WebRTC media flows directly over UDP between the client and Google's edge—it **cannot** traverse an HTTP/SOCKS5 `proxy_url`.

GemMux handles this automatically based on channel network topology:
- **Proxied Channels (`proxy_url != ""`)**: `POST /v1beta/interactions/{id}:webrtc` and `/auth_tokens` are automatically disabled with a clear error guiding clients to use the proxied `WSS /v1beta/interactions/live` transport instead.
- **Direct Channels (`proxy_url == ""` and `live.allow_webrtc_direct: true`)**: GemMux permits issuing short-lived `auth_tokens` and immediately spawns a **background Watchdog** goroutine that polls session status and enforces `max_session_minutes` and budget limits by remotely invoking `DELETE .../auth_tokens` and `POST .../cancel` if the session exceeds policy.

Monitor and inspect active sessions live via the WebUI **Live & Files** tab or `GET /api/admin/v1/live`.
