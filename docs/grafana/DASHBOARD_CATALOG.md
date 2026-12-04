# Grafana Dashboard Catalog (26 Provisioned Folders)

**Document ID:** DOC-GRF-003  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## Complete Folder, Dashboard & UID Registry

| # | Grafana Folder | Dashboard Title | UID | Primary Data Source | Refresh |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `Executive Management` | Consolidated Executive Overview | `exec-overview` | `PG-Reporting` (`v_trial_balance`, `v_profit_and_loss`, `v_sales_summary`) | 5m |
| 2 | `CRM` | Lead & Opportunity Pipeline | `crm-pipeline` | `PG-Reporting` (`v_crm_lead_summary`, `v_crm_opportunity_pipeline`, `v_crm_salesperson_performance`) | 1m |
| 3 | `Sales` | Order-to-Cash & Margin Analytics | `sales-otc` | `PG-Reporting` (`v_sales_summary`, `v_sales_order_fulfillment`, `v_sales_profitability`) | 1m |
| 4 | `Purchase` | Procure-to-Pay & Vendor Performance | `purchase-ptp` | `PG-Reporting` (`v_purchase_summary`, `v_purchase_order_status`, `v_vendor_performance`) | 1m |
| 5 | `Inventory` | Stock Ledger, FIFO Valuation & Ageing | `inv-valuation` | `PG-Reporting` (`v_inventory_balance`, `v_inventory_valuation`, `v_inventory_movements`, `v_inventory_ageing`) | 30s |
| 6 | `Warehouse` | WMS Operations, Transfers & Counts | `wms-ops` | `PG-Reporting` (`v_warehouse_performance`) | 30s |
| 7 | `Finance` | General Ledger, P&L, Balance Sheet | `fin-gl` | `PG-Reporting` (`v_trial_balance`, `v_profit_and_loss`, `v_balance_sheet`) | 5m |
| 8 | `Accounts Receivable` | AR Ageing, DSO & Collections | `fin-ar` | `PG-Reporting` (`v_customer_ageing`) | 1m |
| 9 | `Accounts Payable` | AP Ageing, DPO & Payment Schedule | `fin-ap` | `PG-Reporting` (`v_vendor_ageing`) | 1m |
| 10 | `Banking` | Cash Flow & Bank Reconciliation | `fin-bank` | `PG-Reporting` (`v_bank_reconciliation`) | 1m |
| 11 | `Manufacturing` | Production Orders, WIP & Scrap | `mfg-prod` | `PG-Reporting` (`v_production_performance`) | 1m |
| 12 | `Fixed Assets` | Asset Register, Depreciation & NBV | `fa-summary` | `PG-Reporting` (`v_fixed_asset_summary`) | 15m |
| 13 | `Budget Management` | Budget vs Commitments vs Actuals | `bud-util` | `PG-Reporting` (`v_budget_utilization`) | 5m |
| 14 | `Projects` | Project Costing & Profitability | `prj-profit` | `PG-Reporting` (`v_project_profitability`) | 5m |
| 15 | `Human Resources` | Headcount, Leave & Expenses (Restricted) | `hr-ops` | `PG-Reporting-HR` (restricted role) | 5m |
| 16 | `Customer Service` | Cases, Queues & Business-Calendar SLAs | `cs-sla` | `PG-Reporting` (`v_case_summary`, `v_sla_performance`) | 30s |
| 17 | `Approval Management` | Approval Turnaround & Bottlenecks | `apr-ops` | `PG-Reporting` (`v_approval_summary`) | 30s |
| 18 | `Workflow Automation` | Workflow Executions & Failures | `wfl-ops` | `PG-Reporting` (`workflow_execution_logs`) + Prometheus | 30s |
| 19 | `Offline Synchronization` | Outbox Sync, Conflicts & Device Freshness | `sync-ops` | `PG-Reporting` (`v_sync_performance`) + Prometheus | 30s |
| 20 | `Mobile Application Monitoring` | Android/iOS Usage, Crashes & Versions | `mob-telemetry` | Prometheus + Loki + `PG-Reporting` | 30s |
| 21 | `Application Performance` | Node.js API RED, Event Loop & Heap | `app-apm` | Prometheus + Tempo + Loki | 15s |
| 22 | `Database Monitoring` | PostgreSQL Connections, Locks & Lag | `db-pg` | Prometheus (`postgres_exporter`) | 15s |
| 23 | `Infrastructure and Load Balancing` | NGINX, Redis, BullMQ, Hosts & Containers | `infra-lb` | Prometheus (`nginx`, `redis`, `node`, `cadvisor`, `bullmq`) | 15s |
| 24 | `Security and Audit` | Auth, Failed Logins, SoD & Cross-Tenant Blocks | `sec-audit` | `PG-Reporting-Sec` + Loki + Prometheus | 30s |
| 25 | `System Administration` | Transaction Data Integrity & Reconciliation | `sys-integrity` | `PG-Reporting-Primary` (`v_transaction_integrity`) | 1m |
| 26 | *(Note: Folder 25/26 covers System Admin + Dedicated Transaction Integrity)* | Backup Status, Quotas & Tenant Health | `sys-admin` | Prometheus + `PG-Reporting` | 1m |
