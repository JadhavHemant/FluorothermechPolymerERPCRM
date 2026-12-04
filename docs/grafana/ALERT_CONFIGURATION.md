# Grafana Alerting Configuration & Threshold Policies

**Document ID:** DOC-GRF-010  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Alerting Principles
- **Zero Template Variables in Alert Queries:** Every alert uses explicit static/label-grouped queries.
- **Explicit No Data & Error Handling:** Critical infrastructure/DB/unbalanced-GL alerts treat `ExecErrState=Alerting` and `NoDataState=Alerting` (for heartbeat/up checks) or `NoDataState=OK` (for zero-error counters).
- **Anti-Flooding:** Group by `(alertname, tenant_id, company_id, severity)` with `group_wait: 30s`, `group_interval: 5m`, `repeat_interval: 4h`.
- **Contact Points:** Email (SMTP), Microsoft Teams, Slack, and signed Webhook.

---

## 2. Configurable Alert Threshold Matrix

| Alert Name | Category | Warning Threshold | Critical Threshold | Source |
| :--- | :--- | :--- | :--- | :--- |
| `ServerCpuHigh` | Infrastructure | `> 75%` for 5m | `> 90%` for 3m | Node / cAdvisor |
| `MemoryUsageHigh` | Infrastructure | `> 80%` for 5m | `> 95%` for 2m | Node / cAdvisor |
| `DiskUsageHigh` | Infrastructure | `> 80%` for 10m | `> 90%` for 5m | Node Exporter |
| `ApiInstanceDown` | Technical | — | `up{job="erp-api"} == 0` for 1m | Prometheus / Blackbox |
| `ApiP95LatencyHigh` | Technical | `> 500ms` for 3m | `> 2000ms` for 2m | Prometheus Histogram |
| `Http5xxRateHigh` | Technical | `> 1%` for 2m | `> 5%` for 1m | Prometheus Counter |
| `PostgresDown / PoolExhausted` | Database | Pool `> 75%` | Pool `> 90%` or `pg_up == 0` | Postgres Exporter |
| `PostgresReplicationLag` | Database | `> 5s` | `> 30s` | Postgres Exporter |
| `BullmqJobBacklog / Failed` | Workers | Waiting `> 500` | Failed rate `> 5%` or oldest `> 15m` | Worker Metrics |
| `OfflineSyncFailureRate` | Sync | `> 2%` for 5m | `> 5%` for 5m | API / Sync Metrics |
| `BackupOverdue` | DR | Age `> 26h` | Age `> 48h` | Backup Exporter |
| `UnbalancedAccountingEntries` | Integrity | — | `> 0` rows | `v_transaction_integrity` |
| `InventoryReconciliationDiff` | Integrity | — | `> 0` diff | `v_transaction_integrity` |
| `NegativeStockDetected` | Business | — | `on_hand < 0` (where disallowed) | `v_inventory_balance` |
| `InventoryBelowReorder` | Business | `available <= reorder_level` | `available <= 0` | `v_inventory_balance` |
| `CaseSlaBreach` | Business | Approaching (< 30m) | Breached | `v_sla_performance` |
| `BudgetThresholdExceeded` | Business | `> 80%` utilized | `> 100%` utilized | `v_budget_utilization` |
| `OverdueCustomerInvoices / PendingApprovals` | Business | `> configured days` | `> critical days` | `v_customer_ageing`, `v_approval_summary` |
