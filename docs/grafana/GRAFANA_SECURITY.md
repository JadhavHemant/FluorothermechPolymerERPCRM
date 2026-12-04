# Grafana Security, Tenant Isolation & Web Integration Design

**Document ID:** DOC-GRF-008  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Security Boundary Model (Grafana OSS)
Grafana dashboard template variables and folder permissions **do not** enforce row-level security against a shared PostgreSQL datasource. Therefore:
1. **Restricted PostgreSQL Reporting Roles:**
   - `role_grafana_exec`: `SELECT` on `reporting.v_*` excluding HR PII and raw audit logs.
   - `role_grafana_hr`: `SELECT` on HR views only (granted solely to HR Grafana datasource/folder).
   - `role_grafana_sec`: `SELECT` on Security/Audit views only.
   - `role_grafana_integrity`: `SELECT` on `reporting.v_transaction_integrity` (Primary DB).
   - **Zero** `INSERT/UPDATE/DELETE/DDL` or superuser privileges.
2. **Multi-Tenant Isolation in Grafana OSS:**
   - Dedicated Grafana Organization per Tenant (with Tenant-scoped PostgreSQL role + `SET ROLE` / RLS policy) OR dedicated per-tenant deployment; **never** expose cross-tenant data via URL query param edits.
3. **Fine-Grained CRM Record Security:**
   - Record-level CRM dashboards requiring `Own` / `Team` / `BU & Descendants` / `Record Share` scopes execute through the authenticated Node.js Reporting API (`/api/v1/reports/*` using `AuthorizationEngine`), surfaced in React Web & Mobile rather than raw SQL in Grafana OSS.

---

## 2. React Web Application Integration
- **Navigation:** `Dashboards` hub categorized into Executive, CRM, Sales, Purchase, Inventory, Finance, Operations, Technical Monitoring.
- **Zero Exposed Secrets & Zero Anonymous Access:** Service account tokens are never shipped in React bundles; Grafana anonymous auth stays `false`.
- **Authenticated Access:** Uses SSO/OIDC or authenticated reverse-proxy gateway (`auth.proxy` / signed short-lived session via NGINX) with fallback to authenticated Grafana links if frame embedding (`X-Frame-Options` / CSP) is restricted in a deployment.
