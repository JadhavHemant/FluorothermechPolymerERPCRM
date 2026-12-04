# Grafana Dashboard KPI Dictionary & Exact Calculation Formulas

**Document ID:** DOC-GRF-004  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Business KPI Definitions

| KPI Name | Module | Exact Formula | Unit | Source Tables / Views |
| :--- | :--- | :--- | :--- | :--- |
| **Lead Conversion Rate** | CRM | `(COUNT(leads WHERE status='qualified') / NULLIF(COUNT(leads WHERE status IN ('qualified','disqualified')), 0)) * 100` *(or total cohort leads in period)* | `%` | `reporting.v_crm_lead_summary` |
| **Opportunity Win Rate** | CRM | `(COUNT(opportunities WHERE status='won') / NULLIF(COUNT(opportunities WHERE status IN ('won','lost')), 0)) * 100` | `%` | `reporting.v_crm_opportunity_pipeline` |
| **Weighted Pipeline** | CRM | `SUM(estimated_revenue * (probability / 100.0)) WHERE status='open'` | Currency | `reporting.v_crm_opportunity_pipeline` |
| **Recognized Sales Revenue** | Sales / Fin | `SUM(gl.credit_base_amount - gl.debit_base_amount)` for `gl_accounts.account_category = 'sales_revenue'` | Currency | `gl_entries`, `gl_accounts` |
| **Cost of Goods Sold (COGS)** | Sales / Fin | `SUM(gl.debit_base_amount - gl.credit_base_amount)` for `gl_accounts.account_category = 'cogs'` | Currency | `gl_entries`, `gl_accounts` |
| **Gross Profit & Margin %** | Sales / Fin | `GP = Recognized Revenue - COGS`; `GP% = (GP / NULLIF(Recognized Revenue, 0)) * 100` | Currency / `%` | `reporting.v_sales_profitability` |
| **On-Hand Stock** | Inventory | `SUM(stock_movements.signed_quantity)` up to selected date *(grouped by compatible `base_unit_id`)* | Base UoM | `reporting.v_inventory_movements` |
| **Available Stock** | Inventory | `Eligible On-Hand - SUM(stock_reservations.reserved_quantity - consumed_quantity WHERE status IN ('active','partially_consumed'))` | Base UoM | `reporting.v_inventory_balance` |
| **Inventory Valuation** | Inventory | `SUM(inventory_cost_layers.remaining_value)` *(reconciled to GL Inventory Asset)* | Currency | `reporting.v_inventory_valuation` |
| **AR / AP Ageing Buckets** | AR / AP | As-of date: `original_amount - SUM(applied_amount WHERE application_date <= $as_of_date)`; bucketed by `($as_of_date - due_date)`: `Not Due`, `1-30`, `31-60`, `61-90`, `91-120`, `>120` | Currency | `reporting.v_customer_ageing`, `v_vendor_ageing` |
| **Days Sales Outstanding (DSO)** | AR | `(Ending AR / NULLIF(Period Credit Sales, 0)) * DaysInPeriod` | Days | `customer_ledger_entries`, `sales_invoices` |
| **Available Budget** | Budgets | `Approved Budget - Active Commitments - Actual Expenses` *(converted PO lines excluded from active commitments)* | Currency | `reporting.v_budget_utilization` |
| **SLA Compliance %** | Service | `(COUNT(sla_kpi_instances WHERE status='succeeded') / NULLIF(COUNT(WHERE status IN ('succeeded','noncompliant')), 0)) * 100` | `%` | `reporting.v_sla_performance` |
| **API P95 / P99 Latency** | APM | `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route))` | Seconds / ms | Prometheus `http_request_duration_seconds` |
