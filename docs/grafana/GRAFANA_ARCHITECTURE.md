# Grafana Enterprise Analytics, Monitoring & Observability Architecture

**Document ID:** DOC-GRF-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Observability & BI Stack (Zero Power BI)
- **Grafana OSS:** Centralized BI & Operations dashboards organized into 26 role-scoped folders, provisioned declaratively via YAML + versioned JSONs.
- **Business Data Source:** PostgreSQL Read Replica (or dedicated reporting pool) querying **only** `reporting.*` views & materialized views via restricted read-only roles (reconciliation checks requiring zero replica lag query Primary via a strict timeout-bounded role).
- **Metrics:** Prometheus scraping Node.js `/metrics` (`prom-client`), `postgres-exporter`, `redis-exporter`, `nginx-prometheus-exporter`, `node-exporter`, `cadvisor`, and `blackbox-exporter`.
- **Logs:** Grafana Alloy → Grafana Loki (structured JSON logs with `correlation_id`, PII/token-redacted).
- **Distributed Tracing:** OpenTelemetry JS SDK in Node.js API & BullMQ Workers → OTel Collector → Grafana Tempo (trace-to-logs & trace-to-metrics exemplars).

---

## 2. Existing Legacy Baseline vs. Target
`ERPCRMServer/` currently includes `middlewares/prometheusMetrics.js`, `prometheus.yml`, and 4 prototype JSONs (`erp-api-dashboard.json`, `crm-dashboard.json`, `inventory-dashboard.json`, `user-rbac-dashboard.json`) + `alerting_rules.yml`. Phase 13 expands this to the full 26-folder provisioned stack, `reporting.*` PostgreSQL schema, Loki, Tempo, OTel, Alloy, and all exporters.
