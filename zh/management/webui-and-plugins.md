---
title: "桌面端、CLI 与插件"
description: "一键配置本机开发 CLI 工具、使用可选 GemMux Desktop 桌面托盘应用，以及免重启热加载社区沙箱 WASM 插件。"
---

# 桌面端、CLI 与插件

::: tip 寻找内置 Web 控制台完整操作指南？
全部 **Console v2** 操作说明——包括首次登录强制轮换默认密钥 `gemmux-change-me`、三大导航分组与七大视图、Scope Budgets 点击筛选、上游草稿实时探活、Request Inspector 与 `config.yaml` 差异编辑——现已独立至 **[Web 控制台指南](/zh/management/web-console)**。
:::

## 一键配置本机 CLI 工具

进入 [Web 控制台](/zh/management/web-console) 的 **Plugins & CLI** 页面，GemMux 可自动检测本机安装的常用开发工具：
- **Google `gemini-api` CLI**（`~/.config/gemini-api/config.yaml`）
- **Claude Code**（`~/.claude/settings.json`）
- **Codex CLI**（`~/.codex/config.toml`）

选定一个 `gm-sk-*` 令牌并点击 **Inject**，GemMux 会先自动备份原配置再写入本地网关地址；随时可点击 **Restore** 一键恢复原状。

## 桌面托盘应用（可选）

如果你更习惯桌面窗口与系统托盘常驻管理，可在 [GitHub Releases](https://github.com/GemMux/GemMux/releases) 下载对应平台的 **GemMux Desktop** 安装包（支持 `macOS Universal`、`Windows`、`Linux`），内嵌与命令行版完全一致的网关与控制台。

## 安装社区插件（免重启热加载）

GemMux 支持轻量沙箱化的 `.wasm` 插件，可用于请求脱敏、自动注入领域指令或定制账单通知，且绝不介入大文件二进制流与 Live 语音帧，不会影响延迟与内存。

### 在 Web 控制台一键安装

1. 打开 **Plugins & CLI → Community WASM Plugin Registry**。
2. 浏览来自 [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins) 的官方校验插件：
   - **`dlp-mask`** — 转发给 Google 前自动脱敏邮箱、API Key 等敏感信息。
   - **`hotwords`** — 按项目注入专业术语提示或固定系统指令。
   - **`billing-webhook`** — 每次结算完成后向白名单 Webhook 推送自定义账单事件。
3. 点击 **Install**，GemMux 会下载插件并严格比对 SHA-256 校验和后即时热加载。
4. 随时通过开关停用或点击 **Uninstall** 卸载，全程无需重启服务。

::: tip 需要自己编写插件？
Go 原生插件与 WASI WASM 插件的开发接口与编译命令请参阅架构手册中的 [安全边界、押金账本与插件开发](/zh/reference/security-and-plugins)。
:::
