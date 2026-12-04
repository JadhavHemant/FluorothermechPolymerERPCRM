# Enterprise CRM + ERP Platform — Cross-Module Data Reflection Matrix

**Document ID:** DOC-DRM-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Synchronous ACID Reflections vs. Asynchronous Outbox Reflections

- **Synchronous (Same PostgreSQL Transaction):** GL entries, subledger entries (`customer_ledger_entries`, `vendor_ledger_entries`, `bank_ledger_entries`, `tax_ledger_entries`), `stock_movements`, `inventory_balances`, `inventory_cost_layers`, `stock_reservations`, `budget_commitments`, `document_status_history`, `audit_logs`, and `domain_events` insert.
- **Asynchronous (BullMQ consuming `domain_events`):** Notifications (In-App, Email, SMS, WhatsApp, Push), Redis permission/dashboard cache invalidation, Socket.IO live UI refresh, search index updates, outbound webhooks, materialized view refresh triggers, and sync change log notifications.

---

## 2. Complete Cross-Module Data Reflection Matrix

| Business Action | CRM Impact | Sales / Purchase Impact | Inventory / Warehouse Impact | Finance / AR / AP / Budget Impact | Outbox Domain Event | UI / Mobile / Sync / Grafana Reflection |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Lead Qualified** | Creates/links `accounts`, `contacts`, `opportunities`; lead marked `qualified` | None | None | None | `LeadQualified` | CRM views & funnel updated; Sync changelog emitted; Notification to owner |
| **Opportunity Won** | Opportunity `status='won'`, `actual_revenue` saved | Enables Quote/SO creation | None | None (zero revenue recognized) | `OpportunityWon` | CRM win rate & sales pipeline charts updated; Slack/Email alert optional |
| **Sales Quotation Accepted** | Timeline activity logged on Opportunity/Account | Quote `status='accepted'`; ready for SO | None | None | `SalesQuoteAccepted` | Customer portal shows accepted; Sales conversion KPI updated |
| **Sales Order Confirmed** | Linked SO visible on Account/Opportunity 360 | `status='confirmed'`, `reserved_quantity` updated | `stock_reservations` created; `available_quantity` drops; physical unchanged | Credit limit checked; zero GL posting | `SalesOrderConfirmed` + `StockReserved` | Warehouse pick queue notified; Inventory & Sales dashboards update |
| **Purchase Requisition Approved** | None | PR `approval_status='approved'`; ready for RFQ/PO | None | Budget availability checked | `PurchaseRequisitionApproved` | Buyer inbox notified; Procurement cycle KPIs start |
| **Purchase Order Approved** | None | PO `approval_status='approved'` | Projected incoming supply increases | `budget_commitments` created; zero AP GL | `PurchaseOrderApproved` | Vendor portal displays PO; Budget available decreases |
| **Goods Receipt Posted** | None | `purchase_order_lines.received_quantity` & `receipt_status` updated | `stock_movements` (IN), `inventory_cost_layers`, `inventory_balances.on_hand` increase | `Dr Inventory / Cr GRNI` posted to GL | `GoodsReceiptPosted` | Stock valuation & Warehouse receiving dashboards update; Reorder alerts clear |
| **Purchase Invoice Posted** | None | `invoiced_quantity` & `invoice_status` updated; 3-way match recorded | Cost adjustment only if configured | `Dr GRNI + Dr Input Tax / Cr AP`; `vendor_ledger_entries`; commitment converted to actual | `PurchaseInvoicePosted` | AP ageing & budget actuals update; Vendor portal shows bill status |
| **Sales Shipment Posted** | Account fulfillment timeline updated | `shipped_quantity` & `fulfillment_status` updated | `stock_movements` (OUT), reservation consumed, FIFO layers allocated, `on_hand` drops | `Dr COGS / Cr Inventory` posted to GL | `SalesShipmentPosted` | Customer portal shows tracking; Gross margin & inventory dashboards update |
| **Sales Invoice Posted** | Account revenue timeline updated | `invoiced_quantity` & `invoice_status` updated | **Zero duplicate stock movement** | `Dr AR / Cr Sales Revenue + Cr Output Tax`; `customer_ledger_entries` | `SalesInvoicePosted` | AR ageing, P&L revenue, & Tax register update; PDF invoice generated |
| **Customer Payment Posted** | Customer payment timeline updated | Invoice `payment_status` (`partially_paid`/`paid`) updated | None | `Dr Bank / Cr AR`; `customer_payment_applications` reduces `remaining_amount` | `CustomerPaymentPosted` | Bank balance & DSO update; Customer portal reflects zero/reduced due |
| **Vendor Payment Posted** | None | Purchase invoice `payment_status` updated | None | `Dr AP / Cr Bank`; `vendor_payment_applications` reduces `remaining_amount` | `VendorPaymentPosted` | Bank balance & DPO update; Vendor portal reflects payment |
| **Warehouse Transfer Ship/Rec** | None | Transfer order `in_transit` / `received` | Source `-Q` → In-Transit `+Q` → Dest `+Q` (cost preserved) | Zero revenue; optional location reclassification | `TransferPosted` | Warehouse & in-transit dashboards update |
| **Production Consume / Output** | None | Production order material/output progress | Raw mat `-Q` / FG `+Q` + new FG cost layer | Consume: `Dr WIP / Cr Raw Mat`; Output: `Dr FG / Cr WIP` | `ProductionCompleted` | Manufacturing WIP & efficiency dashboards update |
| **Security Role / Scope Changed** | Record visibility recomputed | Document action buttons & APIs restricted | Warehouse access updated | Posting/approval authority updated | `SecurityPolicyChanged` | Redis cache purged; `security_version++`; Socket.IO forces live client refresh |
| **Offline Sync Pushed** | Offline Leads/Contacts/Activities committed | Offline Quote/SO/PR drafts committed | Offline cycle count observations recorded | **Zero offline GL/Stock posting** | `OfflineSyncCompleted` | Sync dashboard metrics & device checkpoint updated |
