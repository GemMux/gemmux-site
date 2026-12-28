---
title: "Project Overview"
description: "Why GemMux exists, how it differs from general multi-vendor proxies, and what makes it strictly dedicated to Google AI Studio and Vertex AI."
---

# Project Overview

**GemMux** is a lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for **Google AI Studio** and **Google Cloud Vertex AI**.

## Design Philosophy

Generic multi-provider API relays typically strip or re-serialize Google-specific fields, break stateful Interactions and background Deep Research polling, miss Vertex AI's mandatory GCS `mimeType` rules, or leave GCP credit cards exposed during high-concurrency traffic spikes. GemMux takes the opposite approach: **100% focus on the official Google Gemini ecosystem**.

### Six Core Pillars

1. **Zero-Parse Fast-Path**: Native Google traffic without JSONPath overrides, virtual `files/gmux_*` rewriting, or request-mutating WASM hooks bypasses JSON unmarshal/marshal bit-for-bit, protecting Gemini 4's 95% implicit prefix cache.
2. **Clean Root Domain + Multi-Protocol Compatibility**: Native `google-genai` SDKs and `gemini-api --server-url` point directly at your gateway origin without extra path prefixes, while OpenAI (`/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, `/v1/images/*`, `/v1/audio/*`) and Anthropic (`/v1/messages`) clients work seamlessly over the same key pools.
3. **Full 55-Day Stateful Affinity**: Sharded Memory-LRU backed by SQLite WAL (with synchronous WAL commits for `background: true` jobs) pins `interactions/{id}`, `cachedContents`, `batches`, `voices`, `agents`, `environments`, and `fileSearchStores` to their originating project, and strictly forbids cross-family (`AI Studio <-> Vertex AI`) failover whenever `thoughtSignature` is present.
4. **Bill-Shock-Proof Fixed-Tier Deposits**: Instead of expensive local tokenizers or Base64-breaking `Content-Length / 4` heuristics, GemMux reserves lock-free fixed per-concurrency deposits (`inflight_deposit`), enforces `max_concurrency` and `max_bg_concurrency`, settles real multi-tier Google billing (`Flex 0.5x` / `Standard 1.0x` / `Priority 1.8x`), and keeps background task deposits locked across restarts.
5. **First-Class Multimodal & Dual-Generation Live**: Strictly locked `verbatim` Whisper/TTS audio disguise, Store-and-Forward Files with 4 KB magic-byte checks, SHA-256 deduplication, `singleflight` lazy streaming, and 48 h active GCS GC, plus dual-generation Live WebSockets (`WSS /v1beta/interactions/live` and `BidiGenerateContent`) with 15 s real-spend pulse cutoffs.
6. **Zero-CGO Extensibility**: Shipped as a single `CGO_ENABLED=0` binary using pure-Go `modernc.org/sqlite` and `wazero` WASM hot-load plugins alongside an embedded React 19 management console.

## Upstream & Compliance Boundaries

- **Official Credentials Only**: GemMux exclusively supports official Google AI Studio API keys and official Google Cloud Vertex AI Service Accounts / ADC / Express credentials.
- **Vertex AI Host Discipline**: Vertex AI channels always connect to official `googleapis.com` regional hosts (never custom `base_url`) while supporting unified `SOCKS5` / `HTTP(S)` `proxy_url` tunneling across inference, OAuth2 token exchange, GCS uploads, and WebSockets.
- **Open-Source Licensing**: `GemMux/GemMux` is licensed under **Apache-2.0**, while protocol translator [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) and planned standalone ecosystem repos (`GemMux/gemmux-sdk`, `GemMux/gemmux-plugins`) are licensed under **MIT**.
