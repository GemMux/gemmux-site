---
title: "桌面端与 CLI 一键配置"
description: "运行独立隔离的 Wails 桌面端，以及一键备份、注入、还原 Claude Code、Codex CLI 与 gemini-api CLI 配置。"
---

# 桌面端与 CLI 一键配置

为了确保服务端与 Docker 镜像始终保持纯 Go 零 CGO，GemMux 将原生桌面壳完全隔离在独立模块 `desktop/go.mod` 中，并在 WebUI 与桌面端内置了本地 AI 编程工具一键注入器。

## 一键本地 CLI 注入与还原

在嵌入式控制台的 **Plugins & CLI** 页签（或调用 `/api/admin/v1/desktop/*`），GemMux 会自动探测本机已安装的客户端配置：

| 客户端工具 | 目标配置文件 | 注入内容 |
| :--- | :--- | :--- |
| **Claude Code** | `~/.claude/settings.json` | 将 `ANTHROPIC_BASE_URL` 指向 GemMux 根域名并写入所选 `gm-sk-*` Token |
| **Codex CLI** | `~/.codex/config.toml` | 将 GemMux 注入为 OpenAI Responses / Chat 上游提供商 |
| **`gemini-api` CLI** | `~/.config/gemini-api/config.json` | 直接将 `server_url` 指向 GemMux 根域名（无需 `/v1beta` 后缀）并绑定 `gm-sk-*` 密钥 |

### 无损备份与原子回滚

在修改任何本地配置文件前，`internal/desktop` 会自动在同目录保存带时间戳的原文件备份。点击控制台中的 **Restore**（或调用 `POST /api/admin/v1/desktop/restore`）即可按字节无损还原注入前状态。

## 手动环境变量接入

如果你更倾向于在终端会话中临时导出环境变量：

```bash
# Claude Code（Anthropic Messages 协议）
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_AUTH_TOKEN="gm-sk-local-dev"

# OpenAI / Codex SDK
export OPENAI_BASE_URL="http://127.0.0.1:8080/v1"
export OPENAI_API_KEY="gm-sk-local-dev"

# Google GenAI SDK / gemini-api CLI（直接指向根域名）
export GEMINI_API_KEY="gm-sk-local-dev"
gemini-api --server-url "http://127.0.0.1:8080" interact --model gemini-4-neon "解析 Go 调度器原理"
```

## 编译 Wails 桌面客户端

桌面端直接复用 `pkg/server` 核心引擎，不向根目录 `go.mod` 引入任何 CGO 依赖：

```bash
cd desktop
wails build -tags desktop
```
