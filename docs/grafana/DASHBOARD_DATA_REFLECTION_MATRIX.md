# Grafana Dashboard Data Reflection Matrix

**Document ID:** DOC-GRF-007  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. End-to-End Transaction → View → Dashboard Mapping

| Operational / Technical Event | Committed Source Tables / Metrics | Reporting Views Updated | Grafana Dashboards Updated | Freshness Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Lead Qualified** | `leads`, `accounts`, `contacts`, `opportunities` | `v_crm_lead_summary`, `v_crm_opportunity_pipeline` | CRM, Executive | Live SQL view (30–60s poll) |
| **Sales Order Confirmed + Reserved** | `sales_orders`, `sales_order_lines`, `stock_reservations`, `inventory_balances` | `v_sales_order_fulfillment`, `v_inventory_balance` | Sales, Inventory, Warehouse | Live SQL view (zero revenue recognized) |
| **Goods Receipt Posted** | `purchase_receipts`, `stock_movements`, `inventory_cost_layers`, `gl_entries` | `v_inventory_balance`, `v_inventory_valuation`, `v_purchase_order_status`, `v_trial_balance` | Purchase, Inventory, Warehouse, Finance | Live SQL view |
| **Purchase Invoice Posted** | `purchase_invoices`, `vendor_ledger_entries`, `tax_ledger_entries`, `gl_entries` | `v_purchase_summary`, `v_vendor_ageing`, `v_budget_utilization`, `v_trial_balance` | Purchase, AP, Budgets, Finance | Live SQL view |
| **Sales Shipment Posted** | `sales_shipments`, `stock_movements`, `inventory_cost_allocations`, `gl_entries` | `v_inventory_balance`, `v_sales_order_fulfillment`, `v_sales_profitability` | Sales, Warehouse, Inventory, Finance | Live SQL view |
| **Sales Invoice Posted** | `sales_invoices`, `customer_ledger_entries`, `tax_ledger_entries`, `gl_entries` | `v_sales_summary`, `v_sales_profitability`, `v_customer_ageing`, `v_profit_and_loss` | Sales, AR, Finance, Executive | Live SQL view (no duplicate stock drop) |
| **Customer / Vendor Payment** | `customer_payments`/`vendor_payments`, `*_payment_applications`, `bank_ledger_entries`, `gl_entries` | `v_customer_ageing`, `v_vendor_ageing`, `v_bank_reconciliation` | AR, AP, Banking, Executive | Live SQL view |
| **Approval / Case / Sync Event** | `approval_actions`, `sla_kpi_instances`, `sync_operations` | `v_approval_summary`, `v_sla_performance`, `v_sync_performance` | Approvals, Customer Service, Offline Sync | Live SQL view + Prom metrics |
| **API Error / Instance Down** | `prom-client` counters, Loki JSON logs, Blackbox probe | — | APM, Infrastructure, Security | Prometheus 15s scrape |

**Freshness Policy:** Dashboards never read uncommitted transactions (`READ COMMITTED` snapshot) and always display `Data Freshness / Replica Lag` & `MV Last Refreshed` panels.
