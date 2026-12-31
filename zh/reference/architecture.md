---
title: "系统架构总览"
description: "模块边界、控制面与数据面分离、零 CGO 运行时设计以及 GemMux 组织仓库拓扑。"
---

# 系统架构总览

GemMux 采用模块化、零 CGO 的 Go 架构，将无状态高速转发数据面、持久化治理控制面（SQLite WAL 或 PostgreSQL + Redis）与独立 MIT 协议工具链彻底解耦。

## 组织仓库与模块生态

| 仓库 | 协议 | 职责范围 |
| :--- | :--- | :--- |
| [`GemMux/GemMux`](https://github.com/GemMux/GemMux) | `Apache-2.0` | 主零 CGO 网关、SQLite WAL / PostgreSQL 账本与粘性路由、Redis Lua 押金闸门、OpenTelemetry/Prometheus 可观测性、Files/Audio/Live 引擎、`wazero` WASM 沙箱、嵌入式 React 控制台与隔离式 `desktop/` Wails 桌面壳 |
| [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) | `MIT` | 自 `CLIProxyAPI` 精简裁剪的纯 Google 协议转换分支（`OpenAI Chat/Responses <-> Gemini/Interactions`、`Anthropic Messages <-> Gemini`）+ `SetExternalPreviousResponseResolver` 钩子 |
| [`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk) | `MIT` | 零外部依赖的 Google 原生线缆编解码库（`vertexnorm`、`resumable`、`audio`、`live`）（`v1.0.1`） |
| [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) | `MIT` | 官方与社区 `.wasm` 插件注册表，提供确定性 SHA-256 校验的 `index.json`（`v1.0.0`） |
| [`GemMux/gemmux-site`](https://github.com/GemMux/gemmux-site) | `Apache-2.0` | 独立双语 VitePress 文档站，部署为 0 Worker 函数的 Cloudflare Workers Static Assets |
| [`GemMux/.github`](https://github.com/GemMux/.github) | `Apache-2.0` | 组织主页与全组织继承的社区健康文档（`SHA-256` Git 仓库） |

## 内部包依赖拓扑

```mermaid
flowchart TB
    CLI["cmd/gemmux<br/>无头零 CGO 入口"] --> SRV["pkg/server<br/>可嵌入服务端"]
    WLS["desktop/<br/>隔离式 Wails v2"] --> SRV
    SRV --> ADM["internal/admin<br/>/api/admin/v1 + WebUI"]
    SRV --> GW["internal/gateway<br/>HTTP Mux + Fast-Path"]
    SRV --> TEL["internal/telemetry<br/>OTLP + Prometheus"]

    subgraph DP["数据面与媒体引擎"]
        direction TB
        AUD["internal/audio<br/>Verbatim 锁定"]
        FIL["internal/files<br/>暂存转发 + GCS"]
        LIV["internal/live<br/>双代际 WSS<br/>+ WebRTC"]
        AUD ~~~ FIL ~~~ LIV
    end

    subgraph PR["插件与调度路由"]
        direction TB
        OVR["internal/override<br/>字节剪接<br/>+ JSONPath"]
        TR["internal/translator<br/>cpa-translator"]
        WH["internal/wasmhost<br/>wazero + 注册表"]
        SCH["internal/scheduler<br/>被动 429<br/>+ 体系隔离"]
        OVR ~~~ TR ~~~ WH ~~~ SCH
    end

    subgraph SG["状态与治理平面"]
        direction TB
        AFF["internal/affinity<br/>分片 LRU<br/>+ SQLite/PG"]
        LED["internal/ledger<br/>押金 + SQLite/PG<br/>+ Redis Lua"]
        AFF ~~~ LED
    end

    GW --> DP
    GW --> PR
    GW --> SG
    SCH --> UP["internal/upstream<br/>AI Studio + Vertex + 代理"]
```

## 不可妥协的架构铁律

1. **服务端严格零 CGO**：`CGO_ENABLED=0 go build ./cmd/gemmux` 必须始终通过。根 `go.mod` 严禁引入任何 CGO 依赖（数据库、Redis、WASM 全采用纯 Go 的 `modernc.org/sqlite`、`pgx/v5`、`go-redis/v9`、`wazero`）；Wails 桌面绑定严格隔离在 `desktop/go.mod` 中。
2. **`gemmux-sdk` 零依赖边界**：`github.com/gemmux/gemmux-sdk` 仅依赖 Go 标准库，永不反向导入 `internal/*` 或任何第三方库。
3. **配置 AST 保护与防自触发重载（`internal/config`）**：`${ENV_VAR}` 与 `file://` 密钥仅在内存副本展开；`Update()` 通过 `gopkg.in/yaml.v3` `yaml.Node` AST 原地合并，保留注释与密钥占位符，并通过 SHA-256 内容哈希去抖彻底屏蔽 `fsnotify` 自写循环。
4. **上游边界纪律**：Google Cloud Gemini 平台（原 Vertex AI，YAML 键保留 `vertex:`）渠道仅允许访问官方 `googleapis.com` / `.rep.googleapis.com` 区域主机（绝不支持自定义 `base_url`），推理、OAuth2 换票、GCS 与 WebSocket 统一经由渠道 `proxy_url` 转发；AI Studio（Gemini Developer API）渠道同时支持自定义 `base_url` 与 `proxy_url`。
