---
title: "Stateful Affinity & Isolation"
description: "How GemMux's 55-day sharded Memory-LRU + SQLite WAL affinity engine routes Interactions, background Deep Research jobs, and thoughtSignatures safely."
---

# Stateful Affinity & Isolation

Modern Google Gemini workflows are deeply stateful: Interactions Paid Tier retains server-side conversation history for **55 days**, Deep Research (`deep-research-preview-04-2026`) executes asynchronously with `background: true`, and Context Caches, Batches, Agents, Voices, and FileSearchStores are strictly scoped to the Google Cloud Project or AI Studio Project that created them.

## Dual-Layer Affinity Store (`internal/affinity`)

- **Read Path (Zero DB Blocking)**: Every lookup hits a sharded in-memory LRU cache (`O(1)`, sub-microsecond latency).
- **Write Path (Durable SQLite WAL)**:
  - Standard stateful resources (`interactions`, `cachedContents`, `batches`, `voices`, `agents`, `environments`, `fileSearchStores`) enqueue batched asynchronous writes into `resource_affinity` (55-day retention) and pre-warm hot entries on restart.
  - **`background: true` Jobs (Synchronous WAL Commit)**: When a client creates an asynchronous Deep Research or background Managed Agent task, GemMux commits the `(interaction_id -> channel_id, key_id, project_id, backend_family)` mapping **synchronously to SQLite WAL** before returning the response. Even if the gateway restarts one second later, polling `GET /v1beta/interactions/{id}`, cancelling via `POST .../cancel` (or `:cancel`), or deleting via `DELETE /v1beta/interactions/{id}` routes straight back to the exact owning backend.

## Covered Stateful Resources & Sub-Routes

| Resource Pattern | Pinning Scope | Supported Verbs |
| :--- | :--- | :--- |
| `/v1beta/interactions/{id}` + `/cancel` / `:cancel` | Originating Project + Channel | `GET`, `POST`, `DELETE` |
| `previous_interaction_id` & `previous_response_id` | Originating Project + Backend Family | `POST` |
| `/v1beta/cachedContents/{id}` | Originating Project | `GET`, `PATCH`, `DELETE` |
| `/v1beta/batches/{id}` | Originating Project | `GET`, `POST`, `DELETE` |
| `/v1beta/voices/{id}`, `/v1beta/agents/{id}`, `/v1beta/environments/{id}`, `/v1beta/fileSearchStores/{id}` | Originating Project | `GET`, `POST`, `PATCH`, `DELETE` |

## `thoughtSignature` Cross-Family Isolation

Google AI Studio and Google Cloud Vertex AI encrypt `thoughtSignature` tokens with incompatible key domains. Forwarding a payload carrying an AI Studio `thoughtSignature` to a Vertex AI channel (or vice versa) causes immediate upstream `400 INVALID_ARGUMENT` failures.

GemMux's scheduler enforces two hard safety invariants:
1. **Strict Project Pin**: Any request referencing `previous_interaction_id` or a stateful resource ID only retries within keys belonging to the exact originating `project_id`.
2. **Strict Family Pin (`AI Studio <-> Vertex AI` Forbidden)**: Any request carrying `thoughtSignature` blocks cross-family failover completely; if no healthy key remains in the originating backend family, GemMux fails fast with a clear upstream error instead of silently corrupting the conversation state.
