# Enterprise CRM + ERP Platform — Accounting Posting Rules & Financial Engine

**Document ID:** DOC-FIN-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Centralized `FinancialPostingEngine` Invariants

Every financial posting across Sales, Purchase, Inventory, Banking, Manufacturing, Fixed Assets, HR Expenses, Projects, and General Journals **must** execute through `FinancialPostingEngine.post(txContext, payload)`:

1. **Double-Entry Balance Check:** Uses `decimal.js` (`ROUND_HALF_UP` to company base currency precision) and verifies `SUM(debit_base_amount) === SUM(credit_base_amount)` and `> 0` before inserting `posting_transactions` (which also enforces `CHECK (total_debit = total_credit)` at DB level).
2. **Period & Fiscal Year Guard:** Resolves `accounting_periods` for `(company_id, posting_date)`. Rejects with `422 PERIOD_CLOSED` if `is_closed = TRUE` or no open period exists.
3. **Account Validation:** Rejects inactive accounts (`status != 'active'`) and non-postable summary headers (`allow_direct_posting = FALSE`). Manual journals additionally reject `is_control_account = TRUE` unless an authorized control-override policy applies.
4. **Idempotency & Duplicate Prevention:** Checks `posting_transactions.idempotency_key` (`<source_type>:<source_id>:<action>:<seq>`). Repeated requests return the already-committed `posting_transaction` without double posting.
5. **Immutability & Reversals:** `gl_entries` rows are write-once. Corrections execute via `FinancialPostingEngine.reverse(posting_transaction_id, reason)` creating a linked `reversal_transaction_id` with swapped debits/credits and `reversal_of_id` pointers.
6. **Atomic Operational + Financial Consistency:** Operational stock/subledger inserts and GL inserts share the **same PostgreSQL transaction**.

---

## 2. Standard Posting Rules by Transaction Type

| Transaction | Debit Account(s) | Credit Account(s) | Subledger Created |
| :--- | :--- | :--- | :--- |
| **Goods Receipt (Accepted)** | `Inventory Asset` | `Goods Received Not Invoiced (GRNI)` | `inventory_value_entries` |
| **Purchase Invoice (3-Way Matched)** | `GRNI` (matched receipt value), `Recoverable Input Tax` (or `Inventory`/`Expense` if non-recoverable), `Purchase Price Variance` (if loss) | `Accounts Payable Control`, `Purchase Price Variance` (if gain) | `vendor_ledger_entries`, `tax_ledger_entries` |
| **Purchase Return Shipment** | `GRNI` / `AP Debit Return` | `Inventory Asset` | `inventory_value_entries` |
| **Sales Shipment (Perpetual)** | `Cost of Goods Sold (COGS)` | `Inventory Asset` | `inventory_value_entries` |
| **Sales Invoice** | `Accounts Receivable Control` | `Sales Revenue`, `Output Tax Payable` (or `Deferred Revenue` if rev-rec active) | `customer_ledger_entries`, `tax_ledger_entries` |
| **Sales Return Receipt** | `Inventory Asset` (at original allocated cost) | `Cost of Goods Sold` | `inventory_value_entries` |
| **Sales Credit Note** | `Sales Returns / Revenue`, `Output Tax Payable` | `Accounts Receivable Control` | `customer_ledger_entries`, `tax_ledger_entries` |
| **Customer Payment** | `Bank / Cash GL Account`, (`FX Loss` if applicable) | `Accounts Receivable Control`, (`FX Gain` if applicable) | `bank_ledger_entries`, `customer_ledger_entries`, `customer_payment_applications` |
| **Vendor Payment** | `Accounts Payable Control`, (`FX Loss` if applicable) | `Bank / Cash GL Account`, (`FX Gain` if applicable) | `bank_ledger_entries`, `vendor_ledger_entries`, `vendor_payment_applications` |
| **Positive / Negative Stock Adj** | Pos: `Inventory Asset` / Neg: `Inventory Adj Loss` | Pos: `Inventory Adj Gain` / Neg: `Inventory Asset` | `inventory_value_entries` |
| **Production Consume / Output** | Consume: `Work in Progress` / Output: `Finished Goods Inv` | Consume: `Raw Material Inv` / Output: `Work in Progress` | `inventory_value_entries` |
| **Fixed Asset Acquisition / Depr** | Acq: `Fixed Asset` / Depr: `Depreciation Expense` | Acq: `AP / Bank` / Depr: `Accumulated Depreciation` | `asset_ledger_entries` |
| **Intercompany Sale / Transfer** | Entity A: `Intercompany AR` / Entity B: `Inventory` | Entity A: `Intercompany Revenue` / Entity B: `Intercompany AP` | Linked intercompany doc IDs; eliminated in consolidated reporting |
