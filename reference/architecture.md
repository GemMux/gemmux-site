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
    CLI["cmd/gemmux<br/>Headless Zero-CGO"] --> SRV["pkg/server<br/>Embeddable Runtime"]
    WLS["desktop/<br/>Isolated Wails v2"] --> SRV
    SRV --> ADM["internal/admin<br/>/api/admin/v1 + WebUI"]
    SRV --> GW["internal/gateway<br/>HTTP Mux + Fast-Path"]
    SRV --> TEL["internal/telemetry<br/>OTLP + Prometheus"]

    subgraph DP["Data Plane & Media"]
        direction TB
        AUD["internal/audio<br/>Verbatim Lock"]
        FIL["internal/files<br/>Store-and-Forward<br/>+ GCS"]
        LIV["internal/live<br/>Dual-Gen WSS<br/>+ WebRTC"]
        AUD ~~~ FIL ~~~ LIV
    end

    subgraph PR["Plugins & Routing"]
        direction TB
        OVR["internal/override<br/>Byte-Splice<br/>+ JSONPath"]
        TR["internal/translator<br/>cpa-translator"]
        WH["internal/wasmhost<br/>wazero + Registry"]
        SCH["internal/scheduler<br/>Passive 429<br/>+ Family Pin"]
        OVR ~~~ TR ~~~ WH ~~~ SCH
    end

    subgraph SG["State & Governance"]
        direction TB
        AFF["internal/affinity<br/>Sharded LRU<br/>+ SQLite/PG"]
        LED["internal/ledger<br/>Deposits + SQLite/PG<br/>+ Redis Lua"]
        AFF ~~~ LED
    end

    GW --> DP
    GW --> PR
    GW --> SG
    SCH --> UP["internal/upstream<br/>AI Studio + Vertex + Proxy"]
```

## Non-Negotiable Architectural Invariants

1. **Zero-CGO Server Binary**: `CGO_ENABLED=0 go build ./cmd/gemmux` must always succeed. Root `go.mod` never pulls CGO dependencies (pure-Go `modernc.org/sqlite`, `pgx/v5`, `go-redis/v9`, `wazero`). Wails desktop bindings remain isolated in `desktop/go.mod`.
2. **Zero-Dependency `gemmux-sdk` Boundary**: Stateless wire codecs in `github.com/gemmux/gemmux-sdk` depend strictly on Go stdlib (`0` third-party deps).
3. **Config AST & Reload Safety (`internal/config`)**: `${ENV_VAR}` and `file://` references resolve into runtime copies only; `Update()` merges mutations through `gopkg.in/yaml.v3` `yaml.Node` trees to preserve comments and secret placeholders, while SHA-256 file-hash debouncing suppresses `fsnotify` self-write loops.
4. **Upstream Boundary Discipline**: Google Cloud Gemini platform (formerly Vertex AI; YAML key `vertex:`) channels target official `googleapis.com` / `.rep.googleapis.com` hosts only (never custom `base_url`) and route inference, OAuth2 token exchange, GCS uploads, and WebSockets through the channel's `proxy_url`. AI Studio (Gemini Developer API) channels support both custom `base_url` and `proxy_url`.
