# Grafana Dashboard & Observability Test Cases

**Document ID:** DOC-GRF-015  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Functional, Reconciliation, Security & Infrastructure Tests

| Test ID | Scope | Test Procedure & Expected Result |
| :--- | :--- | :--- |
| `TC-GRF-001` | **100-Laptop E2E Reconciliation** | Seed & execute 100-Laptop / 20-Laptop scenario → Query Grafana PostgreSQL panels & `reporting.v_*` → Assert Inventory=`80` units / `₹16,00,000`, Revenue=`₹6,00,000`, COGS=`₹4,00,000`, GP=`₹2,00,000`, Input Tax=`₹3,60,000`, Output Tax=`₹1,08,000`, AR/AP=`0`, `v_transaction_integrity` errors=`0`. |
| `TC-GRF-002` | **No Premature Revenue** | Confirm SO & Win Opportunity without posting Invoice → Assert Finance/Sales Recognized Revenue panel remains `0` while Pipeline & Reserved Stock update. |
| `TC-GRF-003` | **Historical Ageing Accuracy** | Post invoice + partial payment on Day 1, full payment on Day 10 → Query `v_customer_ageing_as_of` for Day 5 → Assert partial balance appears accurately in Day 5 bucket. |
| `TC-GRF-004` | **Tenant & Role Isolation** | Attempt to query Tenant B `tenant_id` using Tenant A Grafana datasource/user or edit URL query variable → Assert DB role/org blocks cross-tenant rows (`0` rows / `403`). |
| `TC-GRF-005` | **HR & Bank Masking** | Verify non-HR Grafana role cannot access HR folder or query HR tables; verify bank account numbers remain masked. |
| `TC-GRF-006` | **Alert Firing & NoData** | Stop `api-2` container → Assert `ApiInstanceDown` alert transitions `Normal → Pending → Firing` within 2m and dispatches webhook/email; restart → resolves. |
| `TC-GRF-007` | **Load Balancing Telemetry** | Send 500 concurrent requests via NGINX → Assert Grafana NGINX/APM panels show traffic balanced across `api-1` and `api-2`. |
| `TC-GRF-008` | **Offline Mobile/Web KPI** | Disconnect network → Open Dashboard screen → Assert `Offline — Cached Data` timestamp shown and live-only financial tiles disabled. |
