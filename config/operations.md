---
title: "Operations & Scaling"
description: "Back up your GemMux state, perform zero-loss restarts, monitor with Prometheus or OpenTelemetry, and scale across multiple replicas."
---

# Operations & Scaling

Out of the box, GemMux stores everything in one local SQLite file (`./data/gemmux.db`) and a local staging folder (`./data/files`), requiring zero external infrastructure. When your team grows, you can turn on observability and multi-replica cluster storage with a few lines of YAML.

## What to Back Up

| Path | Contains | Backup Priority |
| :--- | :--- | :--- |
| `config.yaml` | Upstream channels, model allowlist, downstream tokens, budgets | **Critical** |
| `./data/gemmux.db` | Usage history, spend totals, 55-day session routing, active background task holds | **High** |
| `./plugins/` | Installed `.wasm` plugins and sidecar JSON configs | **Medium** |
| `./data/files/` | Temporary uploaded media staging (auto-expires after 48 hours) | **Optional** |

### Safe Online SQLite Backup

Because GemMux runs SQLite in WAL mode, use SQLite's online backup command rather than raw `cp` while the server is busy:

```bash
sqlite3 ./data/gemmux.db ".backup './backups/gemmux-$(date +%F).db'"
```

## Graceful Restarts & Upgrades

Send `SIGTERM` or `SIGINT` (or run `docker compose restart gemmux`):
- GemMux waits up to 15 seconds for in-flight requests to finish and flushes pending session pins cleanly.
- Ongoing background Deep Research jobs and 55-day `previous_interaction_id` chains survive restarts—clients can keep polling `GET /v1beta/interactions/{id}` immediately after GemMux comes back up.

## Monitoring (Prometheus & OpenTelemetry)

Enable built-in Prometheus metrics and optional OTLP tracing/metrics in `config.yaml`:

```yaml
telemetry:
  enabled: true
  service_name: "gemmux"
  prometheus_enabled: true
  prometheus_path: "/metrics"      # Scrape at http://127.0.0.1:8080/metrics
  otlp_endpoint: ""                # Optional, e.g. "http://otel-collector:4318"
  insecure: true
  sample_ratio: 1.0
```

The `/metrics` endpoint exposes request counts, latency histograms, prefix-cache hit ratios, total settled USD, upstream `429` rates, and live active concurrency deposits.

## Multi-Replica Cluster Mode (PostgreSQL + Redis)

Running multiple GemMux instances behind a load balancer? Switch `storage:` from SQLite to PostgreSQL (shared usage ledger + 55-day session affinity) and Redis (shared atomic concurrency & budget enforcement):

```yaml
storage:
  driver: "postgres"
  postgres_dsn: "${GEMMUX_POSTGRES_DSN}"
  redis_url: "${GEMMUX_REDIS_URL}"
  redis_key_prefix: "gemmux:"
  redis_lease_ttl_sec: 900
```

Tables are created automatically on first boot—no manual migration tool required.

## Managing Local Disk & Google Cloud Gemini platform (Vertex AI) GCS Storage

- Local temporary files under `files.temp_dir` are capped by `files.max_local_bytes` (default `20 GiB`). Once usage reaches 85%, GemMux automatically evicts the oldest local copies that have already been uploaded upstream.
- Active files staged to Google Cloud Storage (GCS) for Google Cloud Gemini platform (Vertex AI) are capped by `files.gcs_max_active_bytes` (default `50 GiB`) and actively deleted after `files.retention_hours` (`48` hours).
- Check storage usage and any missing GCS Lifecycle rules anytime in the [Web Console](/management/web-console) under **Live & Files**.
