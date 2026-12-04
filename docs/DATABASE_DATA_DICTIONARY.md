# Enterprise CRM + ERP Platform — Master Data Dictionary

**Document ID:** DOC-DICT-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Purpose & Format
This data dictionary defines the **business purpose**, **physical column**, **logical/display name**, **PostgreSQL type**, **nullability/default**, **PK/FK/constraints**, **indexes**, **security restriction**, and **example value** across all platform domains.

---

## 2. Organization & Multi-Tenant Tables

### `tenants`
**Business Purpose:** Root SaaS isolation boundary representing an independent subscribing customer organization.

| Column | Logical / Display Name | Type | Req / Def | Keys & Constraints | Indexes | Security Restriction | Example |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | Tenant ID | `UUID` | Req / `gen_random_uuid()` | `PK` | PK | Super Admin / System | `a111...0001` |
| `tenant_code` | Tenant Code | `VARCHAR(50)` | Req | `UNIQUE` | `uidx_tenants_code` | Read by Tenant Users | `ACME-CORP` |
| `subscription_status` | Subscription Status | `VARCHAR(30)` | Req / `'trial'` | `CHECK (trial,active,past_due,suspended,cancelled)` | `idx_tenants_status` | Super Admin write only | `active` |
| `security_version` | Tenant Security Version | `BIGINT` | Req / `1` | `CHECK >= 1` | — | Internal Auth Cache Key | `42` |

### `companies`
**Business Purpose:** Legal accounting entity inside a tenant with its own base currency, fiscal calendar, tax registration, and general ledger.

| Column | Logical / Display Name | Type | Req / Def | Keys & Constraints | Indexes | Security Restriction | Example |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | Company ID | `UUID` | Req / `gen_random_uuid()` | `PK` | PK | `user_company_access` | `c100...0001` |
| `tenant_id` | Tenant | `UUID` | Req | `FK -> tenants(id)` | `idx_companies_tenant` | Mandatory tenant filter | `a111...0001` |
| `company_code` | Company Code | `VARCHAR(50)` | Req | `UNIQUE(tenant_id, company_code)` | `uidx_companies_code` | Tenant Admin write | `ACME-IN` |
| `base_currency_id` | Base Currency | `UUID` | Req | `FK -> currencies(id)` | — | Immutable once GL posted | `INR UUID` |
| `fiscal_year_start` | Fiscal Start Month | `SMALLINT` | Req / `4` | `CHECK 1..12` | — | Company Admin write | `4` (April) |

### `branches`, `departments`, `business_units`, `accounting_periods`
- **`branches`:** Physical operating locations under `company_id` (`branch_code`, `branch_name`, `manager_id -> users(id)`).
- **`departments`:** Cost/HR hierarchy (`parent_department_id -> departments(id)`).
- **`business_units`:** Security hierarchy (`parent_business_unit_id -> business_units(id)`) driving `bu_descendants` RBAC scope.
- **`accounting_periods`:** Sub-intervals of `financial_years`; `is_closed BOOLEAN` enforced by `FinancialPostingEngine` to block backdated/closed-period GL entries.

---

## 3. Security & Dynamic RBAC Tables

### `roles`, `role_permissions`, `security_policies`, `field_security_permissions`
- **`role_permissions`:** Maps `(role_id, resource_id, action_id)` → `access_scope_id` (`none`, `own`, `assigned`, `team`, `department`, `branch`, `business_unit`, `bu_descendants`, `company`, `tenant`, `custom`) + `effect` (`allow`/`deny`) + optional `condition_ast JSONB`.
- **`field_security_permissions`:** Controls `can_read`, `can_create`, `can_update`, and `mask_pattern` (`last4`, `redact`, `email_partial`) for sensitive fields such as `vendors.tax_registration_number`, `vendor_bank_accounts.account_number_encrypted`, `employees.salary`, and `users.mfa_secret_encrypted`.
- **`security_policies`:** Stores mandatory explicit ABAC `abac_deny` rules, `sod` (Separation of Duties) pairs, `ip_allowlist` CIDR rules, and `time_window` rules.

---

## 4. CRM & Unified Master Data Tables

### `accounts` & `customers` (Unified CRM ↔ ERP)
**Business Purpose:** `accounts` captures B2B/B2C commercial relationships; `customers` extends an approved `account` with financial AR controls (`receivable_account_id`, `credit_limit`, `payment_term_id`).

| Table.Column | Display Name | Type | Req / Def | Keys & Validation | Security | Example |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `accounts.id` | Account ID | `UUID` | Req | `PK` | RBAC `crm.accounts` | `acc-001` |
| `accounts.relationship_type` | Relationship Type | `VARCHAR(40)` | Req / `'prospect'` | `prospect,customer,vendor,partner,competitor` | RBAC | `customer` |
| `customers.account_id` | CRM Account | `UUID` | Req | `FK -> accounts(id)`, `UNIQUE(company_id, account_id)` | Prevents duplicate customer DB | `acc-001` |
| `customers.credit_limit` | Credit Limit | `NUMERIC(18,4)` | Req / `0` | `CHECK >= 0` | Field-secured Finance | `500000.0000` |
| `customers.is_credit_blocked` | Credit Blocked | `BOOLEAN` | Req / `FALSE` | Checked by Sales Order confirm | Finance Manager write | `false` |

### `leads`, `opportunities`, `opportunity_lines`
- **`leads`:** `lead_number` (company-unique), `status` (`new`, `working`, `qualified`, `disqualified`), `qualified_account_id`, `qualified_contact_id`, `qualified_opportunity_id`, `lead_score INT`. Qualification runs in a single PG transaction.
- **`opportunities`:** `originating_lead_id -> leads(id)`, `sales_stage_code`, `probability NUMERIC(5,2) (0..100)`, `estimated_revenue NUMERIC(18,4)`, `actual_revenue NUMERIC(18,4)`, `status` (`open`, `won`, `lost`).

### `items`
**Business Purpose:** Unified Product/Service master shared across CRM Opportunities, Sales, Purchase, Inventory, and Manufacturing.

| Column | Display Name | Type | Req / Def | Constraints | Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `item_number` | Item SKU | `VARCHAR(60)` | Req | `UNIQUE(company_id, item_number)` | `LAP-001` |
| `item_name` | Item Name | `VARCHAR(255)` | Req | Not blank | `Laptop` |
| `item_type` | Item Type | `VARCHAR(30)` | Req | `inventory,non_inventory,service,raw_material,finished_goods,semi_finished,consumable` | `inventory` |
| `costing_method` | Costing Method | `VARCHAR(30)` | Req / `'fifo'` | Locked if `stock_movements` exist for `item_id` | `fifo` |
| `default_purchase_price` | Default Purchase Price | `NUMERIC(18,4)` | Req / `0` | `>= 0` | `20000.0000` |
| `default_sales_price` | Default Sales Price | `NUMERIC(18,4)` | Req / `0` | `>= 0` | `30000.0000` |
| `tracking_type` | Lot/Serial Tracking | `VARCHAR(20)` | Req / `'none'` | `none,lot,serial` | `serial` |

---

## 5. Sales, Purchase, Inventory & Warehouse Tables

### Sales Lifecycle (`sales_quotes`, `sales_orders`, `sales_shipments`, `sales_invoices`, `sales_return_orders`, `sales_credit_notes`)
- **`sales_orders`:** Holds separate `status` (`draft,confirmed,closed,cancelled`), `approval_status`, `fulfillment_status`, `invoice_status`, plus customer/address/currency/exchange_rate snapshots.
- **`sales_order_lines`:** Tracks `ordered_quantity`, `reserved_quantity`, `picked_quantity`, `shipped_quantity`, `invoiced_quantity`, `cancelled_quantity` (`NUMERIC(18,6)`), with `CHECK (shipped_quantity + cancelled_quantity <= ordered_quantity)`.
- **`sales_shipments` & `sales_shipment_lines`:** Captures `bin_id`, `lot_id`, `serial_id`, `unit_cost`, `total_cost` from `InventoryCostingEngine`.
- **`sales_invoices` & `sales_invoice_lines`:** Links `sales_order_line_id` and `shipment_line_id` to prevent over-invoicing; stores `posting_status` & `payment_status`.

### Purchase Lifecycle (`purchase_requisitions`, `purchase_rfqs`, `vendor_quotes`, `purchase_orders`, `purchase_receipts`, `purchase_invoices`, `purchase_invoice_receipt_matches`, `purchase_returns`)
- **`purchase_orders` & `purchase_order_lines`:** Tracks `ordered_quantity`, `received_quantity`, `invoiced_quantity`, `cancelled_quantity`, `approval_status`, `receipt_status`, `invoice_status`.
- **`purchase_receipt_lines`:** Separates `received_quantity`, `accepted_quantity`, `rejected_quantity` (`accepted + rejected = received`). Only `accepted_quantity` enters sellable stock & cost layers.
- **`purchase_invoice_receipt_matches`:** Links `(purchase_invoice_line_id, purchase_receipt_line_id, purchase_order_line_id)` with `matched_quantity` & `price_variance_amount` for 3-way matching.

### Inventory Ledger (`stock_movements`, `inventory_balances`, `inventory_cost_layers`, `inventory_cost_allocations`, `stock_reservations`, `inventory_value_entries`)
- **`stock_movements`:** Immutable ledger (`movement_type`, `quantity_in`, `quantity_out`, `signed_quantity`, `unit_cost`, `total_cost`, `transaction_group_id`, `reversal_of_id`). **Authoritative source of on-hand quantity.**
- **`inventory_cost_layers`:** Created per inbound receipt/positive adjustment/output (`original_quantity`, `remaining_quantity`, `unit_cost`, `remaining_value`). Consumed in `posting_date, created_at` order for FIFO.
- **`inventory_balances`:** Materialized projection with `available_quantity GENERATED ALWAYS AS (on_hand_quantity - reserved_quantity) STORED`.

---

## 6. Finance, AR, AP, Banking & Tax Tables

- **`gl_accounts`:** `account_type` (`asset,liability,equity,revenue,expense`), `allow_direct_posting` (`FALSE` for summary/control accounts when posted manually), `is_control_account` (true for AR/AP/Inventory/GRNI).
- **`posting_transactions`:** Master atomic posting header with `idempotency_key UNIQUE` and `CHECK (total_debit = total_credit)`.
- **`gl_entries`:** Immutable double-entry lines in transaction currency + base currency (`debit_base_amount`, `credit_base_amount`), `dimension_set_id`, `reversal_of_id`.
- **`customer_ledger_entries` & `vendor_ledger_entries`:** Open/closed subledger documents; `remaining_amount` reconciled strictly by `*_payment_applications`.
- **`bank_accounts`, `bank_ledger_entries`, `bank_statements`, `bank_statement_lines`, `bank_reconciliation_matches`:** Sensitive account/routing numbers encrypted at rest (`AES-256-GCM`) with `last4` exposed to authorized non-admin viewers.
- **`tax_groups`, `tax_rates`, `tax_rules`, `transaction_tax_lines`, `tax_ledger_entries`:** Effective-dated rate resolution preserving historical posted tax snapshots.

---

## 7. Extended ERP, Service, Sync & Reporting Tables

| Domain | Tables | Key Invariant |
| :--- | :--- | :--- |
| **Manufacturing** | `bills_of_materials`, `bom_lines`, `work_centers`, `manufacturing_routings`, `routing_operations`, `production_orders`, `production_materials`, `production_consumptions`, `production_outputs` | Material consumption posts `Dr WIP / Cr Raw Material`; Output posts `Dr Finished Goods / Cr WIP` |
| **Fixed Assets** | `fixed_asset_categories`, `fixed_assets`, `asset_depreciation_books`, `asset_acquisitions`, `asset_depreciation_entries`, `asset_transfers`, `asset_disposals`, `asset_ledger_entries` | NBV = `SUM(asset_ledger_entries.signed_amount)` |
| **Budgets & Dimensions** | `budgets`, `budget_lines`, `budget_commitments`, `budget_actual_entries`, `cost_centers`, `dimensions`, `dimension_values`, `dimension_sets`, `dimension_set_entries` | Available = `Approved - Active Commitments - Actuals`; PO→Invoice releases commitment |
| **Projects** | `projects`, `project_tasks`, `project_members`, `project_timesheets`, `project_timesheet_lines`, `project_expenses`, `project_budgets`, `project_milestones`, `project_billing_schedules`, `project_cost_entries` | Every cost entry links to source GL or `stock_movements` ID |
| **HR & Expenses** | `employees`, `employment_contracts`, `attendance_records`, `leave_types`, `leave_balances`, `leave_requests`, `expense_claims`, `expense_claim_lines`, `employee_advances`, `employee_advance_settlements` | PII field-secured; Payroll isolated in jurisdiction-specific modules |
| **Customer & Field Service** | `cases`, `case_comments`, `case_resolutions`, `queues`, `queue_items`, `slas`, `sla_items`, `sla_kpi_instances`, `business_calendars`, `business_calendar_holidays`, `entitlements`, `knowledge_articles`, `work_orders`, `service_appointments` | SLA timers respect business calendars & pause states |
| **Outbox & Offline Sync** | `domain_events`, `processed_events`, `registered_devices`, `sync_operations`, `sync_change_log`, `sync_checkpoints`, `sync_conflicts` | Monotonic server `sequence_number`; optimistic `record_version`; idempotent `operation_id` |
