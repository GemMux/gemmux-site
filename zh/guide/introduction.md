---
title: "项目简介"
description: "了解 GemMux 能解决哪些 Google AI Studio（Gemini Developer API）与 Google Cloud Gemini 平台（原 Vertex AI）使用痛点，以及如何选择合适的部署方案。"
---

# 项目简介

**GemMux** 是一款专为 **Google AI Studio（Gemini Developer API）** 与 **Google Cloud Gemini 平台（原 Vertex AI / Gemini Enterprise Agent Platform）** 打造的自托管 API 网关。它以单一轻量级可执行文件（或 Docker 容器）运行并自带浏览器控制台，让你的 CLI 工具、SDK 与团队服务通过同一个统一入口安全高效地使用 Gemini 全系列模型。

## 为什么选择 GemMux？

通用多厂商聚合代理往往把 Gemini 当作“附带兼容项”，容易破坏前缀缓存、导致 Deep Research 后台任务轮询 404，或在高并发脚本下瞬间击穿云账单。GemMux 100% 聚焦 Google 官方 API，确保所有特性原生可用：

- **免费额度与 Google Cloud 自动接力**：优先消耗 AI Studio 免费 Key（`priority: 0`），触发 `429` 限流时自动无缝切换至付费 Key 或 Google Cloud Gemini 平台（原 Vertex AI）。
- **彻底告别天价云账单**：为每个上游渠道与用户令牌设置硬性日/月美元上限与并发数限制；Deep Research 后台任务与 Live 实时音视频全程实时记账，重启也不会丢失。
- **一个入口接入所有主流客户端**：同时支持 Google 官方 `gemini-api` CLI、官方 GenAI SDK、**Claude Code**、**Codex CLI**、OpenAI SDK 以及 Whisper/TTS 语音客户端。
- **完整保留 Gemini 4 的 95% 前缀缓存**：未配置参数改写的原生 Google 请求将原封不动地直通透传，避免重新序列化破坏缓存命中率。
- **受限网络环境开箱即用**：在网关侧按渠道集中配置 SOCKS5 / HTTP(S) 代理（AI Studio 亦支持自定义反代域名），无需在每台开发机上重复配置网络代理。

## 支持的客户端与入口一览

| 客户端生态 | 接入地址（Base URL） | 核心能力 |
| :--- | :--- | :--- |
| **Google `gemini-api` CLI 与 GenAI SDK** | `http://127.0.0.1:8080` | `generateContent`、`Interactions`（含 Deep Research 与托管 Agent）、`Decisions`、`Files`、`Models`、`Live` 实时通道 |
| **Claude Code 与 Anthropic SDK** | `http://127.0.0.1:8080` | `/v1/messages`（流式输出、工具调用与思维链映射到 Gemini 模型） |
| **OpenAI SDK 与 Codex CLI** | `http://127.0.0.1:8080/v1` | `/v1/chat/completions`、`/v1/responses`、`/v1/embeddings`、`/v1/images/*` |
| **OpenAI 语音客户端** | `http://127.0.0.1:8080/v1` | `/v1/audio/transcriptions`、`/v1/audio/translations`、`/v1/audio/speech` |

## 合规边界

GemMux 仅面向 **Google AI Studio（Gemini Developer API）官方 API Key** 与 **Google Cloud Gemini 平台（原 Vertex AI）官方 Service Account / ADC / Express Mode 密钥** 设计，不包含任何非官方订阅抓取或违反服务条款的逆向中转机制。

## 下一步

- 2 分钟启动服务：[快速开始](/zh/guide/quick-start)
- 实战配置 Google 官方命令行工具：[Google `gemini-api` CLI 接入指南](/zh/clients/gemini-api-cli)
- 想深入了解底层协议、Go/WASM 插件开发或数据库结构？请移步 [架构手册](/zh/reference/architecture)。
