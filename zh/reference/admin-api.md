---
title: "Admin REST API"
description: "GemMux 控制面 /api/admin/v1/* 全部接口说明，供嵌入式 React 控制台与外部运维脚本调用。"
---

# Admin REST API

全部管理接口挂载在 `/api/admin/v1/*` 下，使用 `config.yaml` 中的 `server.admin_secret` 鉴权（支持 `Authorization: Bearer <secret>` 或 `X-Admin-Secret: <secret>`）。

## 接口一览

| 方法 | 路径 | 功能说明 |
| :--- | :--- | :--- |
| `GET` | `/api/admin/v1/dashboard` | 总览统计、各通道/Token 日月花费与在途押金，以及被动 429 密钥健康表 |
| `GET` | `/api/admin/v1/config` | 获取当前生效配置的 JSON 结构 |
| `PUT` | `/api/admin/v1/config` | 校验并原子写入 `config.yaml`，同时触发热重载 |
| `GET` | `/api/admin/v1/config/yaml` | 获取原始 `config.yaml` 文本 |
| `PUT` | `/api/admin/v1/config/yaml` | 校验并原子保存原始 YAML 文本 |
| `GET` | `/api/admin/v1/pricing` | 查询内置及同步的 Google 官方多档计价目录与同步状态 |
| `POST` | `/api/admin/v1/pricing/sync` | 手动触发带合理性校验的远程计价同步 |
| `GET` | `/api/admin/v1/usage?limit=50` | 分页拉取 SQLite `usage_logs` 最近结算流水 |
| `POST` | `/api/admin/v1/upstreams/fetch-models` | 从指定 AI Studio 或 Vertex AI 通道实时拉取官方可用模型列表 |
| `POST` | `/api/admin/v1/models/upsert` | 新增、启用、禁用显式白名单模型或跨协议别名 |
| `POST` | `/api/admin/v1/tokens` | 签发新的受控下游 `gm-sk-*` Token |
| `DELETE` | `/api/admin/v1/tokens/{id}` | 吊销并移除指定下游 Token |
| `GET` | `/api/admin/v1/files` | 查看本地暂存与 GCS 活跃占用、文件列表及启动期 Lifecycle 巡检告警 |
| `GET` | `/api/admin/v1/live` | 查看当前活跃的 Live Interactions 与 `BidiGenerateContent` 会话与实时计费 |
| `GET` | `/api/admin/v1/plugins` | 查看已加载 `wazero` WASM 插件列表、SHA-256、钩子、出网白名单与诊断信息 |
| `POST` | `/api/admin/v1/plugins/reload` | 零重启热重载 `plugins.dir` 下的所有 `.wasm` 模块 |
| `GET` | `/api/admin/v1/plugins/registry` | 拉取 `GemMux/gemmux-plugins` `index.json` 并标记本地安装与更新状态 |
| `POST` | `/api/admin/v1/plugins/install` | 下载并严格校验 SHA-256 后一键安装热加载插件 |
| `POST` | `/api/admin/v1/plugins/toggle` | 启用或禁用已安装的本地 `.wasm` 插件 |
| `DELETE` | `/api/admin/v1/plugins/{name}` | 卸载已安装的 `.wasm` 插件及其侧车清单 |
| `GET` | `/metrics` | 内置 Prometheus 指标抓取端点（需开启 `telemetry.enabled: true`） |
| `GET` | `/api/admin/v1/desktop/clients` | 探测本机 Claude Code、Codex CLI 与 `gemini-api` CLI 配置文件与备份状态 |
| `POST` | `/api/admin/v1/desktop/inject` | 备份原配置并向指定本地 CLI 工具注入 GemMux 接入地址与密钥 |
| `POST` | `/api/admin/v1/desktop/restore` | 原子恢复本地 CLI 工具注入前的原始备份 |

## 调用示例

```bash
# 查看仪表盘花费、在途押金与 Key 池健康状态
curl -s http://127.0.0.1:8080/api/admin/v1/dashboard \
  -H "Authorization: Bearer gemmux-change-me" | jq

# 热重载新编译的 WASM 插件
curl -s -X POST http://127.0.0.1:8080/api/admin/v1/plugins/reload \
  -H "Authorization: Bearer gemmux-change-me" | jq
```
