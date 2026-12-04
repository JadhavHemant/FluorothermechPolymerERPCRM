# Enterprise CRM + ERP Platform — Entity Relationship Diagrams (ERD)

**Document ID:** DOC-ERD-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Organization, Multi-Tenant & Security ERD

```mermaid
erDiagram
    TENANTS ||--o{ TENANT_SUBSCRIPTIONS : subscribes
    SUBSCRIPTION_PLANS ||--o{ TENANT_SUBSCRIPTIONS : defines
    TENANTS ||--o{ COMPANIES : owns
    CURRENCIES ||--o{ COMPANIES : base_currency
    COUNTRIES ||--o{ COMPANIES : jurisdiction
    COMPANIES ||--o{ BUSINESS_UNITS : contains
    BUSINESS_UNITS ||--o{ BUSINESS_UNITS : parent_hierarchy
    COMPANIES ||--o{ BRANCHES : contains
    COMPANIES ||--o{ DEPARTMENTS : contains
    COMPANIES ||--o{ FINANCIAL_YEARS : defines
    FINANCIAL_YEARS ||--o{ ACCOUNTING_PERIODS : splits

    TENANTS ||--o{ USERS : authenticates
    USERS ||--o{ USER_COMPANY_ACCESS : authorized_for
    COMPANIES ||--o{ USER_COMPANY_ACCESS : grants
    BUSINESS_UNITS ||--o{ TEAMS : owns
    TEAMS ||--o{ TEAM_MEMBERS : includes
    USERS ||--o{ TEAM_MEMBERS : belongs_to

    ROLES ||--o{ ROLE_PERMISSIONS : has
    SECURITY_RESOURCES ||--o{ ROLE_PERMISSIONS : protects
    PERMISSION_ACTIONS ||--o{ ROLE_PERMISSIONS : governs
    ACCESS_SCOPES ||--o{ ROLE_PERMISSIONS : scopes
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : granted_via
    TEAMS ||--o{ TEAM_ROLES : assigned
    ROLES ||--o{ TEAM_ROLES : granted_via
    FIELD_SECURITY_PROFILES ||--o{ FIELD_SECURITY_PERMISSIONS : restricts
    USERS ||--o{ USER_SESSIONS : opens
    USER_SESSIONS ||--o{ REFRESH_TOKENS : rotates
```

---

## 2. CRM to Order-to-Cash ERD

```mermaid
erDiagram
    CAMPAIGNS ||--o{ LEADS : attributes
    LEADS }o--|| ACCOUNTS : qualifies_to
    LEADS }o--|| CONTACTS : qualifies_to
    LEADS ||--o| OPPORTUNITIES : converts_to
    ACCOUNTS ||--o{ CONTACTS : employs
    ACCOUNTS ||--o{ OPPORTUNITIES : engages
    OPPORTUNITIES ||--o{ OPPORTUNITY_LINES : details
    ITEMS ||--o{ OPPORTUNITY_LINES : referenced_by

    ACCOUNTS ||--|| CUSTOMERS : financial_profile
    CUSTOMERS ||--o{ SALES_QUOTES : receives
    OPPORTUNITIES ||--o{ SALES_QUOTES : generates
    SALES_QUOTES ||--o{ SALES_QUOTE_LINES : contains
    SALES_QUOTES ||--o{ SALES_ORDERS : converts_to
    CUSTOMERS ||--o{ SALES_ORDERS : places
    SALES_ORDERS ||--o{ SALES_ORDER_LINES : contains

    SALES_ORDER_LINES ||--o{ STOCK_RESERVATIONS : reserves
    SALES_ORDERS ||--o{ SALES_SHIPMENTS : fulfills
    SALES_SHIPMENTS ||--o{ SALES_SHIPMENT_LINES : ships
    SALES_ORDER_LINES ||--o{ SALES_SHIPMENT_LINES : fulfills_line

    SALES_ORDERS ||--o{ SALES_INVOICES : bills
    SALES_INVOICES ||--o{ SALES_INVOICE_LINES : contains
    SALES_ORDER_LINES ||--o{ SALES_INVOICE_LINES : bills_line
    SALES_SHIPMENT_LINES ||--o{ SALES_INVOICE_LINES : ships_billed

    SALES_ORDERS ||--o{ SALES_RETURN_ORDERS : initiates_return
    SALES_RETURN_ORDERS ||--o{ SALES_RETURN_RECEIPTS : receives_back
    SALES_RETURN_ORDERS ||--o{ SALES_CREDIT_NOTES : credits
```

---

## 3. Procure-to-Pay & Inventory Costing ERD

```mermaid
erDiagram
    BUDGETS ||--o{ BUDGET_COMMITMENTS : reserves
    PURCHASE_REQUISITIONS ||--o{ PURCHASE_REQUISITION_LINES : contains
    PURCHASE_REQUISITIONS ||--o{ PURCHASE_RFQS : sources
    PURCHASE_RFQS ||--o{ VENDOR_QUOTES : collects
    VENDORS ||--o{ VENDOR_QUOTES : submits
    VENDORS ||--o{ VENDOR_BANK_ACCOUNTS : owns

    VENDORS ||--o{ PURCHASE_ORDERS : supplies
    PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_LINES : contains
    PURCHASE_ORDERS ||--o{ BUDGET_COMMITMENTS : commits
    PURCHASE_ORDERS ||--o{ PURCHASE_RECEIPTS : receives
    PURCHASE_RECEIPTS ||--o{ PURCHASE_RECEIPT_LINES : accepts_rejects

    PURCHASE_ORDERS ||--o{ PURCHASE_INVOICES : billed_by
    PURCHASE_INVOICES ||--o{ PURCHASE_INVOICE_LINES : contains
    PURCHASE_INVOICE_LINES ||--o{ PURCHASE_INVOICE_RECEIPT_MATCHES : matches_3way
    PURCHASE_RECEIPT_LINES ||--o{ PURCHASE_INVOICE_RECEIPT_MATCHES : matched_to

    WAREHOUSES ||--o{ WAREHOUSE_BINS : contains
    ITEMS ||--o{ STOCK_MOVEMENTS : tracks_qty_cost
    WAREHOUSES ||--o{ STOCK_MOVEMENTS : located_at
    STOCK_MOVEMENTS ||--o| INVENTORY_COST_LAYERS : creates_inbound_layer
    STOCK_MOVEMENTS ||--o{ INVENTORY_COST_ALLOCATIONS : consumes_outbound
    INVENTORY_COST_LAYERS ||--o{ INVENTORY_COST_ALLOCATIONS : allocates_fifo
    ITEMS ||--o{ INVENTORY_BALANCES : projects
    WAREHOUSES ||--o{ INVENTORY_BALANCES : projects
```

---

## 4. Finance, Double-Entry GL, AR, AP & Banking ERD

```mermaid
erDiagram
    GL_ACCOUNTS ||--o{ GL_ACCOUNTS : hierarchy
    ACCOUNTING_PERIODS ||--o{ POSTING_TRANSACTIONS : governs
    POSTING_TRANSACTIONS ||--o{ GL_ENTRIES : groups_balanced
    GL_ACCOUNTS ||--o{ GL_ENTRIES : posts_to
    JOURNAL_HEADERS ||--o{ JOURNAL_LINES : contains
    JOURNAL_LINES ||--o| GL_ENTRIES : posts_as

    POSTING_TRANSACTIONS ||--o{ CUSTOMER_LEDGER_ENTRIES : creates
    CUSTOMERS ||--o{ CUSTOMER_LEDGER_ENTRIES : owes
    CUSTOMERS ||--o{ CUSTOMER_PAYMENTS : pays
    CUSTOMER_LEDGER_ENTRIES ||--o{ CUSTOMER_PAYMENT_APPLICATIONS : settles_invoice

    POSTING_TRANSACTIONS ||--o{ VENDOR_LEDGER_ENTRIES : creates
    VENDORS ||--o{ VENDOR_LEDGER_ENTRIES : owed_to
    VENDORS ||--o{ VENDOR_PAYMENTS : paid_to
    VENDOR_LEDGER_ENTRIES ||--o{ VENDOR_PAYMENT_APPLICATIONS : settles_bill

    BANK_ACCOUNTS ||--|| GL_ACCOUNTS : maps_to
    BANK_ACCOUNTS ||--o{ BANK_LEDGER_ENTRIES : records
    BANK_ACCOUNTS ||--o{ BANK_STATEMENTS : imports
    BANK_STATEMENTS ||--o{ BANK_STATEMENT_LINES : details
    BANK_STATEMENT_LINES ||--o{ BANK_RECONCILIATION_MATCHES : matches
    BANK_LEDGER_ENTRIES ||--o{ BANK_RECONCILIATION_MATCHES : reconciled_by
```

---

## 5. Manufacturing, Service, Outbox & Offline Sync ERD

```mermaid
erDiagram
    ITEMS ||--o{ BILLS_OF_MATERIALS : produces
    BILLS_OF_MATERIALS ||--o{ BOM_LINES : requires_components
    WORK_CENTERS ||--o{ ROUTING_OPERATIONS : executes
    PRODUCTION_ORDERS ||--o{ PRODUCTION_MATERIALS : consumes
    PRODUCTION_ORDERS ||--o{ PRODUCTION_OUTPUTS : completes

    CUSTOMERS ||--o{ CASES : raises
    SLAS ||--o{ SLA_KPI_INSTANCES : measures
    CASES ||--o{ SLA_KPI_INSTANCES : tracks
    QUEUES ||--o{ QUEUE_ITEMS : routes

    TENANTS ||--o{ DOMAIN_EVENTS : outbox
    DOMAIN_EVENTS ||--o{ PROCESSED_EVENTS : consumed_idempotently
    USERS ||--o{ REGISTERED_DEVICES : registers
    REGISTERED_DEVICES ||--o{ SYNC_OPERATIONS : pushes
    REGISTERED_DEVICES ||--o{ SYNC_CHECKPOINTS : tracks_pull
    SYNC_OPERATIONS ||--o| SYNC_CONFLICTS : flags_mismatch
```
