# Enterprise CRM + ERP Platform — Functional Design Specification

**Document ID:** DOC-FUNC-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Functional Scope & Design Philosophy

The platform unifies **Customer Relationship Management (CRM)**, **Enterprise Resource Planning (ERP)**, **Metadata-Driven Low-Code Extensibility**, **Offline-First Web & Mobile Operations**, and **Grafana Enterprise Analytics** on a single shared relational data model and backend business-service layer.

### Core Functional Principles
1. **Single Master Data Truth:** CRM `accounts` and ERP `customers` share a governed relationship (`customers.account_id -> accounts.id`); CRM `opportunities` and ERP `sales_quotes`/`sales_orders` share `items`, `units_of_measure`, `price_lists`, and `tax_groups`.
2. **Transaction-Driven Balances:** Inventory quantities, inventory values, GL account balances, customer receivables, vendor payables, fixed asset NBV, and budget availability are **never edited directly**; they are computed or projected exclusively from immutable posted ledger entries.
3. **Separation of Concerns in Document States:** Document Lifecycle, Approval, Fulfillment, Invoicing, Accounting Posting, and Payment statuses are independent state machines.
4. **Metadata Extensibility Without Core Risk:** Administrators can build custom apps, tables, columns, forms, views, rules, workflows, and portals in a draft sandbox and publish versioned packages—while core accounting, inventory costing, and RBAC engines remain protected backend services.

---

## 2. Module-by-Module Functional Design

### 2.1 Multi-Tenant & Organizational Hierarchy
- **Hierarchy:** `Tenant → Company → Branch → Department → Business Unit → Team → User`.
- **Company Switching:** Users authorized for multiple companies (`user_company_access`) switch active company context via header/session context; all numbering sequences, fiscal periods, base currencies, warehouses, charts of accounts, and tax rules scope to the active `company_id`.
- **Intercompany:** Explicit intercompany trade/journal pairs link `source_company_id` and `target_company_id` with Due-To / Due-From control accounts and consolidation elimination rules.

### 2.2 Dynamic Low-Code & Metadata Platform
- **App Designer:** Create business applications (e.g., Fleet Management, Complaint Tracking) with custom sitemaps, navigation groups, icons, and role visibility.
- **Table & Column Builder:** Create custom entities with configurable ownership (`User/Team`, `Business Unit`, `Company`, `Organization`), auditing, attachments, activities, duplicate rules, and offline-profile eligibility. Supports 18 field types (Text, Multiline, Int, Decimal, Currency, Date, DateTime, Boolean, Choice, Multi-Select, Lookup, Calculated, Formula, Autonumber, Email, Phone, URL, File/Image).
- **Controlled Storage:** Custom entities are managed via a controlled DDL schema service in an isolated `custom_*` namespace or validated JSONB/EAV extension storage—never allowing arbitrary SQL or alteration of protected `gl_*`, `stock_*`, or `security_*` tables.
- **Form & View Designer:** Drag-and-drop tabs, sections, multi-column grids, subgrids, timelines, command bars, role-based forms, and conditional formatting views (System, Public, Personal, Team, Role).
- **Calculated, Rollup & Formula Engines:** Safe AST-evaluated expression engine (arithmetic, string, date, conditional `IF/AND/OR`, aggregate rollups across 1:N relationships) executed server-side and previewed client-side.
- **Solution Packaging:** Export/import versioned `Solution` bundles (`Dev → QA → UAT → Staging → Prod`) with dependency graph verification and non-destructive upgrade plans.

### 2.3 CRM & Customer Engagement
- **Lead-to-Opportunity Lifecycle:**
  1. Lead capture (Web, Mobile Offline, Campaign, Email-to-Lead, Import) with configurable **Lead Scoring** & **Duplicate Detection**.
  2. **Lead Qualification** (atomic transaction): match/reuse or create `accounts` + `contacts`, create `opportunities`, copy requirements/lines, update lead to `Qualified`, record `lead_qualification_history`.
  3. **Opportunity Management:** Sales stages (BPF: `Qualify → Develop → Propose → Close`), stakeholders, competitors, probability, weighted pipeline, activities (calls, emails, tasks, appointments), followers, and record shares.
  4. **Won/Lost Closure:** Winning captures `actual_revenue` and `actual_close_date` and enables quotation/sales-order creation **without** recognizing accounting revenue.
- **Extended CRM:**
  - **Marketing Campaigns & Segmentation:** Dynamic/static customer segments, campaign ROI attribution (`leads.campaign_id`, `opportunities.campaign_id`), multi-step customer journeys.
  - **Forecasting, Targets & Territories:** Quota hierarchies, territory assignment rules, commission schedules tied to posted `sales_invoices` / collected `customer_payments`.
  - **Customer 360 & Health Scoring:** Unified view combining CRM interactions, open cases/SLAs, sales orders, AR ageing, credit utilization, and renewal dates.
- **Views:** `All Leads`, `My Leads`, `Qualified/Disqualified Leads`, `All/Open/Won/Lost Opportunities`, `My Opportunities`, `My Team Opportunities`, `Opportunities Shared With Me`, `Opportunities I Follow`, and deduplicated `My Working Opportunities`.

### 2.4 Sales Management (Order-to-Cash) & Supply Chain
- **Quotations:** Multi-revision quotes, price-list & discount-list resolution, tax-inclusive/exclusive calculation, customer portal acceptance.
- **Sales Orders:** Credit limit & credit-block checks, **Available-to-Promise (ATP)** and **Capable-to-Promise (CTP)** checks, blanket sales agreements, drop-ship flagging, and controlled stock reservation on confirmation.
- **Fulfillment:** Warehouse pick lists → packing → `sales_shipments` posting (reduces physical stock, consumes reservations, allocates FIFO/Weighted-Avg/Standard cost, posts `Dr COGS / Cr Inventory`).
- **Invoicing & Returns:** Partial/consolidated `sales_invoices` (posts `Dr AR / Cr Sales Revenue / Cr Output Tax` with zero duplicate stock impact); `sales_return_orders` → inspection/return receipt → `sales_credit_notes` + RMA warranty tracking.

### 2.5 Purchase Management (Procure-to-Pay)
- **Requisitions & Budget Check:** Department/project requisitions validate available budget (`Approved - Commitments - Actuals`) and trigger dynamic approval workflows.
- **RFQ & Evaluation:** Multi-vendor RFQs, vendor portal quote submission, weighted evaluation matrix (unit price, freight, lead time, payment terms, warranty, vendor rating).
- **Purchase Orders & Blanket POs:** Approval creates `budget_commitments` and updates expected incoming supply without altering physical stock.
- **Goods Receipt & QC:** `purchase_receipts` separate accepted vs rejected quantities; accepted stock creates `stock_movements` + `inventory_cost_layers` + `Dr Inventory / Cr GRNI`. Supports **Landed Cost Allocation** (freight/customs/insurance distributed by value/weight/qty) and **Subcontracting**.
- **3-Way Matching & Invoices:** `purchase_invoices` match PO, Receipt, and Invoice within configurable qty/price tolerances, clearing GRNI and posting `Input Tax` + `AP` + price variance.

### 2.6 Inventory & Warehouse Management
- **Ledger-First Design:** On-hand = `SUM(stock_movements.signed_quantity)`. Available = `On-hand - Active Reservations` (excluding quarantine/damaged/expired bins).
- **Costing Engines:** Pluggable `FIFO` (phase 1 default), `Weighted Average`, and `Standard Cost` with locked costing method changes once movements exist.
- **Warehouse Operations:** Multi-warehouse, zones/racks/bins (`Standard`, `Receiving`, `Inspection/Quarantine`, `Damaged`, `Dispatch`), put-away, wave/batch picking, barcode/QR/lot/serial scanning, cycle counts, and two-step **Inter-Warehouse Transfers** via `In-Transit` virtual location.
- **Advanced Supply Chain:** Demand/supply planning, safety stock & reorder automatic replenishment suggestions, consignment inventory.

### 2.7 Finance, Accounting, AR/AP, Banking, Tax & Treasury
- **General Ledger:** Hierarchical Chart of Accounts (`Asset`, `Liability`, `Equity`, `Revenue`, `Expense`), control accounts (direct posting blocked), multi-dimensional tagging (`Cost Center`, `Department`, `Project`, custom dimensions).
- **Centralized Posting Engine:** Validates period open, balanced debits/credits in base currency, valid accounts, permissions, approvals, and idempotency key inside one PG transaction.
- **AR & AP Subledgers:** Invoice/credit/debit note ledgers, partial & advance payments, multi-invoice payment allocation, realized/unrealized FX gain/loss, historical as-of ageing, automated dunning/collection reminders.
- **Banking & Treasury:** Multi-bank & petty cash accounts, statement import (CSV/OFX/API), rule-based auto-match & manual reconciliation (never duplicating GL entries), cash-flow forecasting, and bank encryption/masking.
- **Tax & Revenue Recognition:** Effective-dated multi-tax groups (GST/VAT/withholding), recoverable vs non-recoverable tax, deferred revenue schedules (ASC 606 / IFRS 15 style milestone/time recognition), automated period-end & year-end closing.

### 2.8 Manufacturing, Fixed Assets, Budgets, Projects & HR
- **Manufacturing & MRP:** Versioned BOMs, Work Centers, Routings, MRP netting (on-hand + scheduled receipts - gross demand - safety stock), Production Orders, component reservation, consumption (`Dr WIP / Cr Raw Material`), scrap/rework, labor/machine overhead, completion (`Dr Finished Goods / Cr WIP`), variance posting, and Preventive Maintenance.
- **Fixed Assets:** Asset categories, acquisitions, Straight-Line & Reducing-Balance depreciation books, monthly depreciation runs, transfers, disposals with gain/loss, QR physical tracking.
- **Budgets & Projects:** Annual/monthly departmental & project budgets with commitment accounting; Projects with WBS tasks, milestones, timesheets, material consumption, milestone/T&M/fixed-price billing, and profitability.
- **HR & Expenses:** Employee profiles (field-secured PII), org hierarchy, attendance, leave accrual/requests, travel & expense claims, employee advances/settlements, and jurisdiction-pluggable Payroll extensions.

### 2.9 Customer Service, Field Service & Portals
- **Service:** Cases linked to Customers, Sales Orders, Invoices, Items, and Serial Numbers; Queues; Business-Calendar SLAs (first-response & resolution with pause/resume & escalation); Knowledge Articles; Email-to-Case.
- **Field Service:** Work orders, technician dispatch, service appointments, asset maintenance history, parts consumption, offline technician mobile mode.
- **Customer & Vendor Self-Service Portals:** Separate portal auth & strict record-scoped policies—customers view quotes/orders/invoices/cases and accept quotes; vendors view RFQs/POs and submit quotes/ASNs/invoices.

### 2.10 Offline-First, Approvals, Workflows, DMS & AI Extensibility
- **Approvals & Workflows:** Versioned sequential/parallel approval matrices with edit-triggered re-routing and SoD checks; visual drag-and-drop workflow designer with allowlisted actions, recursion guards, and retry/DLQ handling.
- **DMS & Templates:** S3-backed versioned documents, folders, access policies, and WYSIWYG PDF templates (quotes, invoices, POs, statements, vouchers) + e-signature hooks.
- **Usability:** Personalized workspaces, recent items, favorites, global quick-create, inline grid edit, bulk edit, Kanban, Calendar, Gantt, hierarchy tree, split-screen, keyboard shortcuts, autosave, draft recovery, and soft-delete Recycle Bin.
- **AI Extensibility:** Permission-respecting AI gateway (invoice OCR extraction, duplicate hints, KB suggestions, NL-to-report-filter, demand/reorder recommendations)—**never** bypassing human approval or server posting rules.
