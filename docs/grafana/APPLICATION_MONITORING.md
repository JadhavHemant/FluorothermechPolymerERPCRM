# Application, NGINX & BullMQ Monitoring Specification

**Document ID:** DOC-GRF-011  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Node.js API & Worker Instrumentation
- **Internal Endpoints:** `/health` (liveness), `/ready` (PG + Redis readiness), `/metrics` (Prometheus scrape — blocked at public NGINX ingress).
- **Label Cardinality Rule:** Always use Express normalized route templates (`req.route.path`, e.g., `/api/v1/sales-orders/:id/post`). Never emit raw URLs, `customer_id`, `invoice_id`, or `user_id` as Prometheus metric labels.
- **Metrics:** `http_requests_total`, `http_request_duration_seconds`, `http_requests_in_flight`, `nodejs_eventloop_lag_seconds`, `nodejs_heap_size_used_bytes`, `db_query_duration_seconds`, `bullmq_jobs_waiting`, `bullmq_jobs_active`, `bullmq_jobs_failed_total`, `bullmq_job_duration_seconds`, `bullmq_oldest_waiting_job_age_seconds`.
- **OpenTelemetry & Tempo:** Auto-instrument HTTP, Express, PostgreSQL (`pg`), Redis (`ioredis`), and BullMQ jobs propagating `traceparent` + `correlation_id` into Loki logs.
- **NGINX & Redis Exporters:** Track per-upstream request distribution (`api-1` vs `api-2`), upstream response time, 499/502/504 errors, Redis memory, evicted keys, and cache hit ratio.
