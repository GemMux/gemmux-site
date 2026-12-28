---
title: "备份与日常运维"
description: "SQLite WAL 在线热备、配置零停机热重载、重启后后台任务与押金恢复，以及日常健康巡检。"
---

# 备份与日常运维

GemMux 将全部持久化运行状态保存在单一 SQLite WAL 数据库（`server.sqlite_path`，默认 `./data/gemmux.db`）中，备份与迁移成本极低。

## 配置热重载

无论是直接编辑磁盘上的 `config.yaml`，还是在控制台 **config.yaml** 标签保存修改，GemMux 均先以临时文件原子重命名落盘，再通过 `fsnotify` 触发热重载：
- 上游 Key 池、显式模型白名单、下游 Token 与预算限额立即生效，不中断进行中的 SSE 或 WebSocket 会话。
- 若 YAML 存在语法或结构校验错误，网关会直接拒绝切换，保留旧快照继续服务。

## SQLite WAL 在线备份

由于 GemMux 使用纯 Go `modernc.org/sqlite` 并开启 **WAL（预写日志）** 模式，运行期间切勿只用 `cp` 单独复制 `gemmux.db`（会遗漏 `-wal` 中尚未 checkpoint 的事务）。

推荐的零停机热备命令：

```bash
sqlite3 ./data/gemmux.db ".backup './backups/gemmux-$(date +%F-%H%M).db'"
```

日常备份只需包含 `config.yaml` 与上述 SQLite 备份文件；`files.temp_dir`（`./data/files`）中的本地暂存文件会在 48 小时后自动过期清理，无需长期归档。

## 平滑重启与后台任务恢复

执行版本升级或容器重启（`SIGTERM`）时：
1. **55 天粘性表不断链**：`resource_affinity` 映射持久化在 SQLite WAL 中，启动时自动预热回分片内存 LRU。对于 `background: true` 的长耗时 Deep Research 任务，映射在创建响应返回前已同步提交至 WAL，重启后客户端继续轮询 `GET /v1beta/interactions/{id}` 或调用 `/cancel` 仍能准确命中原后端。
2. **后台押金不丢失**：`active_background_deposits` 中的未终态后台任务冻结押金会在重启时自动重放进内存押金计数器，杜绝借重启绕过预算上限。

## 日常巡检项

- **GCS Lifecycle 告警**：新增 Vertex AI 通道后，查看 WebUI **Live & Files** 页签（或 `GET /api/admin/v1/files`）。若目标 Bucket 缺少针对 `gemmux-tmp/` 的 2 天自动过期规则，界面会直接给出可复制执行的 `gcloud storage buckets update` 修复命令。
- **Key 池状态监控**：在 **Overview** 页签（`GET /api/admin/v1/dashboard`）实时查看处于 `rpm_cooldown`、`rpd_sleep`（太平洋时间 `00:00 America/Los_Angeles` 自动解冻）或 `dead` 状态的密钥。
- **WASM 插件热更新**：替换 `./plugins/*.wasm` 后，点击 **Plugins & CLI → Reload Plugins** 即可零重启完成校验与热替换。
