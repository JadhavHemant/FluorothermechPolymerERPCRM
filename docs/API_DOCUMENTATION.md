# Enterprise CRM + ERP Platform — Versioned REST API Specification (`/api/v1`)

**Document ID:** DOC-API-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. API Design Standards & Response Envelope
- **Base Path:** `/api/v1` (Swagger/OpenAPI 3.1 generated at `/api/v1/docs` in non-production / authenticated environments).
- **Mandatory Headers:** `Authorization: Bearer <jwt>`, `X-Company-Id: <uuid>`, `X-Correlation-Id: <uuid>` (generated if omitted), `Idempotency-Key: <uuid>` (required on all posting/payment/sync mutations).
- **Standard Response Envelope:**
```json
{
  "success": true,
  "message": "Sales order confirmed",
  "data": { },
  "pagination": { "page": 1, "limit": 25, "total": 140, "totalPages": 6 },
  "errors": [],
  "correlationId": "9f8c2a10-..."
}
```
- **Rule:** Generic CRUD endpoints (`POST/PATCH`) **never** accept direct edits to `status`, `posting_status`, `approval_status`, `on_hand_quantity`, or GL/ledger tables. All business state transitions invoke dedicated action endpoints.

---

## 2. Core Endpoint Registry (Grouped by Domain)

| Domain | Method & Path | Purpose & Guards |
| :--- | :--- | :--- |
| **Auth & Security** | `POST /api/v1/auth/login`, `/refresh`, `/logout`, `/mfa/verify`, `/sso/callback` | Rotating refresh tokens, lockout, MFA |
| **Security Admin** | `GET/POST/PATCH /api/v1/security/roles`, `POST /api/v1/security/access-checker`, `GET /api/v1/security/audit-logs` | Immediate Redis cache invalidation + Socket.IO push |
| **Org & SaaS** | `GET/POST /api/v1/companies`, `POST /api/v1/companies/switch`, `GET/POST /api/v1/saas/tenants` | Company isolation & Super Admin support access |
| **Metadata** | `GET/POST /api/v1/metadata/apps`, `/tables`, `/forms`, `/views`, `POST /api/v1/metadata/publish`, `/solutions/export` | Sandbox draft vs published registry |
| **CRM** | `GET/POST /api/v1/leads`, `POST /api/v1/leads/:id/qualify`, `POST /api/v1/opportunities/:id/win`, `GET /api/v1/opportunities/working` | Atomic lead qualification; deduplicated working view |
| **Master Data** | `GET/POST /api/v1/customers`, `/vendors`, `/items`, `/price-lists`, `/tax-groups`, `/currencies` | Customer linked to CRM Account; vendor bank masked |
| **Purchasing** | `POST /api/v1/purchase-requisitions/:id/submit`, `POST /api/v1/purchase-orders/:id/approve`, `POST /api/v1/purchase-receipts/:id/post`, `POST /api/v1/purchase-invoices/:id/post` | Budget check, 3-way match, GRN inventory + GRNI posting |
| **Inventory & WMS** | `GET /api/v1/inventory/balances`, `/movements`, `/availability`, `POST /api/v1/transfer-shipments/:id/post`, `POST /api/v1/transfer-receipts/:id/post`, `POST /api/v1/inventory-adjustments/:id/post` | Ledger-backed quantities, FIFO layers, `FOR UPDATE` locks |
| **Sales** | `POST /api/v1/sales-quotes/:id/convert-to-order`, `POST /api/v1/sales-orders/:id/confirm`, `/reserve`, `POST /api/v1/sales-shipments/:id/post`, `POST /api/v1/sales-invoices/:id/post`, `POST /api/v1/sales-return-receipts/:id/post` | Reservation without stock drop; Shipment COGS; Invoice AR/Rev/Tax |
| **Finance & Bank** | `POST /api/v1/journals/:id/post`, `POST /api/v1/posting-transactions/:id/reverse`, `POST /api/v1/customer-payments/:id/post`, `POST /api/v1/vendor-payments/:id/post`, `POST /api/v1/bank-reconciliations/:id/approve` | Period open check, balanced base currency, zero duplicate GL |
| **Approvals & Workflows** | `GET /api/v1/approvals/inbox`, `POST /api/v1/approvals/:id/approve`, `/reject`, `/request-info`, `GET/POST /api/v1/workflows` | `document_version` check + SoD enforcement |
| **Offline Sync** | `POST /api/v1/sync/register-device`, `GET /api/v1/sync/bootstrap`, `POST /api/v1/sync/push`, `GET /api/v1/sync/pull`, `POST /api/v1/sync/resolve-conflict`, `POST /api/v1/sync/revoke-device` | Idempotent `operation_id`, sequence pull, conflict preservation |
| **Reports & Health** | `GET /api/v1/reports/:reportCode`, `GET /api/v1/reports/export/:format`, `GET /health`, `GET /ready`, `GET /metrics` | `/metrics` restricted to internal Prometheus network |
