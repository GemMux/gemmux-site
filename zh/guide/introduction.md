---
title: "项目简介"
description: "GemMux 的诞生背景、与通用多厂商中转网关的核心差异，以及为何 100% 专注 Google AI Studio 与 Vertex AI。"
---

# 项目简介

**GemMux** 是专为 **Google AI Studio** 与 **Google Cloud Vertex AI** 打造的轻量级、零 CGO、多协议、防天价账单 API 网关。

## 设计理念

通用多厂商 API 聚合网关往往会重新反序列化/序列化 JSON 破坏缓存、丢弃 Google 专属的状态化交互字段、在后台 Deep Research 轮询时返回 404、遗漏 Vertex AI 强制要求的 GCS `mimeType`，或在高并发场景下瞬间击穿 GCP 信用卡预算。GemMux 采取截然不同的策略：**100% 聚焦 Google 官方 Gemini 生态**。

### 六大核心支柱

1. **零解析 Fast-Path**：未触发 JSONPath 参数覆写、虚拟文件 `files/gmux_*` 替换或请求改写型 WASM 插件的原生 Google 流量，直接绕过 JSON 解析器按原字节透传，完整保全 Gemini 4 的 95% 隐式前缀缓存。
2. **干净根域名 + 多协议兼容**：`google-genai` SDK 与 `gemini-api --server-url` 直接指向网关根域名（无需拼接多余路径前缀），同时在同一批上游 Key 池上无缝兼容 OpenAI（`/v1/chat/completions`、`/v1/responses`、`/v1/embeddings`、`/v1/images/*`、`/v1/audio/*`）与 Anthropic（`/v1/messages`）客户端。
3. **55 天全有状态粘性与体系隔离**：分片内存 LRU + SQLite WAL 持久化（`background: true` 后台任务同步落盘）锁定 `interactions/{id}`、`cachedContents`、`batches`、`voices`、`agents`、`environments` 与 `fileSearchStores` 的归属 Project；请求携带 `thoughtSignature` 时严禁跨 `AI Studio <-> Vertex AI` 体系故障切换。
4. **防天价账单固定押金硬熔断**：放弃高开销本地分词与误伤 Base64 的 `Content-Length / 4` 估算，采用无锁分档固定并发押金（`inflight_deposit`）、独立并发闸门（`max_concurrency` / `max_bg_concurrency`）、Google 官方多档实消结算（`Flex 0.5x` / `Standard 1.0x` / `Priority 1.8x`）以及跨重启持久化的后台任务押金冻结。
5. **一等公民级多模态与双代际 Live**：`/v1/audio/*` 强制锁定 `verbatim` 语音转写与 TTS；`/upload/v1beta/files` 配备 4 KB 魔数校验、SHA-256 去重、`singleflight` 懒加载流式上推与 48 小时主动 GCS 回收；同时支持 `WSS /v1beta/interactions/live` 与 `BidiGenerateContent` 双代际实时语音 15 秒实消熔断。
6. **零 CGO 可扩展架构**：基于纯 Go `modernc.org/sqlite` 与 `wazero` WASM 插件引擎打包为单一 `CGO_ENABLED=0` 二进制，内置 React 19 管理控制台。

## 上游与开源合规边界

- **仅支持官方凭证**：严格面向 Google AI Studio 官方 API Key 与 Google Cloud Vertex AI Service Account / ADC / Express 凭证设计。
- **Vertex AI 域名纪律**：Vertex AI 通道始终直连 Google 官方区域域名（禁止自定义 `base_url`），全链路（推理、OAuth2 换票、GCS 存取、WebSocket）统一支持配置 `SOCKS5` / `HTTP(S)` `proxy_url`。
- **开源协议划分**：主网关 `GemMux/GemMux` 采用 **Apache-2.0** 协议；协议转换库 [`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) 及计划于 `v1.0` 独立拆出的生态仓库（`GemMux/gemmux-sdk`、`GemMux/gemmux-plugins`）采用 **MIT** 协议。
