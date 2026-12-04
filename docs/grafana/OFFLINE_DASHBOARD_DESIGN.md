# Offline Dashboard & Cached KPI Summary Design

**Document ID:** DOC-GRF-014  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Online vs. Offline Dashboard Behavior
Grafana OSS requires server connectivity and is **not** an offline engine. Therefore:
- **Online (Web & Mobile):** Users access role-authorized Grafana dashboards (Web) or native KPI screens backed by `/api/v1/reports/kpi-summary` (Mobile/Web).
- **Offline (Web IndexedDB & Mobile SQLite):**
  - During sync pull, the client caches a compact authorized `kpi_summary_snapshot` JSON (e.g., My Open Opportunities, Pending Approvals Count, Assigned Tasks, Warehouse Pick Count) with `fetched_at` timestamp.
  - When offline, UI renders cached cards under a prominent **`Offline — Cached Data (Last Updated: YYYY-MM-DD HH:mm)`** badge.
  - **Strict Guard:** Live financial balances, current bank cash, and real-time company-wide inventory valuation are **hidden or explicitly marked stale** while offline—never presented as live authoritative balances.
