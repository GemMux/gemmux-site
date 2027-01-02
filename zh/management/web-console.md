---
title: "Web 控制台"
description: "GemMux Console v2 完整操作指南：首次登录强制轮换默认密钥、三大导航分组与七大视图、Scope Budgets 点击筛选、上游实时探活、Request Inspector 与 config.yaml 差异校验。"
---

# Web 控制台

每个 GemMux 可执行文件都已内置完整的 **Console v2** 浏览器控制台，启动后直接访问 `http://127.0.0.1:8080/` 即可使用（无需额外部署前端）。使用 `config.yaml` 中的 `server.admin_secret` 登录后，即可实时监控消费、管理上游渠道、签发下游令牌并热重载配置。

::: tip 寻找桌面托盘应用、一键 CLI 注入或社区 WASM 插件？
请参阅 [桌面端、CLI 与插件](/zh/management/webui-and-plugins)，了解原生 **GemMux Desktop** 桌面端、本机 CLI 工具一键配置（`gemini-api`、Claude Code、Codex CLI）与社区 WASM 插件市场。
:::

## 首次登录强制轮换默认密钥

只要 `config.yaml` 中的 `server.admin_secret` 仍为初始默认值 `gemmux-change-me`，登录 Web 控制台后就会弹出不可跳过的 **Default Admin Secret Detected** 阻塞式弹窗，完成轮换前无法访问任何控制台功能：

1. 输入**至少 8 位**的新管理密钥并再次确认。
2. GemMux 会拒绝少于 8 位、仍为 `gemmux-change-me` 或等于脱敏占位符的值。
3. 点击 **Update Admin Secret & Continue**。后端接口（`POST /api/admin/v1/auth/change-secret`）会原子更新 `config.yaml` 中的 `server.admin_secret`，并立即刷新当前控制台会话，无需重启网关。

::: warning 强制安全门禁
在将 `server.admin_secret` 替换出 `gemmux-change-me` 之前，控制台处于锁定状态（你也可以在首次启动前直接在 `config.yaml` 中配置强密钥或 `${GEMMUX_ADMIN_SECRET}`）。
:::

## 导航结构、界面控制与防误操作护栏

Console v2 将全部七个功能视图划分为**三大侧边栏分组**：

| 侧边栏分组 | 视图名称 | 核心用途 |
| :--- | :--- | :--- |
| **Operations** | **Overview** | 实时消费、在途并发押金、Scope Budgets、Passive Key Pool Health 与可筛选消费明细（含 Request Inspector） |
| **Operations** | **Live & Files** | 在线全双工 Live 会话（15 秒脉冲结算）、本地暂存磁盘占用、Google Cloud Storage (GCS) 暂存占用与生命周期告警 |
| **Routing & Governance** | **Upstreams** | Google AI Studio 密钥池与 Google Cloud Gemini 平台（原 Vertex AI）渠道编辑器、草稿实时探活、`Fetch Live Models` 与渠道预算进度条 |
| **Routing & Governance** | **Models & Pricing** | 显式模型白名单、跨协议别名、官方多档定价表与可选远程定价同步 |
| **Routing & Governance** | **Client Tokens** | 签发下游 `gm-sk-*` 令牌、配置预算上限与可选 `pinned_upstream`、复制 CLI 快速接入命令 |
| **Extensibility & Config** | **Plugins & CLI** | Track B `wazero` WASM 沙箱插件管理、社区插件市场与本机 CLI 一键注入/恢复 |
| **Extensibility & Config** | **config.yaml** | 原始 `config.yaml` 在线编辑、Schema 校验、未保存差异统计与原子热重载 |

### 布局与安全交互特性

- **可折叠侧边栏**：桌面端可将左侧导航栏折叠为图标窄栏（状态持久化至 `localStorage`），为宽表格腾出空间；移动端自动切换为侧滑抽屉。当 **config.yaml** 存在未保存修改时，侧边栏对应项会显示琥珀色提示圆点。
- **浅色 / 深色主题持久化**：顶栏支持一键切换 Light 与 Dark 主题，偏好保存在 `localStorage` 中，首次访问默认跟随系统 `prefers-color-scheme`。
- **顶栏快捷工具**：支持一键复制 **Gateway Base URL**、开启/关闭 **5 秒自动刷新**、手动刷新与退出登录（**Sign Out**）。
- **高危操作二次确认（`ConfirmDialog`）**：删除上游渠道、卸载 WASM 插件、吊销客户端令牌、批量重置失效 Key 或丢弃未保存的 `config.yaml` 修改前，均会弹出确认弹窗（支持按 `Esc` 或点击 **Cancel** 安全取消）。

## Overview（实时运维总览）

**Overview** 是日常巡检消费、押金、Key 健康度与单次请求排错的主视图：

- **Scope Budgets（点击联动筛选）**：支持在 **Summary**、**By Channel** 与 **By Token** 三种视图间切换，直观展示日消费/上限、月消费/上限、累计消费、在途押金与同步/后台并发槽位。在 **By Channel** 或 **By Token** 视图中，点击任意一行会打上 `FILTERED` 标记，并自动按该渠道或令牌筛选下方的 **Usage Ledger**（再次点击取消筛选）。
- **Passive Key Pool Health 与一键恢复**：实时展示每把上游凭据的健康状态（`healthy`、`unverified`、`rpm_cooldown`、`rpd_sleep`、`dead`、`invalid`）、连续错误次数与冷却截止时间。
  - 对单把处于 dead / invalid / 冷却状态的 Key 点击 **`Reset Key`**，立即清除错误计数。
  - 点击 **`Reset All Dead`**（附带确认弹窗）可批量重置所有 dead/invalid 凭据，让调度器重新探测可用性。
- **Usage Ledger 与 `Request Inspector`**：支持按令牌、渠道或模型筛选已结算记录；点击任意一条请求即可在右侧滑出 **`Request Inspector`** 抽屉（按 `Esc` 关闭），查看可复制的 **Request ID**、Log ID、UTC 时间、状态码、令牌、渠道、后端类型、模型、服务档位、完整 Token 构成（输入、缓存命中、缓存写入、输出、思维链）、Grounding 查询次数、Live 音视频时长、耗时与结算美元金额，并支持一键 **`Filter by Token`** 与 **`Filter by Channel`**。

## Upstreams（上游渠道管理）

**Upstreams** 统一管理 **Google AI Studio** 密钥池与 **Google Cloud Gemini 平台（原 Vertex AI）** 渠道（支持 `service_account`、`adc` 与 `express`）：

- **交互式渠道编辑器**：可视化增删改启停渠道，配置优先级、权重、出站代理 `proxy_url`、多区域 GCS 存储桶与单渠道预算上限，无需手写 YAML。
- **已保存渠道与未保存草稿实时探活**：既可对已保存渠道点击 **Test**，也可在编辑表单尚未保存时直接运行连通性探测。后端在草稿探活期间会自动展开 `${ENV_VAR}` 与 `file://` 凭据引用，验证无误且不会把明文密钥写回磁盘。
- **`Fetch Live Models`**：点击渠道卡片上的 **`Fetch Live Models`**，直接向 Google 上游拉取该账号当前可用的实时模型列表以便快速登记。
- **内联验证与 Key 健康状态标签**：每张渠道卡片顶部展示渠道级验证徽标（`VERIFIED`、`INVALID`、`COOLDOWN`、`UNVERIFIED`、`DISABLED`），下方内联列出每把 Key 的实时状态徽标（`key_id: state`）。
- **预算使用率进度条**：只要渠道配置了预算或并发上限，卡片底部就会直接渲染 **Daily**、**Monthly**、**Sync Slots** 与 **BG Slots** 实时进度条。

## `config.yaml`（原始配置编辑器）

**`config.yaml`** 视图支持直接审阅与编辑磁盘上的原始 YAML 配置，并内置防误改机制：

- **同步状态徽标与行数差异统计**：与磁盘一致时显示绿色 **`SYNCED`** 徽标；一旦产生改动，顶栏立即切换为琥珀色 **`UNSAVED CHANGES`** 徽标，并实时计算 **`+added / -removed lines`** 变更行数（同时在侧边栏显示未保存圆点）。
- **撤销修改确认护栏**：存在未保存改动时点击 **Revert**，会弹出确认框（**Discard unsaved config.yaml edits?**）并列出具体的 `+added / -removed` 行数，确认后再恢复为上次从磁盘加载的快照。
- **原子校验与热重载**：点击 **Validate & Save config.yaml** 会先执行完整 Schema 校验，通过后原子写回 `config.yaml` 并触发热重载，同时保留原有注释与 `${ENV_VAR}` / `file://` 占位符。

## 其余控制台视图

- **Live & Files**：监控活跃的双向 Live WebSocket / WebRTC 会话（每 15 秒实时脉冲结算）、本地暂存磁盘占用（达到 85% 自动 LRU 淘汰）、Google Cloud Storage (GCS) 暂存占用（48 小时主动清理），以及缺失 2 天 GCS 生命周期规则的告警和一键可复制 `gcloud` 修复命令。
- **Models & Pricing**：管理显式模型白名单与跨协议别名（`claude-sonnet-4-5`、`gpt-4o`、`whisper-1`、`tts-1`），查看内置官方多档定价表，并可触发可选的远程定价同步。
- **Client Tokens**：签发受控的 `gm-sk-*` 下游令牌（明文仅在创建时展示一次），配置日/月美元预算与可选 `pinned_upstream`，吊销旧令牌（含确认弹窗），并一键复制 `gemini-api`、Claude Code 与 OpenAI 接入命令片段。
- **Plugins & CLI**：热重载 `./plugins/` 目录、启停或卸载沙箱化 `.wasm` 插件、从社区插件市场一键安装官方校验插件，以及一键注入或恢复本机 CLI 配置。桌面端与插件详细步骤请参阅 [桌面端、CLI 与插件](/zh/management/webui-and-plugins)。
