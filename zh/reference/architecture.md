---
title: "系统架构总览"
description: "GemMux 的模块边界、数据面与控制面解耦、零 CGO 运行时设计以及多仓库生态拓扑。"
---

# 系统架构总览

GemMux 采用高内聚、零 CGO 的模块化 Go 架构，清晰隔离无状态数据面、SQLite WAL 治理面与可独立复用的周边协议组件。

## 组织仓库与协议生态

| 仓库 | 开源协议 | 核心职责 |
| :--- | :--- | :--- |
| [`GemMux/GemMux`](https://github.com/GemMux/GemMux) | `Apache-2.0` | 主网关核心、SQLite WAL 账本与粘性表、Files/Audio/Live 引擎、`wazero` WASM 宿主、内嵌 React 控制台与独立 `desktop/` Wails 模块 |
| [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) | `MIT` | 自 `CLIProxyAPI` 裁剪的纯 Google 协议转换分支（`OpenAI Chat/Responses <-> Gemini/Interactions`、`Anthropic Messages <-> Gemini`）及外部粘性解析钩子 |
| [`GemMux/gemmux-site`](https://github.com/GemMux/gemmux-site) | `Apache-2.0` | 独立双语 VitePress 配置与架构文档站，纯 Cloudflare Workers Static Assets 托管（0 Worker 函数） |
| [`GemMux/.github`](https://github.com/GemMux/.github) | `Apache-2.0` | 组织主页与全组织自动继承的社区规范文件（`SHA-256` Git 对象格式） |
| [`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk) | `MIT` | 独立零依赖 Google 原生协议 Go 编解码库（`vertexnorm`、`resumable`、`audio`、`live`，`v1.0.0`） |
| [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) | `MIT` | 官方与社区 `.wasm` 插件仓库及带 SHA-256 校验的 `index.json`（`v1.0.0`） |

## 内部包依赖拓扑

```mermaid
flowchart TB
    CLI["cmd/gemmux (零 CGO 服务端入口)"] --> SRV["pkg/server (可嵌入网关引擎)"]
    WLS["desktop/ (独立 Wails v2 模块)"] --> SRV
    SRV --> GW["internal/gateway (路由 + Fast-Path + 双模调度)"]
    SRV --> ADM["internal/admin (/api/admin/v1 + 内嵌 WebUI)"]
    GW --> OVR["internal/override"]
    GW --> TR["internal/translator (cpa-translator)"]
    GW --> AUD["internal/audio"]
    GW --> FIL["internal/files"]
    GW --> LIV["internal/live"]
    GW --> WH["internal/wasmhost (wazero)"]
    GW --> SCH["internal/scheduler (被动 429 + 体系隔离)"]
    GW --> AFF["internal/affinity (分片 LRU + SQLite WAL)"]
    GW --> LED["internal/ledger (固定押金 + 多档实消)"]
    SCH --> UP["internal/upstream (AI Studio + Vertex + 统一代理)"]
```

## 控制面与数据面分离

- **声明式配置（`internal/config`）**：全部静态与路由规则存放在 `config.yaml`，由 `fsnotify` 原子热重载，不打断活跃长连接。
- **交易级运行状态（`internal/ledger`、`internal/affinity`、`internal/files`）**：持久化于纯 Go `modernc.org/sqlite`（`WAL` 模式），保障账本、后台押金、55 天粘性表与 48 小时 GCS 回收队列在重启后无损恢复。
- **零 CGO 红线**：根目录 `go.mod` 严禁引入任何 CGO 依赖，原生桌面桥接代码严格隔离在 `desktop/go.mod` 中。
