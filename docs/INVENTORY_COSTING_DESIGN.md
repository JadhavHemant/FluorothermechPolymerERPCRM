# Enterprise CRM + ERP Platform — Inventory Ledger & Costing Design

**Document ID:** DOC-INV-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Ledger-First Inventory Invariants

1. **Authoritative Source:** `stock_movements` (immutable append-only ledger) is the single source of truth. Direct SQL/API updates to item quantity columns are prohibited.
2. **Core Quantity Equations:**
   - $\text{On-Hand Quantity} = \sum \text{stock\_movements.signed\_quantity}$
   - $\text{Available Quantity} = \text{Eligible On-Hand Quantity} - \text{Active Reserved Quantity}$ (excluding `quarantine`, `damaged`, and expired lot bins).
   - $\text{Projected Available} = \text{Available} + \text{Open Approved PO / Production Supply} - \text{Unreserved Open Demand}$ (never double-subtracting reserved demand).
3. **Opening Stock:** Must enter via an approved Opening Stock Adjustment posting (`Dr Inventory / Cr Opening Balance Equity`) creating initial `stock_movements` and `inventory_cost_layers`.

---

## 2. Concurrency & Negative Stock Protection

When multiple users reserve or ship the same item simultaneously (e.g., 10 available, User A and User B both request 8):
1. Sort `(item_id, warehouse_id)` pairs lexicographically to prevent deadlocks.
2. Acquire `SELECT ... FROM inventory_balances WHERE item_id = $1 AND warehouse_id = $2 FOR UPDATE`.
3. Re-read available quantity inside the locked transaction; if `requested > available` and `warehouses.allow_negative_stock = FALSE`, abort with `409 INSUFFICIENT_AVAILABLE_STOCK`.
4. Commit atomically; User A succeeds (`available` becomes `2`), User B receives `409` instead of overselling.

---

## 3. Costing Engines

### 3.1 FIFO (Phase 1 Default)
- **Inbound (`GRN`, `Positive Adjustment`, `Production Output`, `Transfer In`, `Sales Return`):** Inserts a new row into `inventory_cost_layers` with `remaining_quantity = qty`, `unit_cost`, `remaining_value = qty * unit_cost`.
- **Outbound (`Sales Shipment`, `Negative Adjustment`, `Production Consumption`, `Transfer Out`, `Purchase Return`):** Locks open layers (`remaining_quantity > 0`) ordered by `posting_date ASC, created_at ASC, id ASC FOR UPDATE`. Consumes layers sequentially, inserting `inventory_cost_allocations` per layer and summing exact `total_cost` for the COGS GL entry.

### 3.2 Weighted Average & Standard Cost
- **Weighted Average:** Moving average recalculated per inbound receipt: $\text{New Avg Cost} = \frac{\text{Prior Value} + \text{Inbound Value}}{\text{Prior Qty} + \text{Inbound Qty}}$. Outbound movements value at current average cost.
- **Standard Cost:** Movements value at `items.standard_cost`; receipt price differences post automatically to `Purchase Price Variance`.
- **Method Lock:** Changing `items.costing_method` is blocked once `EXISTS (SELECT 1 FROM stock_movements WHERE item_id = $1)`.
