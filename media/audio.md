---
title: "Verbatim Whisper & TTS"
description: "OpenAI-compatible /v1/audio/* endpoints backed by gemini-transcribe-1 (strictly locked verbatim mode) and gemini-3.8-flash-tts."
---

# Verbatim Whisper & TTS

GemMux exposes OpenAI-compatible audio endpoints (`/v1/audio/transcriptions`, `/v1/audio/translations`, and `/v1/audio/speech`) so existing podcast pipelines, subtitle tools, and voice apps can leverage Google's ultra-low-cost speech models with zero code changes.

## Strictly Locked `verbatim` Transcription

Unlike generic LLM transcription wrappers that hallucinate, summarize, or inject unsolicited speaker tags, GemMux's `/v1/audio/transcriptions` and `/v1/audio/translations` handlers (`internal/audio` + `sdk/audio`) enforce a **hard verbatim invariant**:

- Upstream model defaults to `gemini-transcribe-1` (up to 8 hours per file at ~$0.19/hour; auto-routes to Vertex `us` region when dispatched to Vertex AI).
- Request payload is **100% locked** to `mode: "verbatim"` and `diarization_mode: "none"`.
- Downstream `prompt` and `temperature` fields are intentionally discarded—there are no model-suffix escape hatches that weaken verbatim accuracy.
- Supports `json`, `text`, `verbose_json`, `srt`, and `vtt` output formats.

## Automatic Large-File Routing (`> 14 MiB`)

Inline base64 audio payloads work cleanly for short clips (`<= 14 MiB`). When a multipart upload exceeds **`14 MiB`** (for example, a 3-hour meeting recording), GemMux transparently stages the stream into the [Store-and-Forward Files Engine](/media/files), pushes it lazily to AI Studio Files API or Vertex GCS with its verified `mimeType`, runs `gemini-transcribe-1` by file URI, and lets the 48-hour garbage collector clean it up automatically.

## Text-to-Speech (`/v1/audio/speech`)

`/v1/audio/speech` maps OpenAI voices (`alloy`, `echo`, `fable`, `onyx`, `nova`, `shimmer`) or native Google voice names onto `gemini-3.8-flash-tts`, receiving raw 24 kHz 16-bit mono PCM from Google and wrapping it cleanly into standard RIFF WAV headers (via `sdk/audio`) before streaming back to the client.

## Examples

```bash
# Transcribe audio via OpenAI Whisper-compatible endpoint
curl http://127.0.0.1:8080/v1/audio/transcriptions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -F "model=whisper-1" \
  -F "file=@interview.mp3" \
  -F "response_format=srt"

# Synthesize speech via OpenAI TTS-compatible endpoint
curl http://127.0.0.1:8080/v1/audio/speech \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","voice":"nova","input":"Welcome to GemMux."}' \
  --output welcome.wav
```
