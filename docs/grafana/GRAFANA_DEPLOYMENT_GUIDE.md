# Grafana & Observability Stack Deployment Guide

**Document ID:** DOC-GRF-016  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Deployment Checklist
1. **PostgreSQL Reporting Setup:** Run `database/reporting/` migrations to create `reporting` schema, views, materialized views, indexes, and restricted `role_grafana_*` read-only users (passwords injected via environment secrets).
2. **Docker Compose Monitoring Profile:** Start `prometheus`, `loki`, `tempo`, `otel-collector`, `alloy`, `postgres-exporter`, `redis-exporter`, `nginx-exporter`, `node-exporter`, `cadvisor`, `blackbox-exporter`, and `grafana` with persistent named volumes and configured retention (`Prometheus: 30d`, `Loki: 30d`, `Tempo: 14d`).
3. **Network Security:** Bind Prometheus (`9090`), Loki (`3100`), Tempo (`3200`), and Exporters to internal Docker/K8s network only—never expose `/metrics` or monitoring ports directly to the public internet. Expose Grafana behind NGINX TLS + SSO/Auth Proxy.
4. **Post-Deploy Verification:** Verify all 6 provisioned datasources pass health check, all 26 folders load without JSON errors, `reporting.v_transaction_integrity` returns `0` errors, and test alert contact point fires cleanly.
