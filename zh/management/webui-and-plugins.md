---
title: "控制台、桌面端与插件"
description: "通过嵌入式 Web 控制台或桌面托盘应用管理渠道、预算、实时会话、一键 CLI 配置与社区 WASM 插件。"
---

# 控制台、桌面端与插件

每个 GemMux 可执行文件都已内置完整的浏览器控制台，启动后直接访问 `http://127.0.0.1:8080/` 即可使用（无需额外部署前端），使用 `config.yaml` 中的 `server.admin_secret` 登录。

## Web 控制台主要功能

- **Dashboard（概览）**：实时查看各渠道与各令牌的日/月消费、当前冻结的并发押金、前缀缓存节省比例，以及每把 Key 的 `429` 冷却倒计时。
- **Channels & Models（渠道与模型）**：新增或启停 AI Studio / Vertex AI 渠道，一键 **Fetch from Upstream** 拉取当前账号可用模型列表，并勾选启用或配置跨协议别名。
- **Tokens & Budgets（令牌与预算）**：签发或吊销下游 `gm-sk-*` 令牌，设置允许模型范围、可选渠道锁定（`pinned_upstream`）、预算上限与告警 Webhook。
- **Usage Logs（消费明细）**：按请求查看输入、缓存命中、输出、思维链、视频输出 Token 明细与结算美元金额。
- **Files & Live（文件与实时会话）**：监控本地暂存磁盘占用、Vertex GCS 占用、缺失 2 天生命周期规则的 Bucket 提醒（附可复制 `gcloud` 命令）以及在线 Live 会话。
- **Config YAML 编辑器**：在线编辑并校验 `config.yaml`，保存即热重载且不丢失注释与密钥占位符。

## 一键配置本机 CLI 工具

进入控制台 **Plugins & CLI** 页面，GemMux 可自动检测本机安装的常用开发工具：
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
