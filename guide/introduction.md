---
title: "What is GemMux"
description: "Why GemMux exists, what problems it solves for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI) users, and how to choose the right setup."
---

# What is GemMux

**GemMux** is a self-hosted API gateway built specifically for **Google AI Studio (Gemini Developer API)** and **Google Cloud Gemini platform (formerly Vertex AI / Gemini Enterprise Agent Platform)**. It runs as a single lightweight binary (or Docker container) with an embedded web console, giving your CLI tools, SDKs, and team applications one unified endpoint.

## Why Use GemMux?

Generic multi-provider proxies treat Gemini as an afterthought—often breaking prefix caching, losing background Deep Research sessions, or letting high-concurrency scripts burn through cloud budgets. GemMux focuses exclusively on Google's official APIs so everything works natively:

- **Combine Free Keys and Google Cloud**: Exhaust your free AI Studio keys first (`priority: 0`), then automatically fail over to paid AI Studio keys or Google Cloud Gemini platform (formerly Vertex AI) when rate limits (`429`) occur.
- **Stop Unexpected Cloud Bills**: Set hard daily/monthly USD caps and concurrency limits per channel or user token. Deep Research background jobs and Live voice sessions are tracked continuously—even across server restarts.
- **Use Any Client**: Connect Google's official `gemini-api` CLI, official GenAI SDKs, **Claude Code**, **Codex CLI**, OpenAI SDKs, and Whisper/TTS tools to the same gateway.
- **Keep Gemini 4 Prompt Caching Hot**: Native Google requests pass straight through untouched when no rewrites are configured, preserving up to 95% implicit prefix-cache savings.
- **Works Behind Corporate or Regional Proxies**: Configure per-channel SOCKS5 or HTTP(S) proxies (or custom reverse-proxy domains on AI Studio) in one place instead of repeating proxy settings across every developer machine.

## Supported Endpoints at a Glance

| Client Ecosystem | Base URL | What You Can Run |
| :--- | :--- | :--- |
| **Google `gemini-api` CLI & GenAI SDKs** | `http://127.0.0.1:8080` | `generateContent`, `Interactions` (incl. Deep Research & Agents), `Decisions`, `Files`, `Models`, `Live` WebSockets |
| **Claude Code & Anthropic SDKs** | `http://127.0.0.1:8080` | `/v1/messages` (streaming & tool use mapped to Gemini models) |
| **OpenAI SDKs & Codex CLI** | `http://127.0.0.1:8080/v1` | `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, `/v1/images/*` |
| **OpenAI Audio Clients** | `http://127.0.0.1:8080/v1` | `/v1/audio/transcriptions`, `/v1/audio/translations`, `/v1/audio/speech` |

## Compliance Scope

GemMux is built strictly for **official Google AI Studio (Gemini Developer API) keys** and **official Google Cloud Gemini platform (formerly Vertex AI) Service Accounts / ADC / Express Mode keys**. It does not scrape consumer subscriptions or bypass provider terms of service.

## Next Steps

- Deploy in 2 minutes with [Quick Start](/guide/quick-start)
- Connect Google's official CLI with [Google `gemini-api` CLI Setup](/clients/gemini-api-cli)
- Curious about internal architecture, Go/WASM plugin APIs, or storage tables? Browse the [Architecture Manual](/reference/architecture).
