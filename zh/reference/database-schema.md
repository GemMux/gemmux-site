---
title: "SQLite 账本 Schema"
description: "GemMux SQLite WAL 数据库全部核心表结构说明：usage_logs、spend_buckets、active_background_deposits、resource_affinity 与 file_entries。"
---

# SQLite 账本 Schema

GemMux 启动时会在 `server.sqlite_path`（默认 `./data/gemmux.db`）中基于纯 Go `modernc.org/sqlite` 自动初始化全部表结构并启用 `journal_mode=WAL`。

## 核心数据表

### 1. `usage_logs`

记录每一笔已完成结算的推理、语音及 Live 脉冲审计明细：

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY` | 单调递增审计流水号 |
| `request_id` | `TEXT` | 请求或 Live 会话关联 ID |
| `token_id` | `TEXT` | 下游客户端 Token 标识 |
| `channel_id` / `key_id` | `TEXT` | 实际执行的 AI Studio / Vertex AI 通道与密钥 ID |
| `backend_family` | `TEXT` | `aistudio` 或 `vertex` |
| `protocol` | `TEXT` | `native`、`openai`、`anthropic`、`audio`、`live` |
| `model` / `upstream_model` | `TEXT` | 下游请求别名与上游真实模型 ID |
| `service_tier` | `TEXT` | `flex`（`0.5×`）、`standard`（`1.0×`）、`priority`（`1.8×`） |
| `input_tokens`、`cached_tokens`、`output_tokens`、`thinking_tokens` | `INTEGER` | 从 `usageMetadata` 提取的分项 Token 计数 |
| `cost_usd` | `REAL` | 实消结算金额（美元） |
| `status_code` / `latency_ms` | `INTEGER` | 上游 HTTP 状态码与端到端耗时 |
| `created_at` | `DATETIME` | UTC 结算时间 |

### 2. `spend_buckets`

按作用域（`channel` 或 `token`）聚合每日（`YYYY-MM-DD`）、每月（`YYYY-MM`）及历史累计花费，用于 `O(1)` 硬预算判定与 Webhook 阈值告警去重（`50%`、`80%`、`100%`）。

### 3. `active_background_deposits`

持久化保存尚未到达终态的 `background: true` 后台长任务（如 Deep Research）并发押金：

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `interaction_id` | `TEXT PRIMARY KEY` | Google 上游返回的 Interaction ID |
| `channel_id` / `token_id` | `TEXT` | 冻结预算所属的通道与 Token 作用域 |
| `deposit_usd` | `REAL` | 冻结美元押金，重启启动时自动重放回内存计数 |
| `created_at` | `DATETIME` | 预占时间（终态轮询/取消/删除后自动释放） |

### 4. `resource_affinity`

持久化 55 天全有状态资源粘性映射（`interactions`、`cachedContents`、`batches`、`voices`、`agents`、`environments`、`fileSearchStores`），并与内存分片 LRU 保持同步：

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `resource_id` | `TEXT PRIMARY KEY` | 有状态资源唯一标识 |
| `resource_type` | `TEXT` | `interaction`、`cached_content`、`batch`、`voice`、`agent`、`environment`、`file_search_store` |
| `backend_family` | `TEXT` | `aistudio` 或 `vertex`（执行严格体系隔离） |
| `channel_id` / `key_id` / `project_id` | `TEXT` | 精确归属 Project 与密钥锁定信息 |
| `expires_at` | `DATETIME` | 默认 55 天有效期 |

### 5. `file_entries` 与 `file_upstream_maps`

- **`file_entries`**：登记虚拟标识 `gmux_id`、归属 `token_id`、流式 `sha256`、魔数校验后的真实 `mime_type`、`size_bytes`、本地路径、`local_evicted` 淘汰标记与 48 小时过期时间。
- **`file_upstream_maps`**：记录 `(gmux_id, backend_key_or_bucket)` 对应的远端 AI Studio File URI 或 Vertex `gs://bucket/gemmux-tmp/...` URI，支撑 `singleflight` 并发复用与 48 小时 GCS 主动删除。
