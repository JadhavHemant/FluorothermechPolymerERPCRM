# Bill of Materials (BOM) & Production Orders — End-to-End Working Guide

**Document ID:** DOC-BOM-001  
**Date:** 2026-12-04  
**Scope:** Current implementation in `ERPCRMServer` + `clientui`  

---

## 1. High-Level Concept: Why BOM Creation Does Not Immediately Change Stock

A **Bill of Materials (`BOM`)** is a **manufacturing recipe** (master data) that defines:
- **What finished product** is produced (`BOM.ProductId`, `BOM.Quantity` base batch size)
- **Which raw materials / components** are needed to produce it (`BOMItems`: `ProductId`, `Quantity`, `UnitCost`, `WastagePercent`)

Because a BOM is only a recipe template, **creating a BOM record does NOT change inventory quantities, stock movements, or accounting entries**.  
Its values reflect across inventory only when a **Production Order** linked to that BOM (`ProductionOrders.BOMId`) is transitioned to **`Completed`**.

---

## 2. End-to-End Architecture & Data Flow

```mermaid
flowchart TD
    UI_BOM["UI: /ERP/BOM (BomPage.jsx)"] -->|POST /api/erp/bom| CTRL_BOM["production.js -> createBOM()"]
    CTRL_BOM -->|INSERT| TBL_BOM[("BOM & BOMItems tables")]

    UI_PO["UI: /ERP/ProductionOrders (ProductionOrdersPage.jsx)"] -->|POST /api/erp/production-orders| CTRL_PO["production.js -> createProductionOrder()"]
    CTRL_PO -->|INSERT| TBL_PO[("ProductionOrders table")]

    UI_PO -->|PUT /api/erp/production-orders/:id/status (Status = 'Completed')| CTRL_STATUS["production.js -> updateProductionOrderStatus()"]
    CTRL_STATUS -->|BEGIN TX| SYNC["stockSyncService.js -> applyProductionOrderTransition()"]

    SYNC -->|1. Read BOM & BOMItems| TBL_BOM
    SYNC -->|2. Deduct Raw Materials (OUT)| ADJ_OUT["adjustWarehouseStock()"]
    SYNC -->|3. Add Finished Goods (IN)| ADJ_IN["adjustWarehouseStock()"]

    ADJ_OUT --> PSW[("ProductStockPerWarehouse (Quantity -= consumeQty)")]
    ADJ_IN --> PSW2[("ProductStockPerWarehouse (Quantity += producedQty)")]
    ADJ_OUT --> SM[("StockMovements (ChangeType = 'OUT')")]
    ADJ_IN --> SM2[("StockMovements (ChangeType = 'IN')")]
    ADJ_OUT --> PRD[("Products (StockQuantity recalculated)")]
    ADJ_IN --> PRD
```

---

## 3. Step-by-Step Code Execution

### Step 1: Creating a BOM Record
- **Frontend UI:** [BomPage.jsx](file:///E:/pro/clientui/src/features/inventory/pages/production/BomPage.jsx) (route `/ERP/BOM`) using [InventoryWorkspace.jsx](file:///E:/pro/clientui/src/features/inventory/components/InventoryWorkspace.jsx).
- **Endpoint:** `POST /api/erp/bom` ([erpModules.routes.js](file:///E:/pro/ERPCRMServer/routes/Inventory/erpModules/erpModules.routes.js#L74)) → [`createBOM`](file:///E:/pro/ERPCRMServer/controllers/InventoryApis/production.js#L6-L43).
- **What Happens:**
  1. Validates `ProductId` is present (returns `400` if missing).
  2. Auto-generates `BOMCode` as `BOM-${Date.now()}` if omitted.
  3. Inserts a header row into `"BOM"` ([Production.js](file:///E:/pro/ERPCRMServer/Models/InventoryManagement/Production.js#L3-L27)).
  4. If `Items` array is included in the request body, loops over each item with a `ProductId` and inserts component rows into `"BOMItems"` ([Production.js](file:///E:/pro/ERPCRMServer/Models/InventoryManagement/Production.js#L29-L50)).
  5. Returns `201 Created` with `{ Id, BOMCode }`.

### Step 2: Creating a Production Order
- **Frontend UI:** [ProductionOrdersPage.jsx](file:///E:/pro/clientui/src/features/inventory/pages/production/ProductionOrdersPage.jsx) (route `/ERP/ProductionOrders`).
- **Endpoint:** `POST /api/erp/production-orders` → [`createProductionOrder`](file:///E:/pro/ERPCRMServer/controllers/InventoryApis/production.js#L131-L178).
- **What Happens:**
  1. Validates `ProductId` is present.
  2. Auto-generates `OrderNumber` as `PRD-${Date.now()}` if omitted.
  3. Inserts a row into `"ProductionOrders"` with `BOMId`, `ProductId`, `PlannedQuantity`, `WarehouseId`, and default `Status = 'Planned'`.
  4. **No stock changes happen yet** while status is `Pending`, `Planned`, or `In Progress`.

### Step 3: Completing the Production Order (Where Reflections Happen)
- **Endpoint:** `PUT /api/erp/production-orders/:id/status` → [`updateProductionOrderStatus`](file:///E:/pro/ERPCRMServer/controllers/InventoryApis/production.js#L213-L244).
- **Service:** [`applyProductionOrderTransition`](file:///E:/pro/ERPCRMServer/services/stockSyncService.js#L460-L547) inside a PostgreSQL `BEGIN ... COMMIT` transaction with `SELECT ... FOR UPDATE` row locking.
- **Trigger Condition:** `prevStatus !== "Completed" && nextStatus === "Completed" && effectiveProducedQty > 0`
  - `effectiveProducedQty` uses `ProducedQuantity` if passed, otherwise existing `ProducedQuantity`, otherwise `PlannedQuantity`.
  - Target warehouse is resolved via `resolveWarehouseId(client, po.ProductId, warehouseId || po.WarehouseId, po.CompanyId)`. If no active warehouse exists, throws `"Active warehouse required to complete production order"` and rolls back.

#### Exact Calculation Formulas
1. **Batch Scale Factor:**
   - `bomBaseQty = Math.max(1, Number(BOM.Quantity || 1))`
   - `scale = effectiveProducedQty / bomBaseQty`
2. **Per-Component Consumption Quantity (`BOMItems`):**
   - `wastageFactor = 1 + Number(comp.WastagePercent || 0) / 100`
   - `consumeQty = Math.ceil(Number(comp.Quantity || 0) * scale * wastageFactor)`
3. **Stock Adjustment (`adjustWarehouseStock`):**
   - **Raw Materials (`OUT`):** Locks `"ProductStockPerWarehouse"` (`FOR UPDATE`), verifies sufficient stock (`allowNegative = false`), subtracts `consumeQty`, inserts `"StockMovements"` (`ChangeType = 'OUT'`, `Quantity = consumeQty`, `Reason = 'Production Order <OrderNumber> material consumption'`), and recalculates `"Products"."StockQuantity"` via `syncProductTotalStock`.
   - **Finished Good (`IN`):** Locks/inserts `"ProductStockPerWarehouse"`, adds `effectiveProducedQty`, inserts `"StockMovements"` (`ChangeType = 'IN'`, `Quantity = effectiveProducedQty`, `Reason = 'Production Order <OrderNumber> finished goods'`), and recalculates `"Products"."StockQuantity"`.
   - Updates `"ProductionOrders"` with `Status = 'Completed'`, `ProducedQuantity`, `RejectedQuantity`, and `ActualEndDate`.

---

## 4. Illustrative Example

Suppose you create:
- **BOM (`BOM-LAPTOP`):** Finished Product = `Laptop`, `BOM.Quantity = 1`
  - Component 1: `Motherboard`, `Quantity = 1`, `WastagePercent = 0`
  - Component 2: `RAM 8GB`, `Quantity = 2`, `WastagePercent = 10`
- **Production Order (`PRD-1001`):** Linked to `BOMId`, `PlannedQuantity = 5`, `WarehouseId = 1`
- **Action:** Update status to **`Completed`** (`ProducedQuantity = 5`):
  - `scale = 5 / 1 = 5`
  - `Motherboard` consumed = `ceil(1 * 5 * 1.00) = 5` (`OUT`)
  - `RAM 8GB` consumed = `ceil(2 * 5 * 1.10) = 11` (`OUT`)
  - `Laptop` produced = `5` (`IN`)

---

## 5. Where to Check Reflections (UI, API & Database)

| Check Area | UI Route / Screen | Backend API Endpoint | Database Table & Columns |
| :--- | :--- | :--- | :--- |
| **BOM Header & Lines** | `/ERP/BOM` | `GET /api/erp/bom` & `GET /api/erp/bom/:id` | `"BOM"` & `"BOMItems"` |
| **Production Order Status** | `/ERP/ProductionOrders` | `GET /api/erp/production-orders` | `"ProductionOrders"` (`Status`, `ProducedQuantity`, `ActualEndDate`) |
| **Warehouse Stock** | Product Stock page | `GET /api/product-stock` | `"ProductStockPerWarehouse"` (`Quantity`, `AvailableQuantity`) |
| **Product Master Total** | Products page | `GET /api/products` | `"Products"` (`StockQuantity`) |
| **Stock Audit Trail** | Stock Movements page | `GET /api/stock-movements` | `"StockMovements"` (`ChangeType`, `Quantity`, `Reason`) |

### Verification SQL Queries
```sql
-- 1. Inspect BOM and its component lines
SELECT b."Id", b."BOMCode", b."ProductId", b."Quantity" AS "BatchQty",
       bi."ProductId" AS "ComponentProductId", bi."Quantity" AS "CompQty", bi."WastagePercent"
FROM "BOM" b
LEFT JOIN "BOMItems" bi ON bi."BOMId" = b."Id" AND bi."IsDeleted" = false
WHERE b."IsDeleted" = false
ORDER BY b."Id" DESC;

-- 2. Inspect StockMovements generated by a Production Order
SELECT sm."Id", p."ProductName", sm."WarehouseId", sm."ChangeType", sm."Quantity", sm."Reason", sm."CreatedAt"
FROM "StockMovements" sm
JOIN "Products" p ON p."Id" = sm."ProductId"
WHERE sm."Reason" LIKE 'Production Order %'
ORDER BY sm."Id" DESC;

-- 3. Verify Warehouse Stock vs Products.StockQuantity
SELECT p."Id", p."ProductName", p."StockQuantity",
       COALESCE(SUM(psw."Quantity"), 0) AS "WarehouseSum"
FROM "Products" p
LEFT JOIN "ProductStockPerWarehouse" psw ON psw."ProductId" = p."Id"
GROUP BY p."Id", p."ProductName", p."StockQuantity";
```

---

## 6. Known Gaps & Limitations in the Current Codebase

1. **BOM UI Missing Component (`Items`) Editor:** [BomPage.jsx](file:///E:/pro/clientui/src/features/inventory/pages/production/BomPage.jsx#L22-L29) only exposes header fields (`BOMCode`, `ProductId`, `ProductName`, `Version`, `Quantity`, `Description`). Rows created from the UI have zero `"BOMItems"` unless `Items` are sent via API.
2. **Production Order UI Missing `BOMId` & `WarehouseId`:** [ProductionOrdersPage.jsx](file:///E:/pro/clientui/src/features/inventory/pages/production/ProductionOrdersPage.jsx#L23-L31) does not include `BOMId` or `WarehouseId` inputs, so orders created through that form have `BOMId = NULL` and skip raw-material consumption.
3. **Update BOM Route Not Mounted:** [`updateBOM`](file:///E:/pro/ERPCRMServer/controllers/InventoryApis/production.js#L86-L116) exists in `production.js`, but `PUT /api/erp/bom/:id` is not registered in [erpModules.routes.js](file:///E:/pro/ERPCRMServer/routes/Inventory/erpModules/erpModules.routes.js#L73-L78).
4. **No Accounting / WIP GL Reflection Yet:** Completing a Production Order updates inventory (`ProductStockPerWarehouse`, `Products`, `StockMovements`) but does **not** post Work-in-Progress (`WIP`), Raw Material, or Finished Goods journal entries into `"JournalEntry"` / `"ChartOfAccounts"`.
5. **No Intermediate Material Reservation or Scrap/Rework Ledger:** Materials are deducted only at `Completed` rather than reserved on `Planned`/`In Progress`, and `RejectedQuantity` is recorded on `"ProductionOrders"` without separate scrap stock/GL accounting.
