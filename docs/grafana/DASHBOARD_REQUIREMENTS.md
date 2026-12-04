# Grafana Dashboard Functional & Non-Functional Requirements

**Document ID:** DOC-GRF-002  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Core Dashboard Requirements
- **Zero Hardcoded Data:** Every panel executes live SQL against `reporting.*`, PromQL against Prometheus, LogQL against Loki, or TraceQL against Tempo.
- **Common Variables & Filters:** `tenant_id`, `company_id`, `branch_id`, `department_id`, `business_unit_id`, `team_id`, `user_id`, `financial_year_id`, `period_id`, `$__timeFilter`, `customer_id`, `vendor_id`, `item_id`, `category_id`, `warehouse_id`, `currency`, `status`, `approval_status`, `posting_status`.
- **Standard 5-Row Layout:** Row 1 KPI Stats → Row 2 Trend Charts → Row 3 Category/Status Breakdown → Row 4 Detailed Drill-Down Tables (with deep links to `/app/<module>/<id>`) → Row 5 Exceptions & Integrity Alerts.
- **Semantic Color Palette:** Green (Healthy), Orange (Warning), Red (Critical/Error), Blue (Informational), Grey (Inactive/Stale).
- **Accounting Truth Rule:** Recognized Revenue/COGS/Profit come **exclusively** from posted `gl_entries`, never from unposted orders or won opportunities.
- **Security Rule:** Filters are convenience controls, **never** authorization boundaries. Access enforcement happens via isolated Grafana Orgs/Data Sources + DB roles + authenticated Node.js Reporting API for fine-grained record security.
- **Performance Guard:** Reporting queries enforce `statement_timeout = '10s'`, use indexed views or scheduled Materialized Views (`mv_*`), and display data freshness / replica lag timestamps.
