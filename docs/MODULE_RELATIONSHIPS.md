# Enterprise CRM + ERP Platform — Module Relationships & Dependency Map

**Document ID:** DOC-MOD-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Layered Module Dependency Graph

```mermaid
flowchart LR
    subgraph L0["Layer 0: Platform & Identity"]
        PLT["Platform / Outbox / Audit / DMS"]
        ORG["Tenants & Organization"]
        SAAS["SaaS Licensing & Quotas"]
        SEC["Auth & Dynamic RBAC/ABAC"]
        META["Low-Code Metadata & Rules"]
    end

    subgraph L1["Layer 1: Shared Master Data & Engines"]
        MDM["Shared Master Data (Items, UoM, Customers, Vendors, Prices, Tax, Currencies)"]
        APR["Dynamic Approval Engine"]
        WFL["Workflow & Notification Engine"]
        FIN_CORE["Finance Core & Posting Engine"]
        INV_CORE["Inventory Ledger & Costing Engine"]
    end

    subgraph L2["Layer 2: Operational Modules"]
        CRM["CRM (Leads, Opportunities, Campaigns, Customer 360)"]
        SLS["Sales (Quotes, Orders, Shipments, Invoices, Returns)"]
        PUR["Purchase (Requisitions, RFQ, PO, Receipts, 3-Way Match)"]
        WMS["Warehouse (Bins, Putaway, Pick, Pack, Transfers, Counts)"]
        FIN_SUB["AR / AP / Banking / Treasury / Tax Ledgers"]
    end

    subgraph L3["Layer 3: Extended ERP & Service"]
        MFG["Manufacturing & MRP"]
        AST["Fixed Assets"]
        BUD["Budgets & Cost Centers"]
        PRJ["Projects & Timesheets"]
        HR["HR & Expenses"]
        CS["Customer & Field Service + Portals"]
    end

    subgraph L4["Layer 4: Edge, Sync & Analytics"]
        SYNC["Offline Sync (IndexedDB & SQLite)"]
        MOB["React Native Mobile App"]
        GRF["Grafana Analytics & Reporting Schema"]
    end

    ORG --> SAAS
    ORG --> SEC
    SEC --> META
    PLT --> FIN_CORE
    PLT --> INV_CORE
    ORG --> MDM
    MDM --> FIN_CORE
    MDM --> INV_CORE

    CRM --> MDM
    CRM --> SLS
    SLS --> INV_CORE
    SLS --> FIN_SUB
    PUR --> BUD
    PUR --> APR
    PUR --> INV_CORE
    PUR --> FIN_SUB
    WMS --> INV_CORE
    FIN_SUB --> FIN_CORE

    MFG --> INV_CORE
    MFG --> FIN_CORE
    AST --> FIN_CORE
    BUD --> FIN_CORE
    PRJ --> HR
    PRJ --> INV_CORE
    PRJ --> FIN_CORE
    HR --> APR
    HR --> FIN_CORE
    CS --> CRM
    CS --> SLS
    CS --> INV_CORE

    SYNC --> SEC
    SYNC --> CRM
    SYNC --> SLS
    SYNC --> PUR
    SYNC --> WMS
    SYNC --> CS
    MOB --> SYNC
    GRF --> FIN_CORE
    GRF --> INV_CORE
    GRF --> CRM
    GRF --> SYNC
```

---

## 2. Cross-Module Integration Contracts

| Source Module | Target Module | Integration Mechanism | Data / Boundary Rule |
| :--- | :--- | :--- | :--- |
| **CRM (`accounts`, `contacts`)** | **Sales / AR (`customers`)** | FK `customers.account_id` + `CustomerPromotionService` | Prospect Account becomes Financial Customer by linking profile—never duplicating address/contact masters |
| **CRM (`opportunities`)** | **Sales (`sales_quotes`, `sales_orders`)** | `OpportunityWon` + conversion endpoint | Copies items/prices to Quote/Order; winning an Opportunity **never** posts GL revenue |
| **Sales (`sales_orders`)** | **Inventory (`stock_reservations`)** | Synchronous PG TX (`confirm`/`reserve`) | Reserves `available_quantity` without changing physical `on_hand_quantity` |
| **Sales (`sales_shipments`)** | **Inventory & Finance** | Synchronous PG TX (`postShipment`) | Consumes reservations, reduces FIFO layers, posts `Dr COGS / Cr Inventory` |
| **Sales (`sales_invoices`)** | **AR & Finance (`gl_entries`)** | Synchronous PG TX (`postSalesInvoice`) | Posts `Dr AR / Cr Revenue / Cr Output Tax` and `customer_ledger_entries`; no duplicate stock movement |
| **Purchase (`purchase_requisitions`, `purchase_orders`)** | **Budgets & Approvals** | Synchronous PG TX (`submit`/`approve`) | Validates budget availability; creates `budget_commitments` on PO approval |
| **Purchase (`purchase_receipts`)** | **Inventory & Finance** | Synchronous PG TX (`postReceipt`) | Adds `stock_movements` + `inventory_cost_layers`; posts `Dr Inventory / Cr GRNI` |
| **Purchase (`purchase_invoices`)** | **AP, Budgets & Finance** | Synchronous PG TX (`postPurchaseInvoice`) | 3-way match clears `GRNI`, converts commitment to actual expense, posts `Input Tax` + `AP` |
| **Manufacturing (`production_orders`)** | **Inventory & Finance** | Synchronous PG TX (`consume`/`output`) | Consumption: `Dr WIP / Cr Raw Material`; Output: `Dr Finished Goods / Cr WIP` |
| **All Operational Modules** | **Notifications, Search, Cache, Grafana, Webhooks** | Transactional Outbox (`domain_events`) → BullMQ | Async eventual delivery; idempotent consumers (`processed_events`) |
| **SaaS Licensing** | **All Modules** | Entitlement Guard Middleware | Both `tenant_entitlements` AND user `AuthorizationEngine` must allow access |
