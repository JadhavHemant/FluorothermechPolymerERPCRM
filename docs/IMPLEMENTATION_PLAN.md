# Enterprise CRM + ERP Platform — Phased Implementation Plan, Risks & Assumptions

**Document ID:** DOC-PLAN-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Master 14-Stage Roadmap (Phase 0 – Phase 13)

| Phase | Title | Core Deliverables | Exit / Acceptance Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0** | **Workspace Audit & Monorepo Bridge** | Requirements, Architecture, DB Schema, ERDs, Matrices, Grafana Specs (this suite); workspace setup without breaking `ERPCRMServer`/`clientui` | Architecture & schema approved by user |
| **Phase 1** | **Foundation & Infrastructure** | Monorepo packages (`shared`, `validation`, `api-client`, `business-constants`), Sequelize + UUID schema baseline, Docker Compose (`api-1`, `api-2`, `worker`, `nginx`, `postgres`, `redis`, `minio`), Auth (JWT/MFA/Refresh Rotation), Basic Prometheus `/metrics`, `/health`, `/ready`, MUI Web Shell | Containers boot; auth & health tests pass |
| **Phase 2** | **Organization, Multi-Tenancy & Dynamic RBAC** | `tenants`, `companies`, `branches`, `departments`, `business_units`, `teams`, Dynamic RBAC/ABAC engine, Redis cache invalidation + Socket.IO push, Access Checker, SoD rules, Audit Engine | Cross-tenant & scope tests pass (`TC-SEC-*`) |
| **Phase 3** | **ERP Master Data & Finance Core** | Unified `accounts`/`customers`, `vendors`, `items`, `currencies`, `tax_groups/rates`, `number_sequences`, `gl_accounts`, `accounting_periods`, `FinancialPostingEngine`, `gl_entries` immutability triggers | Balanced GL, period lock & reversal tests pass |
| **Phase 4** | **CRM & Engagement** | `leads` qualification TX, `opportunities`, `activities`, `record_followers`, `My Working Opportunities`, BPF designer, Campaigns, Scoring, Customer 360 | `TC-CRM-*` acceptance suite passes |
| **Phase 5** | **Purchase & Dynamic Approval Engine** | `purchase_requisitions`, budget availability check, dynamic multi-level/edit-rerouting `ApprovalEngine`, RFQs, vendor quote evaluation, `purchase_orders` | `TC-PUR-001..004` + SoD approval tests pass |
| **Phase 6** | **Inventory & Warehouse Management** | `warehouses`, `bins`, immutable `stock_movements`, `stock_reservations` (`FOR UPDATE`), FIFO `inventory_cost_layers`, GRN (`Dr Inv / Cr GRNI`), 2-step Transfers, Adjustments, Cycle Counts | `TC-INV-*` + concurrency `8+8 on 10` test pass |
| **Phase 7** | **Sales & Order-to-Cash** | `sales_quotes`, `sales_orders`, `sales_shipments` (FIFO COGS), `sales_invoices` (AR/Rev/Tax), `sales_return_orders`, `sales_credit_notes`, CRM link | `TC-SLS-*` passes |
| **Phase 8** | **Financial Settlement, AR/AP & Banking** | `purchase_invoices` (3-way match), `customer/vendor_ledger_entries`, payments & applications, bank accounts & reconciliation, P&L, Balance Sheet, Trial Balance, **Mandatory 100-Laptop E2E Test** | `TC-E2E-LAPTOP-001` passes 100% |
| **Phase 9** | **Offline-First Web & React Native Mobile** | Dexie.js/PWA web offline, React Native JS Android & iOS apps + SQLite, Sync Outbox/Pull/Conflict UI, VisionCamera Barcode/QR, Biometrics | `TC-SYNC-*` & `TC-MOB-*` pass |
| **Phase 10** | **Advanced ERP & Low-Code Metadata** | Manufacturing/MRP/WIP, Fixed Assets, Budgets, Projects, HR/Expenses, Visual App/Table/Form/View/Rule/Solution Designer, Developer SDK/CLI | Manufacturing WIP & metadata publish tests pass |
| **Phase 11** | **Customer/Field Service, Portals & SaaS** | Cases, Queues, Business-Calendar SLAs, Field Service Work Orders, Customer/Vendor Portals, SaaS Super Admin & Licensing, DMS & Templates | SLA pause/resume & portal isolation tests pass |
| **Phase 12** | **Scaling, Load Testing, Security & DR** | k6 load benchmarks (`100/500/1000+` VUs), PgBouncer + Read Replicas, PITR Backup & Restore Drill, Security/DLP Audit, CI/CD & K8s manifests | Benchmarks recorded; DR drill verified |
| **Phase 13** | **Grafana Dashboards, Monitoring & Observability** | `reporting.*` PG views & MVs, 26 Grafana folders + JSONs, Loki, Tempo, OTel, Alloy, Exporters, Business & Technical Alerts, React/Mobile cached KPI integration | Reconciliation = 0 errors; Laptop KPIs verified |

---

## 2. Assumptions, Unresolved Requirements, Technical Risks & External Services

### 2.1 Explicit Assumptions
1. **Perpetual Inventory & FIFO Default:** Perpetual inventory accounting (`Dr Inventory / Cr GRNI` on receipt; `Dr COGS / Cr Inventory` on shipment) with FIFO as the Phase 1 costing engine, followed by Weighted Average and Standard Cost.
2. **Legacy Coexistence:** Existing `ERPCRMServer` and `clientui` stay runnable until modules are migrated and parity-verified into the v2 monorepo.
3. **Grafana OSS First:** Designed for Grafana OSS using isolated PostgreSQL roles/datasources and authenticated reporting APIs (no Enterprise license assumed).

### 2.2 Unresolved Decisions Requiring Stakeholder Sign-Off
1. **Target Country Localizations:** Specific GST/VAT statutory e-invoicing formats (e.g., India GST e-Invoice/IRN, EU VAT, US Sales Tax) and country-specific Payroll statutory rules.
2. **Minimum Supported Mobile OS Versions:** Exact Android API floor (proposed API 29 / Android 10) and iOS floor (proposed iOS 15.0).
3. **Production Capacity & RPO/RTO Targets:** Expected concurrent active users, peak TPS, and contracted RPO/RTO SLA tiers.
4. **Object Storage & Secret Manager Choice:** MinIO on-prem vs AWS S3; HashiCorp Vault / AWS Secrets Manager vs K8s Sealed Secrets.

### 2.3 Key Technical Risks & Mitigations
- **Legacy Schema Migration Risk:** Existing `ERPCRMServer` tables use `SERIAL` INTs and PascalCase with known risks (`Products.StockQuantity` drift, `pgCompat` issues). *Mitigation:* Clean v2 UUID schema + idempotent ETL migration scripts + automated reconciliation gates.
- **Offline Financial Drift Risk:** Users expecting offline invoice posting. *Mitigation:* Explicit UX separation (`Pending Sync Draft` vs `Posted`) and strict server-side validation on sync push.
- **iOS Build Environment Constraint:** Windows host (`E:\pro`) cannot compile or sign native Apple iOS binaries directly. *Mitigation:* Build/test Android locally and execute iOS Xcode builds/signing on a macOS CI runner or Mac build host.

### 2.4 Required External Services (Configuration Needed Later)
- Email Provider (SMTP / SES / SendGrid / M365 / Google Workspace), SMS/WhatsApp BSP (Twilio / Meta Cloud API), Push Notifications (Firebase FCM + Apple APNs), OAuth IdPs (Microsoft Entra ID, Google), S3 Storage, and optional E-Signature / Payment Gateway providers.
