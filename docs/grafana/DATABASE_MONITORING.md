# PostgreSQL Database Monitoring Specification

**Document ID:** DOC-GRF-012  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Metrics & Exporters
- **`postgres_exporter` + `pg_stat_statements`:** Monitors database uptime (`pg_up`), active vs idle connections, PgBouncer pool wait queue, TPS (commits/rollbacks), P95 query latency, top slow queries, lock waits, deadlocks, buffer cache hit ratio (`> 99%` target), index vs sequential scans, table/DB size growth, WAL generation rate, streaming replication lag (bytes & seconds), long-running transactions (`> 30s`), and last verified backup timestamp.
- **Privacy Guard:** `pg_stat_statements` normalized queries (parameterized `$1, $2`) are visible only to DBA/System Admin roles—no literal customer/financial payload values are logged.
