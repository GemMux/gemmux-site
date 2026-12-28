---
title: "Verbatim 语音转写与 TTS"
description: "基于 gemini-transcribe-1（100% 强制锁定 verbatim）与 gemini-3.8-flash-tts 的 OpenAI /v1/audio/* 伪装接口。"
---

# Verbatim 语音转写与 TTS

GemMux 提供完全兼容 OpenAI 规范的语音端点（`/v1/audio/transcriptions`、`/v1/audio/translations` 与 `/v1/audio/speech`），让现有播客转写流程、字幕工具与语音应用零代码切换至高性价比的 Google 官方语音模型。

## 100% 强制锁定 `verbatim` 逐字转写

与容易产生幻觉、擅自总结或插入多余说话人标签的通用 LLM 转写封装不同，GemMux 的语音转写引擎（`internal/audio` + `sdk/audio`）实施**不可绕过的逐字硬锁**：

- 上游默认接入 `gemini-transcribe-1`（单音频最高 8 小时、约 $0.19/小时；调度至 Vertex AI 时自动切换至 `us` 区域）。
- 请求载荷 **100% 锁定**为 `mode: "verbatim"` 与 `diarization_mode: "none"`。
- 主动丢弃下游传入的 `prompt` 与 `temperature` 字段，且不提供任何逃生舱模型后缀，杜绝提示词漂移。
- 完整支持 `json`、`text`、`verbose_json`、`srt` 与 `vtt` 输出格式。

## 大音频自动桥接（`> 14 MiB`）

小于等于 `14 MiB` 的音频采用内联快速通道；当 multipart 上传音频超过 **`14 MiB`**（如长达数小时的会议录音）时，GemMux 自动将音频流托管至 [Files 暂存转发引擎](/zh/media/files)，附带校验后的真实 `mimeType` 懒加载上推至 AI Studio Files API 或 Vertex GCS，再以 File URI 调用 `gemini-transcribe-1`，48 小时后自动回收清理。

## 文本转语音（`/v1/audio/speech`）

`/v1/audio/speech` 将 OpenAI 音色名（`alloy`、`echo`、`fable`、`onyx`、`nova`、`shimmer`）或 Google 原生音色映射至 `gemini-3.8-flash-tts`，通过 `sdk/audio` 将 Google 返回的 24 kHz 16-bit 单声道原始 PCM 实时封装为标准 RIFF WAV 音频流返回客户端。

## 调用示例

```bash
# 通过 OpenAI Whisper 兼容接口导出 SRT 字幕
curl http://127.0.0.1:8080/v1/audio/transcriptions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -F "model=whisper-1" \
  -F "file=@interview.mp3" \
  -F "response_format=srt"

# 通过 OpenAI TTS 兼容接口合成语音
curl http://127.0.0.1:8080/v1/audio/speech \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","voice":"nova","input":"欢迎使用 GemMux 网关。"}' \
  --output welcome.wav
```
