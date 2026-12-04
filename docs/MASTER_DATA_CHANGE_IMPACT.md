# Enterprise CRM + ERP Platform — Master Data Change Impact Matrix

**Document ID:** DOC-MDCI-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Core Historical Integrity Principle
Current master records (`accounts`, `customers`, `vendors`, `items`, `price_lists`, `tax_rates`, `currency_exchange_rates`, `users`) reflect authorized updates immediately for **new** transactions. **Confirmed** and **Posted** transactions must retain immutable point-in-time document snapshots (`customer_name_snapshot`, `billing_address_snapshot`, `item_description_snapshot`, `unit_price`, `tax_rate_percentage`, `exchange_rate`).

---

## 2. Master Data Change Impact Matrix

| Master Data Change | Master Record Effect | Draft Documents (`status='draft'`) | Confirmed / Approved Unposted Docs | Posted Transactions (Invoices, Shipments, GRN, GL) | Security / Downstream Side Effects |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Customer / Account Legal Name or Address** | Updated immediately + audited | Optional explicit "Refresh from Master" button (or auto-refresh per company policy) | **Snapshot preserved** unless formal amendment approved | **100% Immutable snapshot preserved** on posted invoices/shipments/GL | Customer statements show current header + historical invoice legal snapshots |
| **Item Description or SKU Name** | Updated immediately | Refreshes on explicit line re-selection | Preserves agreed line description | **Immutable** on posted shipments/invoices/GRN | Barcode lookup maps to current item |
| **Item Price / Price List / Discount List** | Effective from `valid_from` | New lines pull new price; existing draft quotes prompt before recalculate | Preserves agreed customer/vendor price | **Immutable** | New quotes/orders immediately reflect new price |
| **Tax Rate / Tax Group Change** | Effective-dated (`effective_from`..`effective_to`) | Recalculates if `document_date >= effective_from` | Preserves order tax unless amendment triggered | **Immutable**; never alters historical tax ledger | Tax reports group by actual posted `tax_ledger_entries` |
| **Currency Exchange Rate Update** | New effective rate row inserted | New drafts use rate for `document_date` | Confirmed orders keep order rate; invoice posting resolves rate per policy | **Immutable**; FX differences booked on payment/revaluation as explicit gain/loss | Multi-currency revaluation runs at period close |
| **Item Costing Method (`FIFO` / `Avg` / `Std`)** | **Blocked** once any `stock_movements` exist | N/A | N/A | N/A | Requires controlled inventory close-out & new item/conversion procedure |
| **Customer Credit Limit / Credit Block** | Updated immediately | Checked before submission | Blocks new order confirmation unless authorized credit override | Already posted invoices unaffected | Alerts sales reps on CRM Account 360 |
| **User Business Unit / Role / Team** | Updated immediately; `security_version++` | Re-evaluates record access & views instantly online | Pending approvals by removed approver flagged for reassignment | Historical `created_by`/`posted_by`/`owner` audit trail untouched | Redis cache purged; Socket.IO push; offline device revokes stale access at next sync/expiry |
| **Purchase Order Quantity Edit (Post-Approval)** | N/A | Allowed freely | Requires re-approval if monitored fields change; updates `budget_commitments` & projected supply | **Blocked** from reducing below `MAX(received_quantity, invoiced_quantity)` | Triggers `ApprovalEngine` route recalculation |
| **Sales Order Cancellation** | N/A | Soft-cancelled | Releases unconsumed `stock_reservations`; cancels unshipped lines; `available_quantity` restored | Already posted shipments/invoices **preserved** (require Sales Return / Credit Note) | Updates `fulfillment_status` & `document_status_history` |
