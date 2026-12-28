---
title: "Audio, Files & Live Voice"
description: "Use Whisper-compatible speech-to-text, text-to-speech, large media uploads (up to 2 GiB), and full-duplex Live voice & world sessions through GemMux."
---

# Audio, Files & Live Voice

Beyond text chat, GemMux handles Google's multimodal audio, large-file, and real-time WebSocket workflows cleanly across both AI Studio and Vertex AI.

## Speech-to-Text (Whisper-Compatible)

Point any OpenAI Whisper client at `http://127.0.0.1:8080/v1`:

```bash
curl -s http://127.0.0.1:8080/v1/audio/transcriptions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -F "file=@./interview.mp3" \
  -F "model=whisper-1" \
  -F "response_format=srt"
```

### What to Expect

- **Strictly Verbatim Output**: `/v1/audio/transcriptions` and `/v1/audio/translations` run over `gemini-transcribe-1` locked to pure verbatim transcription (no speaker labels, no hallucinated rewrites). Client `prompt` and `temperature` fields are intentionally ignored to prevent prompt injection or drift.
- **Supported Response Formats**: `json`, `text`, `srt`, `vtt`, and `verbose_json`.
- **Large Recordings (`> 14 MiB`)**: Audio files larger than `14 MiB` are automatically staged through GemMux's Files engine so uploads succeed without hitting inline Base64 size caps.

## Text-to-Speech (OpenAI TTS-Compatible)

```bash
curl -s http://127.0.0.1:8080/v1/audio/speech \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tts-1",
    "voice": "alloy",
    "input": "Welcome to GemMux!"
  }' --output hello.wav
```

GemMux maps standard OpenAI voices (`alloy`, `echo`, `fable`, `onyx`, `nova`, `shimmer`) or native Gemini studio voices (`Kore`, `Puck`, `Charon`, `Algenib`, etc.) onto `gemini-3.8-flash-tts` and returns clean 24 kHz WAV audio.

## Uploading Large Files (Videos, Audio & PDFs)

Upload media once via `/upload/v1beta/files` (or `gemini-api files upload <path> --wait`):
- **File Limits**: Up to **`2 GiB`** per general media file and **`50 MiB`** per PDF (configurable under `files:` in `config.yaml`).
- **48-Hour Lifetime & Deduplication**: Uploaded files remain reusable across requests for `48` hours, even if requests switch between different AI Studio keys or fail over to Vertex AI. Re-uploading the exact same file reuses the existing copy automatically.
- **Format Safety**: GemMux checks real file headers against Google's supported media formats (images, audio, video, PDF, text/CSV/code) and rejects mismatched or unsupported executables with HTTP `415`.
- **Vertex AI GCS Setup**: If you route file-referencing prompts to Vertex AI, configure `gcs_bucket` (or regional `gcs_buckets: {global, us, eu}`) on your Vertex channel. GemMux automatically cleans up staged GCS objects after 48 hours.

## Real-Time Live Voice & World Models

GemMux supports both generations of Google Live APIs:
- **Live Interactions (`WSS /v1beta/interactions/live`)** — required for `gemini-live-duplex-1`, `gemini-4-live-translate`, and `genie-4`.
- **Classic Bidi Live (`WSS /ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent`)** — supported for legacy clients.

### Built-In Spend Safeguards for Live Sessions

Continuous real-time models (especially interactive rendering like `genie-4` at `$0.10/sec`) can run up bills quickly if a client crashes or a browser tab is left open. GemMux protects you automatically:

```yaml
live:
  max_session_minutes: 30    # Hard per-session duration cap
  silence_timeout_sec: 90    # Auto-close idle/silent streams
  billing_pulse_sec: 15      # Settle spend & check budget every 15s
  allow_webrtc_direct: true  # Auto-disabled when channel uses proxy_url
```

- **Instant Disconnect Stop-Loss**: If your client drops unexpectedly without closing cleanly, GemMux immediately sends an `interaction.complete` signal to Google so server-side per-second billing stops right away.
- **WebRTC vs Proxied Networks**: Direct WebRTC (`POST /v1beta/interactions/{id}:webrtc` and `/auth_tokens`) uses direct UDP media and cannot traverse HTTP/SOCKS5 proxies. On direct overseas connections it works automatically; when an upstream channel sets `proxy_url`, GemMux returns HTTP `422` so your app knows to fall back to proxied WebSocket mode (`WSS /v1beta/interactions/live`).
