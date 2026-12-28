---
title: "Admin API 与可观测性"
description: "GemMux 控制面 /api/admin/v1/* REST 接口、Prometheus /metrics 与 OpenTelemetry OTLP 上报参考。"
---

# Admin API 与可观测性

全部控制面接口位于 `/api/admin/v1/*`，需通过 `Authorization: Bearer <secret>` 或 `X-Admin-Secret: <secret>` 提供 `server.admin_secret` 鉴权。

## 控制面接口清单

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/api/admin/v1/dashboard` | 汇总指标、各渠道/令牌实消与押金状态以及被动 429 密钥健康表 |
| `GET` | `/api/admin/v1/config` | 返回当前生效配置的 JSON 结构 |
| `PUT` | `/api/admin/v1/config` | 校验并通过 `yaml.Node` AST 原地合并保存 `config.yaml`（保留注释与 `${ENV_VAR}`）并热重载 |
| `GET` | `/api/admin/v1/config/yaml` | 获取原始 `config.yaml` 文本 |
| `PUT` | `/api/admin/v1/config/yaml` | 校验并原子写回原始 YAML |
| `GET` | `/api/admin/v1/pricing` | 查看当前 2026.12 多档基准定价目录及远程同步状态 |
| `POST` | `/api/admin/v1/pricing/sync` | 触发带异常值防呆校验的远程定价同步 |
| `GET` | `/api/admin/v1/usage?limit=50` | 查询最近已结算请求审计明细 |
| `POST` | `/api/admin/v1/upstreams/fetch-models` | 从已配置的 AI Studio 或 Vertex 渠道实时拉取可用模型列表 |
| `POST` | `/api/admin/v1/models/upsert` | 新增、启用或禁用显式白名单模型及别名 |
| `POST` | `/api/admin/v1/tokens` | 签发新的下游 `gm-sk-*` 客户端令牌 |
| `DELETE` | `/api/admin/v1/tokens/{id}` | 吊销并删除下游令牌 |
| `GET` | `/api/admin/v1/files` | 本地缓存占用、GCS 活跃占用、`file_entries` 列表及多存储桶 GCS Lifecycle 告警 |
| `GET` | `/api/admin/v1/live` | 在线 Live Interactions 与 `BidiGenerateContent` 会话时长与实时结算金额 |
| `GET` | `/api/admin/v1/plugins` | 已加载 `wazero` WASM 插件列表、SHA-256 摘要、挂载钩子与出网白名单 |
| `POST` | `/api/admin/v1/plugins/reload` | 免重启热重载 `plugins.dir` 下的全部 `.wasm` 插件 |
| `GET` | `/api/admin/v1/plugins/registry` | 拉取 `GemMux/gemmux-plugins` `index.json` 并标注本地安装/更新状态 |
| `POST` | `/api/admin/v1/plugins/install` | 下载、严格比对 SHA-256、安装并热加载注册表中的 `.wasm` 插件 |
| `POST` | `/api/admin/v1/plugins/toggle` | 通过配套清单启用或暂停本地已安装的 `.wasm` 插件 |
| `DELETE` | `/api/admin/v1/plugins/{name}` | 干净卸载 `.wasm` 插件及其配套清单 |
| `GET` | `/api/admin/v1/desktop/clients` | 检测本机 Claude Code、Codex CLI 与 `gemini-api` CLI（`~/.config/gemini-api/config.yaml`）配置与备份状态 |
| `POST` | `/api/admin/v1/desktop/inject` | 备份并向选定本机 CLI 注入 GemMux 地址与令牌 |
| `POST` | `/api/admin/v1/desktop/restore` | 原子恢复指定 CLI 注入前的原始备份 |

## Prometheus `/metrics` 与 OpenTelemetry（`internal/telemetry`）

当 `telemetry.enabled: true` 时：
- **Prometheus 抓取端点**（`GET /metrics`，可通过 `telemetry.prometheus_path` 调整）：纯 Go 零 CGO 输出，覆盖按协议/状态码分组的请求总数、延迟直方图、零解析 Fast-Path 命中数、累计前缀缓存命中率、结算美元总额、被动 `429` 计数与实时在途押金。
- **OTLP HTTP 链路与指标**（`telemetry.otlp_endpoint`）：标准 OpenTelemetry OTLP/HTTP 上报，支持 `sample_ratio` 采样率与 TLS 开关（`insecure: true|false`）。

## 调用示例

```bash
# 查看仪表盘消费与押金状态
curl -s http://127.0.0.1:8080/api/admin/v1/dashboard \
  -H "Authorization: Bearer gemmux-change-me" | jq

# 编译新插件后触发免重启热重载
curl -s -X POST http://127.0.0.1:8080/api/admin/v1/plugins/reload \
  -H "Authorization: Bearer gemmux-change-me" | jq
```
