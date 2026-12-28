---
title: "有状态粘性与体系隔离"
description: "GemMux 如何以 55 天分片内存 LRU + SQLite WAL 粘性引擎保障 Interactions、Deep Research 后台任务与 thoughtSignature 的路由一致性。"
---

# 有状态粘性与体系隔离

现代 Google Gemini API 高度有状态：Interactions 付费档支持长达 **55 天**的服务端对话历史，Deep Research（`deep-research-preview-04-2026`）依赖 `background: true` 异步执行与后续轮询，而 Context Cache、Batch、Agent、Voice 与 FileSearchStore 均强绑定于创建它们的 Google Project。

## 双层粘性存储架构（`internal/affinity`）

- **读路径（零 DB 阻塞）**：每次路由查询直接命中内存分片 LRU（`O(1)`，亚微秒延迟）。
- **写路径（SQLite WAL 持久化）**：
  - 常规有状态资源通过异步批量通道写入 `resource_affinity` 表（默认保留 55 天），网关重启时自动预热近期热点数据。
  - **`background: true` 后台任务同步落盘**：创建 Deep Research 或后台托管 Agent 任务时，GemMux 会在返回客户端前将 `(interaction_id -> channel_id, key_id, project_id, backend_family)` **同步提交至 SQLite WAL**。即便网关在下一秒平滑重启，客户端随后发起的 `GET /v1beta/interactions/{id}`、`POST .../cancel`（或 `:cancel`）与 `DELETE` 依然准确送达原属后端，杜绝 404 失联。

## 全量覆盖的有状态资源

| 路由模式 | 锁定粒度 | 支持方法 |
| :--- | :--- | :--- |
| `/v1beta/interactions/{id}` 及 `/cancel` / `:cancel` | 原属 Project + Channel | `GET`, `POST`, `DELETE` |
| `previous_interaction_id` 与 `previous_response_id` | 原属 Project + 后端体系 | `POST` |
| `/v1beta/cachedContents/{id}` | 原属 Project | `GET`, `PATCH`, `DELETE` |
| `/v1beta/batches/{id}` | 原属 Project | `GET`, `POST`, `DELETE` |
| `/v1beta/voices/{id}`、`/agents/{id}`、`/environments/{id}`、`/fileSearchStores/{id}` | 原属 Project | `GET`, `POST`, `PATCH`, `DELETE` |

## `thoughtSignature` 跨体系禁切保护

Google AI Studio 与 Google Cloud Vertex AI 对 `thoughtSignature` 使用互不兼容的加密域。将 AI Studio 签发的 `thoughtSignature` 转发给 Vertex AI（或反之）会直接触发 `400 INVALID_ARGUMENT`。

GemMux 调度器强制执行两条硬隔离规则：
1. **同 Project 强绑定**：携带 `previous_interaction_id` 或任意有状态资源 ID 的请求，发生 429 重试时仅允许在同 `project_id` 的兼容 Key 池内轮换。
2. **严禁跨体系切流（`AI Studio <-> Vertex AI` 禁止）**：请求载荷中一旦检测到 `thoughtSignature`，绝对禁止跨 AI Studio 与 Vertex AI 体系故障切换；若原体系内已无可用密钥，立即快速报错返回而非盲切导致状态损坏。
