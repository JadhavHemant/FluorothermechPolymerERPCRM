# Enterprise CRM + ERP Platform — Business Process Flows

**Document ID:** DOC-BPF-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. End-to-End Lead-to-Cash (CRM → Sales → Warehouse → Finance)

```mermaid
flowchart LR
    L["Lead (New/Working)"] -->|Qualify TX| AC["Account & Contact (Reuse or Create)"]
    AC --> OPP["Opportunity (BPF: Qualify → Develop → Propose → Close)"]
    OPP -->|Win| QT["Sales Quotation (Draft → Approved → Accepted)"]
    QT -->|Convert| SO["Sales Order (Draft → Confirmed)"]
    SO -->|Reserve TX| RES["Stock Reservation (No Physical Stock Drop)"]
    RES --> PICK["Warehouse Pick & Pack"]
    PICK -->|Post Shipment TX| SHP["Sales Shipment (Stock -20, FIFO COGS GL)"]
    SO -->|Bill| INV["Sales Invoice (AR + Rev + Output Tax GL, No Stock Dup)"]
    INV --> PAY["Customer Payment & Application (Bank + AR -)"]
```

### Mandatory Business Rules
1. **Lead Qualification:** Executes inside a single PostgreSQL transaction. Checks duplicates on email/phone/company; allows linking existing `accounts`/`contacts` or creating new ones; creates `opportunities` linked via `originating_lead_id`; prevents duplicate qualification.
2. **Opportunity Won:** Records `actual_revenue` and `actual_close_date`; enables quotation/order creation; **never** recognizes accounting revenue.
3. **Sales Order Confirmation:** Checks customer `is_credit_blocked` and `credit_limit`; reserves eligible inventory (`stock_reservations`) without reducing physical stock.
4. **Shipment vs. Invoice Separation:** Shipment posting reduces physical stock, consumes reservation, allocates FIFO cost layers, and posts `Dr COGS / Cr Inventory`. Invoice posting creates `customer_ledger_entries`, `Dr AR / Cr Sales Revenue / Cr Output Tax`, and updates `invoiced_quantity` without touching stock again.

---

## 2. End-to-End Procure-to-Pay (Requisition → RFQ → PO → GRN → 3-Way Match → Payment)

```mermaid
flowchart LR
    PR["Purchase Requisition"] -->|Budget Check + Approval| RFQ["RFQ (Multi-Vendor)"]
    RFQ --> VQ["Vendor Quotations & Evaluation"]
    VQ -->|Select Winner| PO["Purchase Order"]
    PO -->|Approve TX| CMT["Budget Commitment + Expected Supply"]
    CMT -->|Receive + QC| GRN["Goods Receipt (Accepted Stock + Cost Layer + Dr Inv / Cr GRNI)"]
    GRN --> MATCH["3-Way Match (PO vs GRN vs Vendor Invoice)"]
    MATCH -->|Post Invoice TX| PINV["Purchase Invoice (Dr GRNI + Dr Input Tax / Cr AP)"]
    PINV -->|Approve + Pay TX| VPAY["Vendor Payment & Application (Dr AP / Cr Bank)"]
```

---

## 3. Manufacturing & MRP Flow
1. **MRP Run:** Evaluates `on_hand + scheduled_po_receipts + scheduled_production - active_reservations - safety_stock` → generates Purchase Requisition or Production Order suggestions.
2. **Production Order Release:** Reserves raw materials (`stock_reservations`).
3. **Material Consumption:** Posts outbound `stock_movements` for raw materials + `Dr Work in Progress / Cr Raw Material Inventory`.
4. **Routing & Labor/Machine Capture:** Accumulates operation costs into WIP.
5. **Production Output:** Posts inbound `stock_movements` + `inventory_cost_layers` for finished goods + `Dr Finished Goods Inventory / Cr Work in Progress` + variance entries.

---

## 4. Warehouse Transfer Flow (Intra-Company)
`Source Warehouse → Transfer Shipment (Source -qty, In-Transit +qty) → Transfer Receipt (In-Transit -qty, Dest +qty)`
- Preserves original FIFO layer unit cost across warehouses.
- Generates **zero** sales revenue.
- Prevents duplicate receipt or receiving more than `remaining_in_transit_quantity`.

---

## 5. Customer Service & SLA Flow
`Case Created (Portal / Email-to-Case / Agent) → Queue Assignment → Business Calendar SLA Start (First Response & Resolution) → Pause on Waiting-Customer → Escalate on Warning/Breach → Resolve & Knowledge Link → Reopen Guard`

---

## 6. Dynamic Approval & Metadata Publish Flows
- **Approval Edit Guard:** Editing a monitored field (e.g., `total_amount`, `vendor_id`, `department_id`) during `pending` approval marks prior `approval_instances` `superseded`, preserves `approval_actions` history, recalculates route, and bumps `document_version`.
- **Metadata Publish Flow:** `Draft Sandbox → Schema/Rule/Dependency Validation → Version Snapshot → Publish to Live Registry → Cache Invalidation & Client Metadata Sync Pull`.
