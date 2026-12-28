---
layout: home
title: "GemMux"
titleTemplate: ":title — 面向 Google AI Studio 与 Vertex AI 的零 CGO 多协议网关"
description: "专为 Google AI Studio 与 Google Cloud Vertex AI 打造的轻量级、零 CGO、多协议、防天价账单 API 网关。"

hero:
  name: "GemMux"
  text: "面向 Google AI Studio 与 Vertex AI 的多协议防天价账单网关"
  tagline: "基于纯 Go、SQLite WAL 与 wazero WASM 构建。以零解析 Fast-Path 保全 Gemini 4 的 95% 隐式前缀缓存，兼容 OpenAI 与 Anthropic 客户端，并通过无锁并发押金彻底守住你的 GCP 预算底线。"
  image:
    light: /logo-light.svg
    dark: /logo-dark.svg
    alt: GemMux
  actions:
    - theme: brand
      text: 快速开始
      link: /zh/guide/quick-start
    - theme: alt
      text: 使用手册
      link: /zh/guide/introduction
    - theme: alt
      text: 架构手册
      link: /zh/reference/architecture

features:
  - title: 零解析 Fast-Path 与 95% 隐式前缀缓存
    details: 在干净根域名直接提供 Google AI Studio 与 Vertex AI 原生路由，完美适配 google-genai SDK 与 gemini-api CLI。未触发覆写、虚拟文件或请求改写型 WASM 插件的流量零解析字节级透传，完整保全 Gemini 4 隐式缓存命中率。
    link: /zh/protocols/native-fastpath
    linkText: 了解原生 Fast-Path
  - title: OpenAI 智能双模与 Anthropic 桥接
    details: /v1/chat/completions、/v1/embeddings 与 /v1/images/* 默认直通 Google 官方 /v1beta/openai/* 通道；遇到虚拟文件、参数覆写、/v1/responses 或 /v1/messages 时自动切换至本地 GemMux/cpa-translator。
    link: /zh/protocols/openai
    linkText: 配置多协议桥接
  - title: 55 天全有状态粘性与签名体系隔离
    details: 分片内存 LRU + SQLite WAL 持久路由（background 后台任务同步落盘）完整覆盖 interactions、batches、cachedContents、agents、voices 与 fileSearchStores，携带 thoughtSignature 时严禁跨 AI Studio 与 Vertex AI 故障切换。
    link: /zh/protocols/affinity
    linkText: 查看粘性路由机制
  - title: 固定并发押金硬熔断与被动 429 池
    details: 无需本地分词器、无 Base64 Content-Length 误杀，以无锁分档固定并发押金、Flex/Standard/Priority 多档计费与跨重启后台冻结彻底封堵并发偷跑；配合被动 429 识别自动区分 RPM 退避与太平洋午夜 RPD 恢复。
    link: /zh/governance/billing-and-quotas
    linkText: 配置预算与风控
  - title: 锁定 Verbatim 语音、Files 暂存转发与双代际 Live
    details: /v1/audio/* 强制锁定 verbatim 转写与 TTS；/upload/v1beta/files 配备 4 KB 魔数校验、SHA-256 去重、singleflight 懒上推与 48 小时 GCS 回收；支持 Live Interactions 与 BidiGenerateContent 双代际 WebSocket 15 秒实消熔断。
    link: /zh/media/files
    linkText: 配置多模态与实时通道
  - title: 零 CGO wazero WASM 插件与 CLI 一键配置
    details: 支持编译期 Go 原生插件与热加载 ./plugins/*.wasm 沙箱（16 MiB 内存上限、500 ms 超时、白名单出网、二进制流自动旁路），内置 React 控制台、隔离式 Wails 桌面端以及 Claude Code / Codex / gemini-api 一键注入器。
    link: /zh/governance/plugins
    linkText: 探索插件与沙箱
---

## 请求数据面总览

```mermaid
flowchart LR
    subgraph Ingest["下游客户端"]
        N["原生 GenAI 与 gemini-api"]
        O["OpenAI 与 Anthropic SDK"]
        M["Audio / Files / Live 客户端"]
    end

    subgraph Core["GemMux 零 CGO 网关核心"]
        G["鉴权 + 模型白名单 + 固定押金闸门"]
        FP["零解析 Fast-Path"]
        TR["智能双模 + cpa-translator"]
        MD["Verbatim 语音 + Files 桥接 + 双代际 Live"]
        SC["55 天粘性路由 + 被动 429 调度器"]
        DB[("SQLite WAL 账本与粘性表")]
    end

    subgraph Upstream["Google 官方后端"]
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

## Docker 快速部署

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

容器启动后在浏览器访问 `http://127.0.0.1:8080/`，输入 `config.yaml` 中配置的 `server.admin_secret` 即可进入内嵌控制台。零 CGO 二进制、Homebrew、`npx`、`uvx`、`winget` 与源码编译指南请参阅 [快速开始](/zh/guide/quick-start)。
