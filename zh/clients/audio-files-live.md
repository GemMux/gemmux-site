---
title: "语音、大文件与实时音视频"
description: "通过 GemMux 使用 Whisper 兼容转写、TTS 语音合成、2 GiB 大文件跨渠道上传以及防超支 Live 实时音视频。"
---

# 语音、大文件与实时音视频

除文本对话外，GemMux 还对 Google 的语音转写、TTS 合成、大体积多模态文件以及全双工 Live 实时音视频做了全面封装与成本防护。

## 语音转写（Whisper 兼容）

将任意 OpenAI Whisper 客户端的接口地址指向 `http://127.0.0.1:8080/v1`：

```bash
curl -s http://127.0.0.1:8080/v1/audio/transcriptions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -F "file=@./interview.mp3" \
  -F "model=whisper-1" \
  -F "response_format=srt"
```

### 行为说明

- **严格锁定逐字转写（Verbatim）**：`/v1/audio/transcriptions` 与 `/v1/audio/translations` 底层接入 `gemini-transcribe-1`，强制锁定纯逐字输出（关闭说话人分离、杜绝擅自改写与幻觉）。为防止提示词注入，客户端传入的 `prompt` 与 `temperature` 字段会被主动忽略。
- **支持的输出格式**：`json`、`text`、`srt`、`vtt` 与 `verbose_json`。
- **超大音频自动接管（`> 14 MiB`）**：超过 `14 MiB` 的音频文件会自动走大文件桥接通道，无需担心内联 Base64 体积限制。

## 语音合成（OpenAI TTS 兼容）

```bash
curl -s http://127.0.0.1:8080/v1/audio/speech \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tts-1",
    "voice": "alloy",
    "input": "欢迎使用 GemMux！"
  }' --output hello.wav
```

支持直接传入 OpenAI 音色名（`alloy`、`echo`、`fable`、`onyx`、`nova`、`shimmer`）或 Google 原生音色名（`Kore`、`Puck`、`Charon`、`Algenib` 等），底层由 `gemini-3.8-flash-tts` 输出标准 24 kHz WAV 音频。

## 上传大文件（视频、长音频与 PDF）

通过 `/upload/v1beta/files`（或 `gemini-api files upload <文件> --wait`）一次上传、多次复用：
- **单文件大小上限**：普通音视频文件最高 **`2 GiB`**，PDF 最高 **`50 MiB`**（可在 `config.yaml` 的 `files:` 段调整）。
- **48 小时复用与秒传去重**：文件上传后 48 小时内有效，即使后续请求切换到其他 AI Studio Key 或 Vertex AI 渠道也能自动衔接；重复上传完全相同的文件会直接秒级复用。
- **真实格式校验**：GemMux 会读取文件真实头部字节并对照 Google 官方支持的媒体白名单校验，伪装扩展名或可执行文件会立即被 HTTP `415` 拒绝。
- **Vertex AI GCS 存储桶**：若文件需要被 Vertex AI 模型读取，请为对应 Vertex 渠道配置 `gcs_bucket`（或按区域配置 `gcs_buckets: {global, us, eu}`）。临时上传的 GCS 对象会在 48 小时后由 GemMux 主动清理。

## Live 实时音视频与交互世界模型

GemMux 同时支持两代 Google Live 实时协议：
- **新一代 Live Interactions（`WSS /v1beta/interactions/live`）**：`gemini-live-duplex-1`、`gemini-4-live-translate` 与 `genie-4` 必用通道。
- **经典 Bidi Live（`WSS /ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent`）**：兼容存量客户端。

### 实时会话防超支保护

按秒计费的实时模型（尤其是交互世界模型 `genie-4` 高达 `$0.10/秒`）一旦遇到客户端崩溃或标签页忘关，极易产生意外高额账单。GemMux 默认提供多重止损保护：

```yaml
live:
  max_session_minutes: 30    # 单次实时会话最长持续时间
  silence_timeout_sec: 90    # 长时间静默自动断开
  billing_pulse_sec: 15      # 每 15 秒实时结算并复核预算
  allow_webrtc_direct: true  # 当渠道配置了 proxy_url 时自动关闭
```

- **客户端异常断连即时止损**：如果客户端在未发送结束帧的情况下意外断网或强杀，GemMux 会立即向上游发送 `interaction.complete` 帧，第一时间终止 Google 端按秒计费。
- **WebRTC 直连与代理环境说明**：WebRTC 媒体流（`:webrtc` / `/auth_tokens`）走 UDP 直连，无法穿过 HTTP / SOCKS5 代理。海外直连环境自动放行；当渠道配置了 `proxy_url` 时，GemMux 会返回 HTTP `422` 提示客户端改用可穿代理的 WebSocket 模式（`WSS /v1beta/interactions/live`）。
