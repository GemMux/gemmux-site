---
title: "零依赖 SDK 与发布流水线"
description: "零依赖 Go 协议库（gemmux-sdk v1.0.1）、可嵌入 pkg/server、cpa-translator 上游同步以及 Docker Hub + GoReleaser 发布流水线。"
---

# 零依赖 SDK 与发布流水线

GemMux 的模块化设计允许外部 Go 项目按需直接嵌入完整网关（`pkg/server`），或零负担单独导入 Google 原生线缆编解码库（`github.com/gemmux/gemmux-sdk`）。

## 零依赖 Google 协议 SDK（[`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk)）

四个无状态 Go 包独立发布于 **MIT 协议** 模块 `github.com/gemmux/gemmux-sdk`（`v1.0.1`），**零任何外部依赖**（纯 Go 标准库，不引入 SQLite、`wazero` 或 Wails）：

| 包名 | 核心职责 |
| :--- | :--- |
| `vertexnorm` | AI Studio ↔ Vertex AI 报文规范化、区域 URL 构造器（支持 `global` / `us` / `eu` 与 `/v1beta/decisions` 专用的 `aiplatform.{us\|eu}.rep.googleapis.com`）、`RegionForModel`、`IsDecisionV1Model` 与 `gs://` `mimeType` 自动补齐 |
| `resumable` | Google Resumable Upload 协议状态机（`X-Goog-Upload-*` 响应头、偏移量校验与首块 4 KB 魔数 MIME 验证） |
| `audio` | Verbatim Whisper 请求/响应编解码器、`srt`/`vtt` 时间轴格式化以及 24 kHz PCM → RIFF WAV 封装器 |
| `live` | Live Interactions（`WSS /v1beta/interactions/live`）与 `BidiGenerateContent` 握手、用量提取与 `BuildCompleteFrame` 辅助函数 |

在任意 Go 项目中独立引入：

```bash
go get github.com/gemmux/gemmux-sdk@v1.0.1
```

## 可嵌入网关包（`pkg/server`）

第三方 Go 服务与隔离式 Wails 桌面壳（`desktop/`）均直接调用 `pkg/server` 复用完整网关生命周期，并通过 `pkg/plugin` 注册编译期 Track A Go 插件。

## 维护 `GemMux/cpa-translator`

[`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator)（`MIT`）紧跟上游 [`router-for-me/CLIProxyAPI`](https://github.com/router-for-me/CLIProxyAPI)，仅保留 Google（`Gemini` + `Interactions`）相关协议转换包及 `SetExternalPreviousResponseResolver` 钩子。向新版本 Rebase 时可直接运行主仓库中的 `scripts/prune-cpa-translator.sh`。

## 构建与发布矩阵

`.github/workflows/release.yml`、根目录 `VERSION` 与 `Dockerfile` 在合入升级 `VERSION` 的 PR 到 `main`（或显式推送 `v*.*.*` Tag / `workflow_dispatch`）时自动构建并原子发布 `CGO_ENABLED=0` 产制品：
- **零 CGO 预编译二进制（GitHub Releases）**：覆盖 `linux/amd64`、`linux/arm64`、`darwin/amd64`、`darwin/arm64`、`windows/amd64`、`windows/arm64`，自动从 `CHANGELOG.md` 提取发版说明并附带统一 `checksums.txt`。
- **多架构 Docker 镜像（Docker Hub）**：推送 `linux/amd64` + `linux/arm64` 合并清单至 Docker Hub（默认 `elleryhe/gemmux:latest`，通过 `DOCKERHUB_USERNAME`、`DOCKERHUB_TOKEN` 及可选 `vars.DOCKERHUB_REPO` 配置）。
- **Wails 桌面安装包**：在隔离式 `desktop/go.mod` 中构建 `darwin/universal`、`windows/amd64` 与 `linux/amd64`（`webkit2_41`）安装包，并随主 Release 一并发布。
- **4-SDK 端到端契约回归测试（`test/contract`）**：CI 全程以 `go test -race ./...` 验证原生 GenAI Fast-Path、后台 Interactions 粘性、OpenAI Chat/Audio、Anthropic 流式响应、显式模型白名单与 `/metrics`。
