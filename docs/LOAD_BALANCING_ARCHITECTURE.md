# Enterprise CRM + ERP Platform — Load Balancing & Horizontal Scalability Architecture

**Document ID:** DOC-LB-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Topology Overview

```text
Web / Mobile / Portal Clients
  │ (HTTPS / WSS)
  ▼
NGINX Reverse Proxy & Load Balancer (TLS, HTTP/2, Rate Limiting, Health Checks)
  ├──► Node.js API Instance 1 (Stateless Express + Socket.IO + /health + /ready + /metrics)
  ├──► Node.js API Instance 2 (Stateless Express + Socket.IO + /health + /ready + /metrics)
  └──► Node.js API Instance N
         │
         ├──► Redis Cluster / Sentinel (Perm Cache, Sessions, Socket.IO Adapter, BullMQ)
         ├──► PgBouncer (Transaction Pooling) ──► PostgreSQL Primary (Authoritative Writes & Critical Reads)
         │                                    └──► PostgreSQL Read Replica (Reporting / Grafana / Heavy Reads)
         └──► BullMQ Worker Containers (Outbox, Mail, PDF, SLA, Workflows, Sync, Imports/Exports)
```

---

## 2. Stateless API & NGINX Routing Rules
- **Zero In-Memory Session Affinity Dependency:** JWTs are stateless; session revocation, permission caches, and Socket.IO pub/sub live in Redis (`@socket.io/redis-adapter`).
- **NGINX Upstream Strategy:** `least_conn` with `max_fails=3 fail_timeout=15s`; `/socket.io/` uses `ip_hash` only if long-polling transport fallback is active (WebSocket upgrade passes directly).
- **Timeouts & Limits:** `proxy_connect_timeout 5s`, `proxy_read_timeout 60s`, `client_max_body_size 25m` (large attachments upload directly to S3 via pre-signed URLs).
- **Graceful Shutdown:** On `SIGTERM`, API stops accepting new connections, returns `503` on `/ready`, drains active DB transactions (up to 25s), closes PG/Redis pools, and exits `0`.

---

## 3. PostgreSQL Scaling & Concurrency Controls
- **Primary vs. Replica Routing:** All financial postings, stock reservations/movements, approvals, security updates, and immediate post-write reads route **exclusively to PostgreSQL Primary**. Read replicas serve Grafana analytical views and historical searches (displaying replication lag).
- **Concurrency Guarantees:** Deterministic `FOR UPDATE` lock ordering `(item_id, warehouse_id)`, `number_sequences` row locks, `Idempotency-Key` unique constraints, `version` optimistic concurrency checks, and bounded deadlock retry (3x exponential jitter).
- **Capacity Governance:** Concurrent user capacity (100 / 500 / 1000+) is **never assumed or hardcoded**—it must be verified via k6 load tests against target hardware.
