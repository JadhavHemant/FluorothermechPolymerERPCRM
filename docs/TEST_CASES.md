# Enterprise CRM + ERP Platform — Automated Test Cases & Mandatory Verification Suite

**Document ID:** DOC-TST-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Test Pyramid & Tooling
- **Unit & Domain Service Tests:** Jest (Decimal arithmetic, AST rule evaluator, FIFO allocator, Status transitions, SoD rules).
- **API & DB Integration Tests:** Supertest + real PostgreSQL + Redis (Transactions, Rollbacks, RLS, Idempotency).
- **Concurrency & Race Tests:** Parallel Promise/worker blasts (`k6` / Jest concurrent runners).
- **Web E2E Tests:** Playwright (Full UI workflows, offline DevTools network toggle + IndexedDB recovery).
- **Mobile Tests:** React Native Testing Library + Maestro E2E flows (Offline SQLite + Barcode + Sync conflict).
- **Performance & Load Tests:** `k6` configurable benchmarks (`100`, `500`, `1000+` VUs).

---

## 2. Domain Test Case Matrix

| ID | Category | Scenario & Verification Criteria |
| :--- | :--- | :--- |
| `TC-CRM-001..005` | CRM | Lead create → qualify (new vs reuse existing account/contact) → prevent duplicate qualify → opp win (0 GL revenue) → `My Working Opportunities` deduplicated |
| `TC-PUR-001..006` | Purchase | PR budget check → SoD approval blocks self-approve → multi-vendor RFQ compare → PO commit → partial + full GRN → 3-way match tolerances & duplicate vendor invoice block |
| `TC-SLS-001..006` | Sales | Quote convert → SO confirm + reserve → prevent over-reserve → partial pick/ship (COGS posted) → partial/full invoice (no duplicate stock drop) → sales return & credit note |
| `TC-INV-001..006` | Inventory | GRN increases stock + FIFO layer → reservation keeps physical intact → transfer preserves total company value → lot/serial uniqueness → negative stock blocked |
| `TC-FIN-001..006` | Finance | Unbalanced journal rolls back 100% → posted `gl_entries` immutable (DB trigger blocks UPDATE/DELETE) → closed period rejects → AR/AP/Inventory match GL control accounts → reversal preserves history |
| `TC-SEC-001..006` | Security | Cross-tenant rejected (`403`) → wrong company rejected → access scopes (`own`..`bu_descendants`) → field masking hides bank acct → instant role revocation via Redis/Socket without re-login |
| `TC-SYNC-001..006` | Offline Sync | Offline lead & SO draft saved in IndexedDB/SQLite → app restart recovers outbox → retry with same `operation_id` is idempotent → concurrent edit triggers conflict screen → offline financial posting rejected |
| `TC-CONC-001..005` | Concurrency | Two users simultaneously reserve 8 units out of 10 (1 succeeds, 1 fails `409`) → double invoice post returns single TX → parallel `number_sequences` produce gap-free unique numbers |

---

## 3. Mandatory End-to-End Acceptance Test (`TC-E2E-LAPTOP-001`)

**Setup:** Zero opening inventory, Item `Laptop` (`costing_method='fifo'`), `INR`, 18% recoverable tax, Opening Bank Funding `₹30,00,000`.
1. Purchase Requisition (`100`) → Approve → PO (`100 @ ₹20,000`).
2. Post Goods Receipt (`100`) → Assert `on_hand = 100`, `available = 100`, `inventory_value = 20,00,000`.
3. Post Purchase Invoice (`100`) → Assert `input_tax = 3,60,000`, `vendor_invoice_total = 23,60,000`, `GRNI_balance = 0`, `vendor_outstanding = 23,60,000`.
4. Create Lead → Qualify → Opportunity → Quote → Confirm SO (`20 @ ₹30,000`) & Reserve → Assert `on_hand = 100`, `reserved = 20`, `available = 80`.
5. Post Sales Shipment (`20`) → Assert `on_hand = 80`, `reserved = 0`, `available = 80`, `COGS = 4,00,000`, `closing_inventory_value = 16,00,000`.
6. Post Sales Invoice (`20`) → Assert `revenue = 6,00,000`, `output_tax = 1,08,000`, `invoice_total = 7,08,000`, `gross_profit = 2,00,000`, `customer_outstanding = 7,08,000`.
7. Post Customer Payment (`₹7,08,000`) & Vendor Payment (`₹23,60,000`) → Assert `customer_outstanding = 0`, `vendor_outstanding = 0`.
8. Run SQL Reconciliation Suite → Assert `SUM(gl_entries.debit_base_amount) = SUM(gl_entries.credit_base_amount)` and zero integrity discrepancies.
