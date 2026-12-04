# Enterprise CRM + ERP Platform — Document Status Architecture & Transition Matrix

**Document ID:** DOC-DSM-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Separated Status Dimensions

No single status column may overload lifecycle, approval, fulfillment, invoicing, posting, and payment states. Every ERP document separates these dimensions:

| Dimension | Allowed Enum Values | Governing Engine |
| :--- | :--- | :--- |
| **1. Lifecycle Status (`status`)** | `draft`, `confirmed`, `active`, `closed`, `cancelled` | Document Domain Service |
| **2. Approval Status (`approval_status`)** | `not_required`, `pending`, `approved`, `rejected`, `more_info_required` | `ApprovalEngine` |
| **3. Fulfillment / Receipt Status** | `not_fulfilled` (`not_received`), `partially_fulfilled` (`partially_received`), `fulfilled` (`received`) | Warehouse / Shipment / GRN Service |
| **4. Invoice Status (`invoice_status`)** | `not_invoiced`, `partially_invoiced`, `fully_invoiced` | Sales / Purchase Invoicing Service |
| **5. Posting Status (`posting_status`)** | `unposted`, `posting`, `posted`, `reversed` | `FinancialPostingEngine` |
| **6. Payment Status (`payment_status`)** | `unpaid`, `partially_paid`, `paid` *(Overdue is derived: `due_date < CURRENT_DATE AND remaining_amount > 0`)* | AR / AP Payment Application Service |

**Guard Rule:** Generic `PATCH /api/v1/<resource>/:id` endpoints **reject** direct client edits to any status column (`422 DIRECT_STATUS_MUTATION_FORBIDDEN`). All transitions execute through explicit action endpoints and append to `document_status_history`.

---

## 2. Allowed State Transitions

### 2.1 Sales Order Lifecycle
`draft` → (`submit_for_approval` if required, else `confirm`) → `confirmed` → (`close` when fulfilled & invoiced, or `cancel` if zero posted shipments/invoices, or partial cancel of unshipped qty).

### 2.2 Financial Posting Lifecycle
`unposted` → (lock row, validate period/balance/SoD) → `posting` (transient inside TX) → `posted` → (`reverse` via compensating reversal TX only) → `reversed`.

### 2.3 CRM Lead & Opportunity Lifecycle
- **Lead:** `new` ↔ `working` → `qualified` (terminal, locked) OR `disqualified` (can reopen to `working` with reason).
- **Opportunity:** `open` → `won` (terminal unless authorized reopen) OR `lost` (can reopen to `open` with audit reason).

### 2.4 Approval Instance Lifecycle
`pending` → `approved` | `rejected` | `more_info_required` (resubmission bumps `document_version` and creates fresh step evaluation) | `superseded` (when monitored document fields are edited mid-flight).
