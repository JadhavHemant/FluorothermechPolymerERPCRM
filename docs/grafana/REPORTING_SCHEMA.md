# PostgreSQL Reporting Schema (`reporting.*`) & Reconciliation Views

**Document ID:** DOC-GRF-006  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Schema Design Principles
- Dedicated PostgreSQL schema `CREATE SCHEMA IF NOT EXISTS reporting;`
- **Normal Views (`v_*`):** Real-time operational & financial views directly over authoritative `gl_entries`, `stock_movements`, `inventory_cost_layers`, `customer_ledger_entries`, and `vendor_ledger_entries` (never creating duplicate mutable reporting tables).
- **Materialized Views (`mv_*`):** Used only for heavy historical period aggregates (e.g., `mv_monthly_sales_cube`, `mv_inventory_ageing_snapshot`), refreshed via BullMQ cron + logged in `reporting.mv_refresh_log` with `last_refreshed_at` displayed in Grafana.

---

## 2. Complete Reporting View Inventory (29+ Views)

| View Name | Purpose & Authoritative Sources |
| :--- | :--- |
| `reporting.v_crm_lead_summary` | Lead counts, sources, ratings, qualification conversion (`leads`) |
| `reporting.v_crm_opportunity_pipeline` | Stage funnel, open/won/lost, weighted pipeline (`opportunities`) |
| `reporting.v_crm_salesperson_performance` | Owner win rate, cycle duration, actual vs estimated (`opportunities`, `users`) |
| `reporting.v_sales_summary` | Quotes, orders, shipments, invoices without join multiplication (`sales_*` aggregated at doc level) |
| `reporting.v_sales_order_fulfillment` | Ordered vs reserved vs shipped vs invoiced remaining quantities (`sales_order_lines`) |
| `reporting.v_sales_profitability` | Posted Revenue vs FIFO COGS vs Credit Notes (`gl_entries`, `sales_invoices`, `sales_credit_notes`) |
| `reporting.v_purchase_summary` | Requisitions, RFQs, POs, GRN, Purchase Invoices (`purchase_*`) |
| `reporting.v_purchase_order_status` | Ordered vs received vs invoiced vs GRNI accrual (`purchase_order_lines`) |
| `reporting.v_vendor_performance` | Expected vs actual receipt dates, rejection rate, price variance (`purchase_receipts`, `purchase_invoice_receipt_matches`) |
| `reporting.v_inventory_balance` | On-hand, active reserved, available, valuation (`inventory_balances`, `stock_reservations`, `inventory_cost_layers`) |
| `reporting.v_inventory_valuation` | Layer-by-layer remaining qty & value (`inventory_cost_layers`, `items`, `warehouses`) |
| `reporting.v_inventory_movements` | Full audit trail of `stock_movements` with source document refs |
| `reporting.v_inventory_ageing` | Age buckets of remaining FIFO cost layers (`inventory_cost_layers`) |
| `reporting.v_warehouse_performance` | Putaway/pick/ship/transfer/cycle count throughput (`warehouse_*`, `transfer_orders`) |
| `reporting.v_trial_balance` | Account-level debits, credits, net balances by period (`gl_accounts`, `gl_entries`) |
| `reporting.v_profit_and_loss` | Revenue, COGS, Expenses grouped by fiscal period (`gl_entries`) |
| `reporting.v_balance_sheet` | Cumulative Assets, Liabilities, Equity including opening balances (`gl_entries`) |
| `reporting.v_customer_ageing` & `v_customer_ageing_as_of(company, date)` | Open AR & date-accurate historical ageing (`customer_ledger_entries`, `customer_payment_applications`) |
| `reporting.v_vendor_ageing` & `v_vendor_ageing_as_of(company, date)` | Open AP & date-accurate historical ageing (`vendor_ledger_entries`, `vendor_payment_applications`) |
| `reporting.v_bank_reconciliation` | Bank GL vs matched/unmatched statement lines (`bank_accounts`, `bank_ledger_entries`, `bank_statement_lines`) |
| `reporting.v_budget_utilization` | Approved vs Active Commitments vs Actuals (`budgets`, `budget_commitments`, `budget_actual_entries`) |
| `reporting.v_project_profitability` | Project budget, billed revenue, actual GL/inventory costs (`projects`, `project_cost_entries`) |
| `reporting.v_production_performance` | Planned vs actual qty, WIP, scrap, variances (`production_orders`, `production_outputs`) |
| `reporting.v_fixed_asset_summary` | Acquisition cost, accumulated depreciation, NBV (`fixed_assets`, `asset_ledger_entries`) |
| `reporting.v_case_summary` | Open/resolved/escalated cases by queue & priority (`cases`, `queues`) |
| `reporting.v_sla_performance` | First-response & resolution SLA compliance (`sla_kpi_instances`) |
| `reporting.v_approval_summary` | Pending/overdue approvals & turnaround (`approval_instances`, `approval_actions`) |
| `reporting.v_sync_performance` | Device sync lag, outbox failures, conflicts (`registered_devices`, `sync_operations`, `sync_conflicts`) |
| `reporting.v_transaction_integrity` | **Mandatory 16-point reconciliation & integrity audit view** (expected difference = `0`) |

---

## 3. `reporting.v_transaction_integrity` Core Checks
Checks implemented via `UNION ALL` in `reporting.v_transaction_integrity`:
1. Unbalanced `posting_transactions` (`SUM(debit_base) <> SUM(credit_base)`).
2. Duplicate `posting_transactions` for the same `(source_document_type, source_document_id)` active without reversal.
3. Duplicate `stock_movements` for same line/action.
4. `inventory_balances.on_hand_quantity <> SUM(stock_movements.signed_quantity)`.
5. `SUM(inventory_cost_layers.remaining_value) <> GL Inventory Control Account balance`.
6. `SUM(customer_ledger_entries.remaining_amount) <> GL Accounts Receivable Control balance`.
7. `SUM(vendor_ledger_entries.remaining_amount) <> GL Accounts Payable Control balance`.
8. `SUM(bank_ledger_entries.signed_amount) <> GL Bank Account balances`.
9. Sales/Purchase order line `shipped/received > ordered`.
10. Orphaned lines, invalid status transitions, stuck pending/failed `domain_events` (> 15 min), and failed `sync_operations`.
