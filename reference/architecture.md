---
title: "System Architecture"
description: "Package boundaries, data plane vs control plane separation, zero-CGO runtime design, and repository ecosystem topology."
---

# System Architecture

GemMux is engineered as a modular, zero-CGO Go gateway with a clean split between the stateless data plane, the durable governance plane (SQLite WAL or PostgreSQL + Redis), and reusable ecosystem repositories.

## Repository & Module Ecosystem

| Repository | License | Responsibility |
| :--- | :--- | :--- |
| [`GemMux/GemMux`](https://github.com/GemMux/GemMux) | `Apache-2.0` | Main zero-CGO gateway, SQLite WAL / PostgreSQL ledger & affinity, Redis Lua deposit gate, OpenTelemetry/Prometheus telemetry, Files/Audio/Live engines, `wazero` WASM host, embedded React WebUI, and isolated `desktop/` Wails wrapper |
| [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) | `MIT` | Pruned Google-only translator fork of `CLIProxyAPI` (`OpenAI Chat/Responses <-> Gemini/Interactions`, `Anthropic Messages <-> Gemini`) + `SetExternalPreviousResponseResolver` hook |
| [`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk) | `MIT` | Standalone zero-dependency Google native wire codecs (`vertexnorm`, `resumable`, `audio`, `live`) (`v1.0.1`) |
| [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) | `MIT` | Official & community `.wasm` plugin registry with SHA-256 verified `index.json` (`v1.0.0`) |
| [`GemMux/gemmux-site`](https://github.com/GemMux/gemmux-site) | `Apache-2.0` | Standalone bilingual VitePress docs hosted on Cloudflare Workers Static Assets (0 Worker functions) |
| [`GemMux/.github`](https://github.com/GemMux/.github) | `Apache-2.0` | Organization profile and inherited community health files (`SHA-256` Git repo) |

## Internal Package Topology

```mermaid
flowchart TB
    CLI["cmd/gemmux (Headless Zero-CGO)"] --> SRV["pkg/server (Embeddable Runtime)"]
    WLS["desktop/ (Isolated Wails v2 Module)"] --> SRV
    SRV --> GW["internal/gateway (HTTP Mux + Fast-Path + Dual-Mode)"]
    SRV --> ADM["internal/admin (/api/admin/v1 + Embedded WebUI)"]
    SRV --> TEL["internal/telemetry (OTLP + Prometheus /metrics)"]
    GW --> OVR["internal/override (Byte-Splice + JSONPath)"]
    GW --> TR["internal/translator (cpa-translator)"]
    GW --> AUD["internal/audio (Verbatim Lock)"]
    GW --> FIL["internal/files (Store-and-Forward + GCS)"]
    GW --> LIV["internal/live (Dual-Gen WSS + WebRTC Watchdog)"]
    GW --> WH["internal/wasmhost (wazero Sandbox + Registry)"]
    GW --> SCH["internal/scheduler (Passive 429 + Family Pin)"]
    GW --> AFF["internal/affinity (Sharded LRU + SQLite/PG)"]
    GW --> LED["internal/ledger (Deposits + SQLite/PG + Redis Lua)"]
    SCH --> UP["internal/upstream (AI Studio + Vertex + SOCKS5/HTTP Proxy)"]
```

## Non-Negotiable Architectural Invariants

1. **Zero-CGO Server Binary**: `CGO_ENABLED=0 go build ./cmd/gemmux` must always succeed. Root `go.mod` never pulls CGO dependencies (pure-Go `modernc.org/sqlite`, `pgx/v5`, `go-redis/v9`, `wazero`). Wails desktop bindings remain isolated in `desktop/go.mod`.
2. **Zero-Dependency `gemmux-sdk` Boundary**: Stateless wire codecs in `github.com/gemmux/gemmux-sdk` depend strictly on Go stdlib (`0` third-party deps).
3. **Config AST & Reload Safety (`internal/config`)**: `${ENV_VAR}` and `file://` references resolve into runtime copies only; `Update()` merges mutations through `gopkg.in/yaml.v3` `yaml.Node` trees to preserve comments and secret placeholders, while SHA-256 file-hash debouncing suppresses `fsnotify` self-write loops.
4. **Upstream Boundary Discipline**: Google Cloud Gemini platform (formerly Vertex AI; YAML key `vertex:`) channels target official `googleapis.com` / `.rep.googleapis.com` hosts only (never custom `base_url`) and route inference, OAuth2 token exchange, GCS uploads, and WebSockets through the channel's `proxy_url`. AI Studio (Gemini Developer API) channels support both custom `base_url` and `proxy_url`.
