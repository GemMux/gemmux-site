---
layout: home
title: "GemMux"
titleTemplate: ":title — 面向 Google AI Studio 与 Gemini 平台（原 Vertex AI）的零 CGO 多协议网关"
description: "专为 Google AI Studio（Gemini Developer API）与 Google Cloud Gemini 平台（原 Vertex AI）打造的轻量级、零 CGO、多协议、防天价账单 API 网关。"

hero:
  name: "GemMux"
  text: "面向 Google AI Studio 与 Gemini 平台的多协议防天价账单网关"
  tagline: "单一零 CGO 可执行文件，同时管理 Google AI Studio（Gemini Developer API）与 Google Cloud Gemini 平台（原 Vertex AI）。一键接入官方 gemini-api CLI、GenAI SDK、Claude Code 与 OpenAI 客户端，支持免费额度优先调度、硬预算熔断与 95% 前缀缓存无损透传。"
  image:
    light: /logo-light.svg
    dark: /logo-dark.svg
    alt: GemMux
  actions:
    - theme: brand
      text: 快速开始
      link: /zh/guide/quick-start
    - theme: alt
      text: 接入 gemini-api CLI
      link: /zh/clients/gemini-api-cli
    - theme: alt
      text: 架构手册
      link: /zh/reference/architecture

features:
  - title: 原生适配 Google gemini-api CLI 与 GenAI SDK
    details: 直接将官方 gemini-api CLI 或 Python / TypeScript / Go GenAI SDK 指向 GemMux 根域名并填写 API Key，无需额外路径前缀，完整保留 Gemini 4 的 95% 隐式前缀缓存。
    link: /zh/clients/gemini-api-cli
    linkText: 接入 gemini-api CLI
  - title: 免费额度优先与 Gemini 平台（原 Vertex AI）自动兜底
    details: 优先消耗 AI Studio 免费 Key，触发 429 限流时自动切换至付费 Key 或 Google Cloud Gemini 平台（原 Vertex AI）；支持独立代理、多区域 GCS 存储桶，以及 AI Studio 渠道专属 Day-0 新模型直通。
    link: /zh/config/upstreams
    linkText: 配置上游渠道
  - title: 防天价账单硬预算熔断与告警
    details: 按上游渠道或用户令牌独立设置日/月预算上限与并发数限制，覆盖 Deep Research 后台任务与 Live 实时音视频，并支持飞书、Telegram、Slack 与通用 Webhook 告警。
    link: /zh/config/budgets
    linkText: 配置预算与告警
  - title: 开箱即用 Claude Code、OpenAI 与 Codex CLI
    details: 将 claude-sonnet-4-5、gpt-4o 等常见模型别名映射至 gemini-4-neon，让 Claude Code、Codex CLI 与各类 OpenAI / Anthropic 工具无缝复用你的 Google 额度。
    link: /zh/clients/claude-code
    linkText: 接入 AI 客户端
  - title: 语音转写/TTS、大文件桥接与 Live 实时语音
    details: 通过 /v1/audio/* 实现纯净逐字转写与语音合成，支持最高 2 GiB 文件一次上传跨渠道复用，并在 Live 实时会话断连时自动止损计费。
    link: /zh/clients/audio-files-live
    linkText: 使用语音与大文件
  - title: 嵌入式 Web 控制台、一键 CLI 注入与插件市场
    details: 在浏览器直观管理 Key、消费账本、在线 Live 会话与社区 WASM 插件，内置 gemini-api、Claude Code、Codex CLI 一键备份与配置注入。
    link: /zh/management/webui-and-plugins
    linkText: 使用控制台与插件
---

## 通过 Docker Hub 快速部署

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

两条命令即可将 Google 官方 `gemini-api` CLI 连接到你的 GemMux 网关：

```bash
gemini-api configure --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev
gemini-api generate --model gemini-4-neon "用三句话总结 Raft 共识算法。"
```

在浏览器打开 `http://127.0.0.1:8080/` 即可管理渠道、模型、预算与插件。GitHub Releases 预编译二进制与源码编译步骤请参阅 [快速开始](/zh/guide/quick-start)。
