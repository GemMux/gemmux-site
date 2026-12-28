---
layout: home
title: "GemMux"
titleTemplate: ":title — Zero-CGO Gateway for Google AI Studio & Gemini platform (Vertex AI)"
description: "Lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI)."

hero:
  name: "GemMux"
  text: "Multi-Protocol, Bill-Shock-Proof Gateway for Google AI Studio & Gemini platform"
  tagline: "One lightweight binary for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI). Connect Google's official gemini-api CLI, GenAI SDKs, Claude Code, and OpenAI tools with automatic Free-to-Paid failover, hard budget caps, and zero prefix-cache loss."
  image:
    light: /logo-light.svg
    dark: /logo-dark.svg
    alt: GemMux
  actions:
    - theme: brand
      text: Quick Start
      link: /guide/quick-start
    - theme: alt
      text: Connect gemini-api CLI
      link: /clients/gemini-api-cli
    - theme: alt
      text: Architecture
      link: /reference/architecture

features:
  - title: First-Class Google gemini-api CLI & GenAI SDKs
    details: Point Google's official gemini-api CLI or Python/TypeScript/Go GenAI SDKs straight at your GemMux root URL with an API key—no custom path prefix required and zero prefix-cache penalty on Gemini 4.
    link: /clients/gemini-api-cli
    linkText: Connect gemini-api CLI
  - title: Free-First Key Pools & Gemini platform (Vertex AI) Fallback
    details: Consume free Google AI Studio keys first and fail over transparently to paid keys or Google Cloud Gemini platform (formerly Vertex AI) on 429 rate limits, with per-channel proxies, multi-region GCS buckets, and optional Day-0 unlisted model access on AI Studio.
    link: /config/upstreams
    linkText: Configure Upstreams
  - title: Hard Budget Caps That Stop Bill Shock
    details: Set daily and monthly USD limits plus concurrency caps per upstream channel or user token. Background Deep Research tasks and Live voice sessions stay strictly within budget with Slack, Feishu, Telegram, and webhook alerts.
    link: /config/budgets
    linkText: Set Budgets & Alerts
  - title: Claude Code, OpenAI & Codex Ready
    details: Use Claude Code, Codex CLI, or any OpenAI/Anthropic SDK against your Gemini models by mapping familiar model aliases like claude-sonnet-4-5 or gpt-4o directly to gemini-4-neon.
    link: /clients/claude-code
    linkText: Configure AI Clients
  - title: Whisper/TTS, Large Files & Live Voice
    details: Transcribe audio cleanly via /v1/audio/transcriptions, upload up to 2 GiB media files once and reuse them across AI Studio and Vertex AI, and run full-duplex Live voice sessions with unexpected-disconnect billing protection.
    link: /clients/audio-files-live
    linkText: Use Audio, Files & Live
  - title: Web Console, 1-Click CLI Setup & Plugins
    details: Manage keys, spend, active Live sessions, and Community WASM plugins from the built-in browser dashboard—plus 1-click backup and injection for gemini-api, Claude Code, and Codex CLI.
    link: /management/webui-and-plugins
    linkText: Explore Console & Plugins
---

## Quick Deployment with Docker Hub

```bash
cp config.example.yaml config.yaml
docker run -d \
  --name gemmux \
  --restart unless-stopped \
  -p 8080:8080 \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -v "$(pwd)/data:/app/data" \
  -v "$(pwd)/plugins:/app/plugins" \
  elleryhe/gemmux:latest
```

Then connect Google's official `gemini-api` CLI to your gateway in two commands:

```bash
gemini-api configure --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev
gemini-api generate --model gemini-4-neon "Summarize Raft consensus in 3 bullet points."
```

Open `http://127.0.0.1:8080/` in your browser to manage keys, models, budgets, and plugins. For prebuilt GitHub Release binaries and source builds, see [Quick Start](/guide/quick-start).
