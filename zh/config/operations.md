---
title: "运维、备份与扩展"
description: "日常数据备份、平滑重启、Prometheus / OpenTelemetry 监控接入，以及多副本 PostgreSQL + Redis 集群扩展。"
---

# 运维、备份与扩展

开箱状态下，GemMux 将所有状态保存在单个本地 SQLite 文件（`./data/gemmux.db`）与临时文件目录（`./data/files`）中，零外部依赖。当团队规模扩大时，只需修改几行 YAML 即可开启监控采集与多副本集群模式。

## 备份清单

| 路径 | 包含内容 | 重要级别 |
| :--- | :--- | :--- |
| `config.yaml` | 上游渠道、模型白名单、下游令牌与预算策略 | **核心必备** |
| `./data/gemmux.db` | 消费明细、日/月账本、55 天有状态路由表与后台任务预占 | **高** |
| `./plugins/` | 已安装的 `.wasm` 插件及配套 `.json` 配置 | **中** |
| `./data/files/` | 上传的大文件临时缓存（48 小时后自动清理） | **可选** |

### 在线安全备份 SQLite

由于数据库以 WAL 模式运行，服务在线时请使用 SQLite 官方 `.backup` 命令而非直接 `cp`：

```bash
sqlite3 ./data/gemmux.db ".backup './backups/gemmux-$(date +%F).db'"
```

## 平滑重启与升级

向进程发送 `SIGTERM` / `SIGINT`（或运行 `docker compose restart gemmux`）：
- GemMux 会预留最多 15 秒让在途请求平滑完成，并确保所有有状态路由记录完整落盘。
- 正在执行的后台 Deep Research 任务与 55 天 `previous_interaction_id` 多轮上下文在重启后**完全保持有效**，服务拉起后客户端即可继续轮询 `GET /v1beta/interactions/{id}`。

## 监控与链路追踪（Prometheus / OpenTelemetry）

在 `config.yaml` 中开启内置 Prometheus `/metrics` 端点与可选 OTLP 上报：

```yaml
telemetry:
  enabled: true
  service_name: "gemmux"
  prometheus_enabled: true
  prometheus_path: "/metrics"      # Prometheus 抓取 http://127.0.0.1:8080/metrics
  otlp_endpoint: ""                # 可选，例如 "http://otel-collector:4318"
  insecure: true
  sample_ratio: 1.0
```

`/metrics` 会自动暴露请求总量、延迟直方图、Fast-Path 命中率、前缀缓存命中率、累计结算美元金额、上游 `429` 比例以及实时在途押金等核心运维指标。

## 多副本集群模式（PostgreSQL + Redis）

在负载均衡后横向部署多台 GemMux 实例时，可将 `storage:` 切换为 PostgreSQL（共享账本与 55 天粘性路由）搭配 Redis（多节点共享原子预算与并发控制）：

```yaml
storage:
  driver: "postgres"
  postgres_dsn: "${GEMMUX_POSTGRES_DSN}"
  redis_url: "${GEMMUX_REDIS_URL}"
  redis_key_prefix: "gemmux:"
  redis_lease_ttl_sec: 900
```

首次启动会自动初始化所需数据表，无需手工执行迁移脚本。

## 本地磁盘与 Google Cloud Gemini 平台（原 Vertex AI）GCS 容量治理

- 本地临时目录受 `files.max_local_bytes`（默认 `20 GiB`）保护；当占用达到 85% 时，自动优先淘汰“已经同步到云端”的最久未访问本地副本。
- 推送到 Google Cloud Gemini 平台（原 Vertex AI）所用 Google Cloud Storage (GCS) 的临时对象受 `files.gcs_max_active_bytes`（默认 `50 GiB`）约束，并在 `files.retention_hours`（`48` 小时）到期后主动删除。
- 可随时在 [Web 控制台](/zh/management/web-console) 的 **Live & Files** 页面查看磁盘占用、GCS 占用与 Bucket 生命周期规则告警。
