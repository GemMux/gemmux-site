---
title: "System Architecture"
description: "Package boundaries, data plane vs control plane separation, zero-CGO runtime design, and repository ecosystem topology."
---

# System Architecture

GemMux is engineered as a modular, zero-CGO Go gateway with a clean split between the stateless data plane, the SQLite WAL governance plane, and reusable ecosystem repositories.

## Repository & Module Ecosystem

| Repository | License | Responsibility |
| :--- | :--- | :--- |
| [`GemMux/GemMux`](https://github.com/GemMux/GemMux) | `Apache-2.0` | Main zero-CGO gateway, SQLite WAL ledger/affinity, Files/Audio/Live engines, `wazero` WASM host, embedded React WebUI, and isolated `desktop/` Wails wrapper |
| [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) | `MIT` | Pruned Google-only translator fork of `CLIProxyAPI` (`OpenAI Chat/Responses <-> Gemini/Interactions`, `Anthropic Messages <-> Gemini`) + `SetExternalPreviousResponseResolver` hook |
| [`GemMux/gemmux-site`](https://github.com/GemMux/gemmux-site) | `Apache-2.0` | Standalone bilingual VitePress docs hosted on Cloudflare Workers Static Assets (0 Worker functions) |
| [`GemMux/.github`](https://github.com/GemMux/.github) | `Apache-2.0` | Organization profile and inherited community health files (`SHA-256` Git repo) |
| [`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk) | `MIT` | Standalone zero-dependency Google native wire codecs (`vertexnorm`, `resumable`, `audio`, `live`) (`v1.0.0`) |
| [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) | `MIT` | Official & community `.wasm` plugin registry with SHA-256 verified `index.json` (`v1.0.0`) |

## Internal Package Topology

```mermaid
flowchart TB
    CLI["cmd/gemmux (Headless Zero-CGO)"] --> SRV["pkg/server (Embeddable Runtime)"]
    WLS["desktop/ (Isolated Wails v2 Module)"] --> SRV
    SRV --> GW["internal/gateway (HTTP Mux + Fast-Path + Dual-Mode)"]
    SRV --> ADM["internal/admin (/api/admin/v1 + Embedded WebUI)"]
    GW --> OVR["internal/override"]
    GW --> TR["internal/translator (cpa-translator)"]
    GW --> AUD["internal/audio"]
    GW --> FIL["internal/files"]
    GW --> LIV["internal/live"]
    GW --> WH["internal/wasmhost (wazero)"]
    GW --> SCH["internal/scheduler (Passive 429 + Family Pin)"]
    GW --> AFF["internal/affinity (Sharded LRU + SQLite WAL)"]
    GW --> LED["internal/ledger (Deposits + Multi-Tier Billing)"]
    SCH --> UP["internal/upstream (AI Studio + Vertex + SOCKS5/HTTP Proxy)"]
```

## Control Plane vs Data Plane Separation

- **Declarative Configuration (`internal/config`)**: Stored in `config.yaml`, hot-reloaded atomically via `fsnotify` without dropping active connections.
- **Transactional State (`internal/ledger`, `internal/affinity`, `internal/files`)**: Stored in pure-Go `modernc.org/sqlite` (`WAL` mode, busy timeout, indexed foreign scopes) so metrics, active background deposits, 55-day stateful affinity, and GCS garbage collection survive restarts cleanly.
- **Zero-CGO Guarantee**: Root `go.mod` never links `libc` or native C libraries; Wails desktop bindings live strictly inside `desktop/go.mod`.
