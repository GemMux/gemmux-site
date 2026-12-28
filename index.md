---
layout: home
title: "GemMux"
titleTemplate: ":title — Zero-CGO Multi-Protocol Gateway for Google AI Studio & Vertex AI"
description: "Lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for Google AI Studio and Google Cloud Vertex AI."

hero:
  name: "GemMux"
  text: "Multi-Protocol, Bill-Shock-Proof Gateway for Google AI Studio & Vertex AI"
  tagline: "Built in pure Go with SQLite WAL and wazero WASM. Preserves Gemini 4's 95% implicit prefix cache via Zero-Parse Fast-Path, bridges OpenAI and Anthropic clients, and protects your GCP budget with lock-free concurrency deposits."
  image:
    light: /logo-light.svg
    dark: /logo-dark.svg
    alt: GemMux
  actions:
    - theme: brand
      text: Quick Start
      link: /guide/quick-start
    - theme: alt
      text: User Guide
      link: /guide/introduction
    - theme: alt
      text: Architecture
      link: /reference/architecture

features:
  - title: Zero-Parse Fast-Path & 95% Prefix Cache
    details: Exposes clean root-domain Google AI Studio and Vertex AI routes for google-genai SDKs and gemini-api CLI. Traffic without overrides, virtual files, or mutating WASM hooks streams bit-for-bit past the JSON parser to keep Gemini 4's implicit cache hot.
    link: /protocols/native-fastpath
    linkText: Explore Native Fast-Path
  - title: Smart Dual-Mode OpenAI & Anthropic
    details: Passes /v1/chat/completions, /v1/embeddings, and /v1/images/* straight through Google's official /v1beta/openai/* layer by default, automatically engaging GemMux/cpa-translator when virtual files, overrides, /v1/responses, or /v1/messages are used.
    link: /protocols/openai
    linkText: Configure Protocol Bridges
  - title: 55-Day Stateful Affinity & Signature Isolation
    details: Sharded Memory-LRU backed by SQLite WAL (synchronous commit for background Deep Research tasks) pins interactions, batches, cachedContents, agents, voices, and fileSearchStores to their originating project, forbidding cross-family AI Studio/Vertex failover on thoughtSignature.
    link: /protocols/affinity
    linkText: Understand Stateful Routing
  - title: Fixed-Tier Deposit Hard Circuit Breaker
    details: Prevents high-concurrency Vertex overspend without local tokenizers or Base64 Content-Length false trips. Combines lock-free per-concurrency fixed deposits, multi-tier Flex/Standard/Priority billing, restart-durable background holds, and passive 429 RPM/Pacific-Midnight RPD recovery.
    link: /governance/billing-and-quotas
    linkText: Set Up Budgets & Quotas
  - title: Verbatim Audio, Store-and-Forward Files & Dual-Gen Live
    details: Locks /v1/audio/* strictly to verbatim transcription and TTS; shields /upload/v1beta/files with 4 KB magic-byte checks, SHA-256 dedup, singleflight lazy push, and 48 h GCS GC; proxies both Live Interactions WSS and BidiGenerateContent with 15 s spend-pulse cutoffs.
    link: /media/files
    linkText: Configure Media & Live
  - title: Zero-CGO wazero WASM Plugins & CLI Setup
    details: Extends requests via compile-time Go hooks or hot-loaded ./plugins/*.wasm modules (16 MiB cap, 500 ms timeout, allowlisted HTTP, binary streams bypassed), plus an embedded React console, isolated Wails desktop wrapper, and 1-click Claude Code / Codex / gemini-api setup.
    link: /governance/plugins
    linkText: Build & Load Plugins
---

## Request Pipeline Overview

```mermaid
flowchart LR
    subgraph Ingest["Downstream Clients"]
        N["Native GenAI & gemini-api"]
        O["OpenAI & Anthropic SDKs"]
        M["Audio, Files & Live Clients"]
    end

    subgraph Core["GemMux Zero-CGO Gateway"]
        G["Auth + Model Allowlist + Fixed Deposit Gate"]
        FP["Zero-Parse Fast-Path"]
        TR["Smart Dual-Mode + cpa-translator"]
        MD["Audio + Files + Dual-Gen Live"]
        SC["55-Day Affinity + Passive 429 Scheduler"]
        DB[("SQLite WAL Ledger & Affinity")]
    end

    subgraph Upstream["Official Google Backends"]
        AS["Google AI Studio"]
        VX["Google Cloud Vertex AI"]
    end

    N --> G
    O --> G
    M --> G
    G --> FP
    G --> TR
    G --> MD
    FP --> SC
    TR --> SC
    MD --> SC
    SC --> AS
    SC --> VX
    DB <--> G
    DB <--> SC
```

## Quick Deployment with Docker

```bash
docker run -d \
  --name gemmux \
  --restart unless-stopped \
  -p 8080:8080 \
  -v "$(pwd)/config.yaml:/app/config.yaml:ro" \
  -v "$(pwd)/data:/app/data" \
  -v "$(pwd)/plugins:/app/plugins" \
  ghcr.io/gemmux/gemmux:latest
```

After starting the container, open `http://127.0.0.1:8080/` in your browser and unlock the embedded console using `server.admin_secret` from your `config.yaml`. For prebuilt zero-CGO binaries, Homebrew, `npx`, `uvx`, `winget`, and source builds, see [Quick Start](/guide/quick-start).
