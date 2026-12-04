# Grafana Dashboard SQL & PromQL Query Reference

**Document ID:** DOC-GRF-005  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Business SQL Queries (Reconciled to 100-Laptop Scenario)

### 1.1 Inventory On-Hand, Reserved & Available (No Cross-Unit Mixing)
```sql
SELECT
  item_number,
  item_name,
  uom_code,
  warehouse_name,
  on_hand_quantity,
  reserved_quantity,
  available_quantity,
  inventory_value
FROM reporting.v_inventory_balance
WHERE tenant_id = $tenant_id::uuid
  AND company_id = $company_id::uuid
ORDER BY item_number, warehouse_name;
-- Laptop scenario after shipment: on_hand=80, reserved=0, available=80, value=1600000.0000
```

### 1.2 Recognized Revenue, COGS, Gross Profit & Tax Summary
```sql
SELECT
  COALESCE(SUM(CASE WHEN account_category = 'sales_revenue' THEN credit_base_amount - debit_base_amount ELSE 0 END), 0) AS sales_revenue,
  COALESCE(SUM(CASE WHEN account_category = 'cogs' THEN debit_base_amount - credit_base_amount ELSE 0 END), 0) AS cogs,
  COALESCE(SUM(CASE WHEN account_category = 'sales_revenue' THEN credit_base_amount - debit_base_amount ELSE 0 END), 0)
  - COALESCE(SUM(CASE WHEN account_category = 'cogs' THEN debit_base_amount - credit_base_amount ELSE 0 END), 0) AS gross_profit
FROM reporting.v_trial_balance
WHERE tenant_id = $tenant_id::uuid
  AND company_id = $company_id::uuid
  AND posting_date BETWEEN $__timeFrom()::date AND $__timeTo()::date;
-- Laptop scenario: sales_revenue=600000, cogs=400000, gross_profit=200000
```

### 1.3 Historical Customer Ageing As-Of Reporting Date
```sql
SELECT
  customer_number,
  customer_name,
  SUM(CASE WHEN days_overdue <= 0 THEN as_of_remaining ELSE 0 END) AS not_due,
  SUM(CASE WHEN days_overdue BETWEEN 1 AND 30 THEN as_of_remaining ELSE 0 END) AS bucket_1_30,
  SUM(CASE WHEN days_overdue BETWEEN 31 AND 60 THEN as_of_remaining ELSE 0 END) AS bucket_31_60,
  SUM(CASE WHEN days_overdue BETWEEN 61 AND 90 THEN as_of_remaining ELSE 0 END) AS bucket_61_90,
  SUM(CASE WHEN days_overdue BETWEEN 91 AND 120 THEN as_of_remaining ELSE 0 END) AS bucket_91_120,
  SUM(CASE WHEN days_overdue > 120 THEN as_of_remaining ELSE 0 END) AS bucket_gt_120
FROM reporting.v_customer_ageing_as_of($company_id::uuid, $__timeTo()::date)
GROUP BY customer_number, customer_name;
```

### 1.4 Transaction Integrity Check Query
```sql
SELECT check_name, check_status, company_id, difference_amount_or_count, severity, last_validated_at
FROM reporting.v_transaction_integrity
WHERE tenant_id = $tenant_id::uuid
ORDER BY severity DESC, check_name;
```

---

## 2. Technical PromQL Queries (Safe Cardinality — Route Templates Only)

- **HTTP Request Rate (RPS):** `sum(rate(http_requests_total[1m])) by (instance)`
- **HTTP 5xx Error Rate %:** `(sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))) * 100`
- **API P95 Latency by Route:** `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route))`
- **BullMQ Backlog Age:** `max(bullmq_oldest_waiting_job_age_seconds) by (queue)`
- **PostgreSQL Connection Pool Saturation %:** `(pg_stat_activity_count{state="active"} / pg_settings_max_connections) * 100`
