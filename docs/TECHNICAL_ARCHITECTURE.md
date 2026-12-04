# Enterprise CRM + ERP Platform — Technical Architecture

**Document ID:** DOC-TECH-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Architectural Style: Modular Monolith with Microservice Extraction Seams

The platform is engineered as a **JavaScript-only Modular Monolith** organized into strictly decoupled domain modules communicating via in-process service contracts (for synchronous ACID transactions) and a PostgreSQL **Transactional Outbox (`domain_events`) + BullMQ** (for asynchronous side effects).

- **Why Modular Monolith First:** Financial posting, inventory reservation/costing, and cross-module document state transitions require single-database ACID transactions and row-level locking without distributed 2PC complexity.
- **Future Extraction Seams:** Every domain (`crm`, `sales`, `purchase`, `inventory`, `finance`, `manufacturing`, `sync`, `notifications`, `reporting`) owns its repositories, services, validators, and events—allowing extraction behind an API gateway when measured throughput justifies it.

---

## 2. Target Monorepo Structure (`enterprise-platform/`)

To preserve existing work in `E:\pro\ERPCRMServer` and `E:\pro\clientui` during transition, Phase 0 introduces the monorepo workspace layout alongside legacy apps and migrates modules incrementally:

```text
enterprise-platform/ (E:\pro)
├── apps/
│   ├── api/                        # Stateless Node.js + Express.js REST & Socket.IO server
│   ├── worker/                     # BullMQ distributed background workers (outbox, mail, PDF, SLA, sync)
│   ├── web/                        # React.js + Vite + Material UI + TanStack Query + Dexie PWA
│   ├── mobile/                     # React Native (JS) Android & iOS app + SQLite offline store
│   └── portal/                     # Customer & Vendor self-service React web portal (or route-isolated build)
├── packages/
│   ├── shared/                     # Decimal math helpers, date/timezone formatters, correlation ID utils
│   ├── validation/                 # Shared Zod schemas for forms & API payloads
│   ├── api-client/                 # Shared Axios client, token refresh & offline outbox queue adapter
│   ├── business-constants/         # Document statuses, permission actions, movement types, error codes
│   └── sdk/                        # Client JS SDK, Controlled Server Extension SDK, CLI management tool
├── database/
│   ├── migrations/                 # Sequelize CLI timestamped migrations (PostgreSQL v2 schema)
│   ├── seeds/                      # System actions, resources, default CoA templates, 100-Laptop E2E seed
│   └── reporting/                  # reporting.* SQL views, materialized views, permissions, integrity checks
├── infrastructure/
│   ├── nginx/                      # Reverse proxy, TLS termination, least_conn upstream, WS upgrade
│   ├── docker/                     # Multi-stage Dockerfiles for api, worker, web
│   ├── kubernetes/                 # Deployments, HPA, Ingress, Secrets, StatefulSets (PG/Redis)
│   ├── grafana/                    # Provisioned datasources, alerting rules, 26 dashboard folders
│   ├── prometheus/                 # Scrape configs, recording rules, alert rules
│   ├── loki/                       # Log aggregation config
│   ├── tempo/                      # Distributed tracing backend config
│   ├── otel/                       # OpenTelemetry collector config
│   └── alloy/                      # Grafana Alloy log/metric forwarder
├── tests/                          # Jest unit/integration, Supertest API, Playwright E2E, Maestro mobile, k6 load
├── scripts/                        # Schema verification, reconciliation, backup/restore test scripts
├── docs/                           # Complete architecture, DB, security, Grafana, and operational docs
├── ERPCRMServer/                   # Legacy Node/Express server (preserved & bridged during Phase 0–8)
├── clientui/                       # Legacy React/Tailwind client (preserved during Phase 0–8)
├── docker-compose.yml              # Full local dev & observability stack
└── package.json                    # Workspace root scripts (JavaScript only)
```

---

## 3. Technology Stack Matrix (Strict JavaScript Only)

| Layer | Approved Technology | Explicitly Prohibited |
| :--- | :--- | :--- |
| **Web Frontend** | React.js (JS), Vite, Material UI (MUI), React Router, TanStack Query, React Hook Form, Zod, Axios, Dexie.js (IndexedDB), Workbox PWA, Socket.IO Client | TypeScript, Angular |
| **Mobile App** | React Native (JS), React Navigation, `react-native-sqlite-storage` / `op-sqlite`, Keychain/Keystore, NetInfo, VisionCamera (Barcode/QR), Biometrics, FCM/APNs | TypeScript, WebView-only wrapper |
| **Backend API** | Node.js 22.x (JS), Express.js, Sequelize ORM (`pg`, `pg-hstore`), Zod/Joi, `decimal.js` / `big.js`, Socket.IO + `@socket.io/redis-adapter`, Swagger/OpenAPI | TypeScript, .NET, MongoDB |
| **Workers & Cache** | Redis 7, BullMQ (queues, retries, backoff, DLQ, repeatable jobs) | In-memory-only job state |
| **Database & Storage** | PostgreSQL 16–18 (Primary + Read Replicas + PgBouncer), MinIO / AWS S3-compatible object storage | MongoDB, floating-point `FLOAT`/`DOUBLE` for money |
| **Observability** | Grafana OSS, Prometheus, Grafana Loki, Grafana Tempo, OpenTelemetry SDK/Collector, Grafana Alloy, Postgres/Redis/NGINX/Node/Blackbox/cAdvisor Exporters | Power BI |
| **Testing** | Jest, Supertest, Playwright, React Native Testing Library, Maestro, k6 | Unverified manual-only QA |

---

## 4. Layered Backend Architecture & Reusable Enterprise Engines

```mermaid
flowchart TB
    Client["Web (React/MUI/Dexie) & Mobile (RN/SQLite) & Portals"] --> NGINX["NGINX Load Balancer (TLS, Rate Limit, Upstream Health)"]
    NGINX --> API1["Node.js API Instance 1"]
    NGINX --> API2["Node.js API Instance 2"]

    subgraph API_Layers["Stateless Backend Layers"]
        MW["Middleware: CorrelationID → Auth (JWT/MFA) → Tenant/License → Dynamic RBAC/ABAC → Zod Validation"]
        Engines["Reusable Core Engines: Authorization | Metadata | Formula | BusinessRule | Approval | FinancialPosting | InventoryCosting | Pricing | Tax | Numbering | DocumentGen | Sync | Audit"]
        Domains["Domain Services: CRM | Sales | Purchase | Inventory | Warehouse | Finance | AR/AP | Bank | Manufacturing | Assets | Budgets | Projects | HR | Service | SaaS"]
        Repo["Sequelize Repositories & Unit-of-Work (PostgreSQL Transactions + Row Locks)"]
    end

    API1 --> MW --> Engines --> Domains --> Repo
    API2 --> MW
    Repo --> PGP[("PostgreSQL Primary (ACID Writes, Locks, Outbox)")]
    PGP -->|Streaming Replication| PGR[("PostgreSQL Read Replica (Reporting / Grafana)")]
    API1 <--> Redis[("Redis (Perm Cache, Sessions, Socket.IO Adapter, BullMQ)")]
    Worker["BullMQ Worker Containers"] <--> Redis
    Worker --> PGP
    Worker --> S3[("S3 / MinIO Object Storage")]
```

### 4.1 Reusable Enterprise Engines (Shared Across All Modules)
1. **`AuthorizationEngine`:** Evaluates Tenant Entitlement → Explicit Deny ABAC → Role/Team Permissions → Access Scope (`Own`..`Tenant` + `Custom`) → Record Shares → Field Security Profiles → SoD rules; reads/writes Redis cache versioned by `security_version`.
2. **`MetadataEngine`:** Loads published `meta_tables`, `meta_columns`, `meta_forms`, `meta_views`; compiles safe dynamic CRUD queries with `AuthorizationEngine` filters.
3. **`FormulaAndRuleEngine`:** Safe AST parser/evaluator (no `eval`, `vm`, or dynamic `Function`). Evaluates calculated fields, rollups, validation rules, and UI visibility/required rules.
4. **`NumberingEngine`:** Atomic, gap-safe sequential document numbering using `SELECT ... FOR UPDATE` on `number_sequences` scoped by `(company_id, sequence_code, fiscal_year_id)`.
5. **`PricingAndTaxEngine`:** Resolves `price_lists`, `discount_lists`, customer/item groups, effective-dated `tax_rules`/`tax_rates` (inclusive/exclusive, multi-tax, recoverable/non-recoverable) using `decimal.js`.
6. **`InventoryCostingEngine`:** Appends `stock_movements`, updates `inventory_balances`, creates `inventory_cost_layers` on receipt, and consumes layers (`FIFO` / `Weighted Average` / `Standard`) into `inventory_cost_allocations` & `inventory_value_entries` under deterministic lock order.
7. **`FinancialPostingEngine`:** Single gateway for all GL writes. Enforces open `accounting_periods`, active postable `gl_accounts`, base-currency balance (`debit === credit`), idempotency key, immutable `gl_entries`, and atomic subledger (`customer_ledger_entries`, `vendor_ledger_entries`, `bank_ledger_entries`, `tax_ledger_entries`) inserts.
8. **`ApprovalEngine`:** Version-aware state machine supporting sequential/parallel/hierarchy/amount/dept routing, delegation, escalation, and automatic re-routing when monitored fields change.
9. **`WorkflowEngine`:** Event/schedule-driven allowlisted action runner (`assign`, `notify`, `create_record`, `update_field`, `request_approval`, `call_webhook`) with recursion depth cap (`max_depth=5`) and idempotency.
10. **`SyncEngine`:** Handles device registration, scoped bootstrap, topological outbox push (`base_version` conflict detection), sequence-based pull (`sync_change_log`), tombstones, and resumable attachment uploads.
11. **`AuditEngine`:** Immutable append-only `audit_logs` with automatic redaction of passwords, tokens, MFA secrets, and bank account/routing numbers.

---

## 5. Controlled Extension & Developer SDK Architecture
- **Extension Hooks:** `pre_validation`, `pre_operation` (inside TX), `post_operation` (inside TX or async outbox) registered per `(entity, action)`.
- **Sandboxing & Isolation:** Declarative JSON rules/workflows run inside the safe AST engine; custom webhook/serverless extensions execute out-of-process over signed HTTPS/mTLS with strict timeouts, API scopes, and circuit breakers—never running untrusted JS inside the core Node.js API process or modifying core GL/Inventory tables directly.
- **Developer Ecosystem:** `@enterprise/client-sdk` (REST + offline helpers), `@enterprise/extension-sdk` (event payload contracts + webhook signature verification), and `@enterprise/cli` (solution export/import, schema diff, seed/test runner).
