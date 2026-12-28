---
title: "存储 Schema 与 Redis Lua"
description: "SQLite WAL / PostgreSQL 核心表结构说明与多副本 Redis Lua 原子押金闸门脚本机制。"
---

# 存储 Schema 与 Redis Lua

GemMux 默认使用零依赖纯 Go `modernc.org/sqlite`（`journal_mode=WAL` + busy timeout）存储于 `server.sqlite_path`，并可在 `storage:` 中切换为纯 Go **PostgreSQL**（`github.com/jackc/pgx/v5/stdlib`）搭配 **Redis Lua**（`github.com/redis/go-redis/v9`）实现多副本共享治理。

## 关系型核心表（SQLite WAL 与 PostgreSQL 通用）

### 1. `usage_logs`

记录每一条已结算的推理、语音与 Live 会话脉冲明细：

| 字段 | 用途 |
| :--- | :--- |
| `id`, `request_id` | 单调递增审计 ID 与请求/会话关联 ID |
| `token_id`, `channel_id`, `key_id`, `backend_family` | 下游令牌与来源 `aistudio` / `vertex` 目标 |
| `protocol`, `model`, `upstream_model`, `service_tier` | 协议族、请求别名与上游真实模型、服务档位（`flex`/`standard`/`priority`） |
| `input_tokens`, `cached_tokens`, `output_tokens`, `thinking_tokens` | 从 `usageMetadata` / Interactions `usage` 提取的 Token 分布 |
| `cost_usd`, `status_code`, `latency_ms`, `created_at` | 结算美元金额、HTTP 状态码、耗时与 UTC 时间戳 |

### 2. `spend_buckets`

按作用域（`channel` / `token`）聚合当日（`YYYY-MM-DD`）、当月（`YYYY-MM`）与累计消费，用于 O(1) 预算判定及 Webhook 阈值（`50%`、`80%`、`100%`）去重告警。

### 3. `active_background_deposits`

持久化保存异步 `background: true` 长任务（如 Deep Research）的重启不丢押金：

| 字段 | 用途 |
| :--- | :--- |
| `interaction_id`（`PRIMARY KEY`） | Google 上游任务 ID |
| `channel_id`, `token_id` | 承担本次并发押金冻结的作用域 |
| `deposit_usd`, `created_at` | 冻结美元金额（重启自动重载，终态/取消/删除后立即释放） |

### 4. `resource_affinity`

与分片内存 LRU 同步的 55 天有状态路由映射表：

| 字段 | 用途 |
| :--- | :--- |
| `resource_id`（`PRIMARY KEY`） | 有状态资源唯一标识 |
| `resource_type` | `interaction`、`cached_content`、`batch`、`voice`、`agent`、`environment`、`file_search_store`、`operation`、`webhook` |
| `backend_family`, `channel_id`, `key_id`, `project_id` | 精确的后端体系与源项目归属锁定 |
| `expires_at` | 55 天自动过期时间 |

### 5. `file_entries` 与 `file_upstream_maps`

- **`file_entries`**：记录虚拟 `gmux_id`、归属 `token_id`、流式 `sha256`、实测 `mime_type`、`size_bytes`、本地路径、`local_evicted` 状态与 48 小时 `expires_at`。
- **`file_upstream_maps`**：记录 `(gmux_id, backend_key_or_bucket)` 到上游 AI Studio File URI 或多区域 Vertex `gs://bucket/gemmux-tmp/...` URI 的映射，驱动 `singleflight` 复用与 48 小时主动 GCS 垃圾回收。

## 分布式 Redis Lua 原子押金闸门（`internal/ledger/redis_gate.go`）

配置 `storage.redis_url` 后，所有 GemMux 副本通过两组服务端 Lua 脚本原子共享预算与并发计数：
- **Acquire 脚本**：单次原子校验 `channel` 与 `token` 的日/月实消 + 全局在途押金 + 并发/后台并发数，并写入带 TTL（`storage.redis_lease_ttl_sec`，默认 `900s`）的租约键，防止单节点宕机永久泄露并发槽位。
- **Release / Settle 脚本**：单次往返内原子删除租约、扣减在途押金与并发数，并累加共享日/月实消桶。
