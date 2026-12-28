---
title: "Google gemini-api CLI"
description: "Connect Google's official gemini-api CLI to your custom GemMux server using an API key—plus real-world examples for generate, decide, media, files, and background agents."
---

# Google `gemini-api` CLI

Google's official [`gemini-api`](https://github.com/google-gemini/gemini-api-cli) CLI exposes every Gemini API capability directly from the terminal—text generation, calibrated decisions, image/music/video generation, verbatim TTS and transcription, file uploads, and background Deep Research agents.

Because GemMux serves native Google API routes directly at its root URL (no extra `/v1beta` prefix required), `gemini-api` connects cleanly via `--server-url` and your GemMux API key (`gm-sk-*`).

## 1. Install `gemini-api`

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/google-gemini/gemini-api-cli/main/scripts/install.sh | bash
```

Verify installation:

```bash
gemini-api --version
```

## 2. Connect to Your Custom GemMux Server

### Method A: Save Configuration with `gemini-api configure` (Recommended)

Point `gemini-api` at your GemMux server URL and downstream token (`gm-sk-*` from `tokens:` in your `config.yaml`):

```bash
# Interactive or single-command setup (stores API key in OS keychain + server_url in config.yaml)
gemini-api configure \
  --server-url http://127.0.0.1:8080 \
  --api-key gm-sk-local-dev
```

On **headless Linux servers, containers, or SSH sessions** without an OS keyring, pass `--no-keyring` (or set `GEMINI_NO_KEYRING=true`) so both `server_url` and `api_key` are written cleanly to `~/.config/gemini-api/config.yaml`:

```bash
gemini-api configure \
  --server-url https://gemmux.example.com \
  --api-key gm-sk-local-dev \
  --no-keyring
```

### Method B: Edit `~/.config/gemini-api/config.yaml` Directly

You can also create or edit `~/.config/gemini-api/config.yaml` directly (or use GemMux Web Console's **1-Click CLI Setup** under **Plugins & CLI**):

```yaml
server_url: http://127.0.0.1:8080
api_key: gm-sk-local-dev
```

### Method C: Environment Variables (CI / Scripts / Per-Shell Override)

For temporary overrides or CI pipelines, export environment variables instead of modifying your workstation config:

```bash
export GEMINI_SERVER_URL="http://127.0.0.1:8080"
export GEMINI_API_KEY="gm-sk-local-dev"
```

Or pass flags directly on a single command:

```bash
gemini-api --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev \
  generate --model gemini-4-neon "Hello from GemMux!"
```

::: warning Watch Out for `GEMINI_API_KEY` Precedence
`gemini-api` resolves credentials in strict priority order:
1. CLI flags (`--api-key`, `--server-url`)
2. Environment variables (`GEMINI_API_KEY`, `GEMINI_SERVER_URL`)
3. OS keychain
4. `~/.config/gemini-api/config.yaml`

If you previously exported a direct Google `GEMINI_API_KEY` in your shell profile (`~/.zshrc` / `~/.bashrc`), it will **override** `~/.config/gemini-api/config.yaml` and send requests using the wrong key! Always verify with `gemini-api whoami`, or run `unset GEMINI_API_KEY` (or `env -u GEMINI_API_KEY gemini-api ...`).
:::

## 3. Verify Your Connection

Run `whoami` and `--dry-run` first to confirm requests target your GemMux server with your GemMux token:

```bash
# Confirm active server URL, masked API key, and which config source won
gemini-api whoami

# Preview the exact outgoing HTTP request offline (redacted key)
gemini-api generate --model gemini-4-neon "ping" --dry-run

# Inspect models enabled on your GemMux token (handled locally by GemMux)
gemini-api models list
gemini-api models get gemini-4-neon
```

## 4. Real-World Workflows Through GemMux

Once configured, every `gemini-api` subcommand routes automatically through your GemMux key pools, proxies, budgets, and 55-day stateful affinity table.

### Text Generation & Multi-Turn Chains

```bash
# Single-turn generation (streams text to stdout; preserves 95% prefix cache)
gemini-api generate --model gemini-4-neon "Explain Raft leader election concisely."

# Multi-turn chain pinned to the same Google project automatically
TURN1=$(gemini-api generate --model gemini-4-neon "Propose 2 time-series indexing strategies." --jq '.id')
gemini-api generate --model gemini-4-neon "Compare them for write-heavy telemetry." \
  --previous-interaction-id "$TURN1"
```

### Calibrated Decisions (`/v1beta/decisions`)

```bash
# Uses gemini-decision-2 (up to 110 MiB payload limit; auto-routed to regional Vertex or AI Studio)
gemini-api decide --model gemini-decision-2 -i ./architecture-proposal.pdf \
  "Does this design satisfy zero-downtime schema migration?"
```

### Image, TTS, Music & Video Generation

```bash
# Generate an image with Nano Banana 3
gemini-api image "Minimalist isometric API gateway icon on clean background" \
  --aspect-ratio 16:9 --image-size 2K --out ./gateway.png

# Generate verbatim speech WAV with Gemini 3.8 Flash TTS
gemini-api tts "All systems are operational. <short pause> Deployment verified." \
  -v Kore --style "calm, authoritative" --out ./status.wav

# Generate 48 kHz stereo music with Lyria 4
gemini-api music "Warm ambient synth pad for a coding focus session" \
  --model lyria-4 --out ./focus.mp3

# Generate video with Gemini Omni 1.2 Flash (async polling pinned via GemMux affinity)
VID_ID=$(gemini-api video "Aerial misty mountain road at dawn" \
  -m gemini-omni-1.2-flash --aspect-ratio 16:9 --resolution 1080p --async)
gemini-api video --resume "$VID_ID" --out ./mountain.mp4
```

### Large File Uploads, Analysis & Transcription

Files uploaded via `gemini-api files upload` are staged once by GemMux (up to `2 GiB`, `50 MiB` PDFs, deduplicated by SHA-256) and lazily pushed to whichever AI Studio key or Vertex GCS bucket handles your next command:

```bash
FILE_URI=$(gemini-api files upload ./meeting-recording.mp4 --wait)

# Analyze the video
gemini-api analyze -m gemini-4-neon -i "$FILE_URI" \
  "List every engineering action item with owner and timestamp."

# Transcribe to SRT subtitles
gemini-api transcribe -m gemini-transcribe-1 -i "$FILE_URI" \
  --format srt --out ./meeting.srt
```

### Background Deep Research Agents

GemMux pins background runs to their originating Google project across server restarts and holds the background budget reservation until the run finishes or is cancelled:

```bash
# Start a background Deep Research run
RUN_ID=$(gemini-api agent run \
  "Compare QUIC vs HTTP/2 multiplexing under packet loss with primary RFC sources." \
  --agent deep-research-preview-04-2026 --background --jq '.id')

# Poll status (safe even if GemMux restarts mid-run)
gemini-api agent status "$RUN_ID" --jq '.status'

# Extract the completed report text
gemini-api agent status "$RUN_ID" \
  --jq '[.steps[]? | select(.type=="model_output") | .content[]? | select(.type=="text") | .text] | join("")'

# Or cancel an unwanted run (releases GemMux's background deposit immediately)
gemini-api agent cancel "$RUN_ID"
```

## Troubleshooting `gemini-api` with GemMux

- **`404 model not enabled`**: Add the model (e.g. `gemini-nano-banana-3`, `lyria-4`, `deep-research-preview-04-2026`) under `models:` in `config.yaml`, or enable `allow_unlisted_models: true` on an AI Studio channel for Day-0 testing.
- **`401 Unauthorized` despite correct `config.yaml`**: Run `gemini-api whoami` to check if an old `GEMINI_API_KEY` environment variable or OS keychain entry is overriding `config.yaml`.
- **Inspect raw HTTP traffic**: Add `--debug` to any `gemini-api` command to inspect the exact URL and headers sent to GemMux.
