const { appPool } = require("../config/db");

/**
 * Recalculate and synchronize total stock across all warehouses into Products."StockQuantity".
 * Must be called inside an open transaction client.
 */
const syncProductTotalStock = async (client, productId) => {
  if (!productId) return 0;
  await client.query(`SELECT "Id" FROM "Products" WHERE "Id" = $1 FOR UPDATE`, [productId]);
  const sumRes = await client.query(
    `SELECT COALESCE(SUM("Quantity"), 0)::INT AS total
     FROM "ProductStockPerWarehouse"
     WHERE "ProductId" = $1`,
    [productId]
  );
  const total = Number(sumRes.rows[0]?.total || 0);
  await client.query(
    `UPDATE "Products" SET "StockQuantity" = $1, "UpdatedAt" = CURRENT_TIMESTAMP WHERE "Id" = $2`,
    [total, productId]
  );
  return total;
};

/**
 * Resolve a WarehouseId for stock operations when caller didn't explicitly supply one.
 */
const resolveWarehouseId = async (client, productId, preferredWarehouseId = null, companyId = null) => {
  if (preferredWarehouseId) return Number(preferredWarehouseId);

  if (productId) {
    const stockWh = await client.query(
      `SELECT "WarehouseId"
       FROM "ProductStockPerWarehouse"
       WHERE "ProductId" = $1
       ORDER BY "Quantity" DESC, "Id" ASC
       LIMIT 1`,
      [productId]
    );
    if (stockWh.rows.length > 0 && stockWh.rows[0].WarehouseId) {
      return Number(stockWh.rows[0].WarehouseId);
    }
  }

  const whQuery = companyId
    ? `SELECT "Id" FROM "Warehouses" WHERE "CompanyId" = $1 AND "IsActive" = TRUE ORDER BY "Id" ASC LIMIT 1`
    : `SELECT "Id" FROM "Warehouses" WHERE "IsActive" = TRUE ORDER BY "Id" ASC LIMIT 1`;
  const whRes = await client.query(whQuery, companyId ? [companyId] : []);
  if (whRes.rows.length > 0) {
    return Number(whRes.rows[0].Id);
  }
  return null;
};

/**
 * Atomically lock and adjust warehouse stock, optional batch quantity, optional serial statuses,
 * log StockMovements, and sync Products."StockQuantity".
 */
const adjustWarehouseStock = async (
  client,
  {
    productId,
    warehouseId,
    quantityDelta = 0,
    reservedDelta = 0,
    changeType = "ADJUSTMENT",
    reason = "",
    userId = null,
    batchId = null,
    serialIds = [],
    serialStatus = null,
    allowNegative = false,
  }
) => {
  const qtyDelta = Math.round(Number(quantityDelta) || 0);
  const resDelta = Math.round(Number(reservedDelta) || 0);

  if (!productId || !warehouseId) {
    throw new Error("ProductId and WarehouseId are required for stock adjustment");
  }

  // Row-level lock on ProductStockPerWarehouse row
  const lockRes = await client.query(
    `SELECT "Id", "Quantity", "ReservedQuantity"
     FROM "ProductStockPerWarehouse"
     WHERE "ProductId" = $1 AND "WarehouseId" = $2
     FOR UPDATE`,
    [productId, warehouseId]
  );

  let currentQty = 0;
  let currentReserved = 0;

  if (lockRes.rows.length > 0) {
    currentQty = Number(lockRes.rows[0].Quantity || 0);
    currentReserved = Number(lockRes.rows[0].ReservedQuantity || 0);

    if (resDelta > 0 && currentQty - currentReserved < resDelta && !allowNegative) {
      throw new Error(
        `Insufficient available stock to reserve product #${productId} (Available: ${currentQty - currentReserved}, Requested: ${resDelta})`
      );
    }

    const nextQty = currentQty + qtyDelta;
    if (qtyDelta < 0 && nextQty < 0 && !allowNegative) {
      throw new Error(
        `Insufficient stock for product #${productId} in warehouse #${warehouseId} (Available: ${currentQty}, Requested: ${Math.abs(qtyDelta)})`
      );
    }

    const nextReserved = Math.max(0, currentReserved + resDelta);
    const finalQty = allowNegative ? Math.max(0, nextQty) : nextQty;

    await client.query(
      `UPDATE "ProductStockPerWarehouse"
       SET "Quantity" = $1,
           "ReservedQuantity" = $2,
           "LastRestocked" = CASE WHEN $3 > 0 THEN CURRENT_TIMESTAMP ELSE "LastRestocked" END,
           "UpdatedAt" = CURRENT_TIMESTAMP
       WHERE "Id" = $4`,
      [finalQty, nextReserved, qtyDelta, lockRes.rows[0].Id]
    );
  } else {
    if (qtyDelta < 0 && !allowNegative) {
      throw new Error(
        `No stock found for product #${productId} in warehouse #${warehouseId}`
      );
    }
    if (resDelta > 0 && !allowNegative) {
      throw new Error(
        `No stock available to reserve for product #${productId} in warehouse #${warehouseId}`
      );
    }

    const initialQty = Math.max(0, qtyDelta);
    const initialReserved = Math.max(0, resDelta);
    await client.query(
      `INSERT INTO "ProductStockPerWarehouse"
         ("ProductId", "WarehouseId", "Quantity", "ReservedQuantity", "LastRestocked")
       VALUES ($1, $2, $3, $4, CASE WHEN $3 > 0 THEN CURRENT_TIMESTAMP ELSE NULL END)`,
      [productId, warehouseId, initialQty, initialReserved]
    );
  }

  // Synchronize batch quantity with row lock if BatchId supplied
  if (batchId && qtyDelta !== 0) {
    const batchRes = await client.query(
      `SELECT "Id", "Quantity" FROM "Batches" WHERE "Id" = $1 FOR UPDATE`,
      [batchId]
    );
    if (batchRes.rows.length > 0) {
      const curBatchQty = Number(batchRes.rows[0].Quantity || 0);
      const nextBatchQty = curBatchQty + qtyDelta;
      if (qtyDelta < 0 && nextBatchQty < 0 && !allowNegative) {
        throw new Error(
          `Insufficient batch #${batchId} stock (Available: ${curBatchQty}, Requested: ${Math.abs(qtyDelta)})`
        );
      }
      await client.query(
        `UPDATE "Batches"
         SET "Quantity" = $1,
             "IsActive" = CASE WHEN $1 > 0 THEN TRUE ELSE "IsActive" END,
             "UpdatedAt" = CURRENT_TIMESTAMP
         WHERE "Id" = $2`,
        [Math.max(0, nextBatchQty), batchId]
      );
    }
  }

  // Synchronize serial number status if provided
  if (Array.isArray(serialIds) && serialIds.length > 0 && serialStatus) {
    await client.query(
      `UPDATE "SerialNumbers"
       SET "Status" = $1, "UpdatedAt" = CURRENT_TIMESTAMP
       WHERE "Id" = ANY($2::int[])`,
      [serialStatus, serialIds.map((x) => Number(x)).filter(Boolean)]
    );
  }

  // Log immutable StockMovements audit row when physical quantity changed
  if (qtyDelta !== 0) {
    const normalizedType = ["IN", "OUT", "ADJUSTMENT", "TRANSFER"].includes(String(changeType).toUpperCase())
      ? String(changeType).toUpperCase()
      : "ADJUSTMENT";

    await client.query(
      `INSERT INTO "StockMovements" ("ProductId", "WarehouseId", "ChangeType", "Quantity", "Reason", "CreatedBy")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [productId, warehouseId, normalizedType, Math.abs(qtyDelta), reason || null, userId]
    );
  }

  await syncProductTotalStock(client, productId);
};

/**
 * Transition a SalesOrder status cleanly with stock reservation / fulfillment / release.
 */
const applySalesOrderStatusTransition = async (
  client,
  { salesOrderId, nextStatus, warehouseId = null, userId = null }
) => {
  const soRes = await client.query(
    `SELECT * FROM "SalesOrders" WHERE "Id" = $1 AND "IsDeleted" = FALSE FOR UPDATE`,
    [salesOrderId]
  );
  if (soRes.rows.length === 0) return null;

  const order = soRes.rows[0];
  const prevStatus = order.Status || "Draft";

  if (prevStatus !== nextStatus) {
    const reservedStates = new Set(["Confirmed", "Processing"]);
    const fulfilledStates = new Set(["Shipped", "Delivered"]);
    const releasedStates = new Set(["Draft", "Pending", "Cancelled", "Returned"]);

    const wasReserved = reservedStates.has(prevStatus);
    const wasFulfilled = fulfilledStates.has(prevStatus);
    const willReserve = reservedStates.has(nextStatus);
    const willFulfill = fulfilledStates.has(nextStatus);
    const willRelease = releasedStates.has(nextStatus);

    const itemsRes = await client.query(
      `SELECT * FROM "SalesOrderItems" WHERE "SalesOrderId" = $1`,
      [salesOrderId]
    );

    if (itemsRes.rows.length > 0) {
      // Check if an active DeliveryChallan already dispatched items for this order
      const dcRes = await client.query(
        `SELECT "Id" FROM "DeliveryChallans"
         WHERE "SalesOrderId" = $1
           AND COALESCE("IsDeleted", FALSE) = FALSE
           AND "Status" IN ('Dispatched', 'In Transit', 'Delivered')
         LIMIT 1`,
        [salesOrderId]
      );
      const alreadyDispatchedByChallan = dcRes.rows.length > 0;

      for (const item of itemsRes.rows) {
        const qty = Math.round(Number(item.Quantity) || 0);
        if (!item.ProductId || qty <= 0) continue;

        const targetWh = await resolveWarehouseId(client, item.ProductId, warehouseId, order.CompanyId);
        if (!targetWh) continue;

        if (!wasReserved && !wasFulfilled && willReserve) {
          await adjustWarehouseStock(client, {
            productId: item.ProductId,
            warehouseId: targetWh,
            quantityDelta: 0,
            reservedDelta: qty,
            reason: `Sales Order ${order.SONumber || salesOrderId} reserved`,
            userId,
          });
        } else if (wasReserved && willRelease) {
          await adjustWarehouseStock(client, {
            productId: item.ProductId,
            warehouseId: targetWh,
            quantityDelta: 0,
            reservedDelta: -qty,
            reason: `Sales Order ${order.SONumber || salesOrderId} reservation released`,
            userId,
          });
        } else if (!wasFulfilled && willFulfill && !alreadyDispatchedByChallan) {
          await adjustWarehouseStock(client, {
            productId: item.ProductId,
            warehouseId: targetWh,
            quantityDelta: -qty,
            reservedDelta: wasReserved ? -qty : 0,
            changeType: "OUT",
            reason: `Sales Order ${order.SONumber || salesOrderId} ${nextStatus}`,
            userId,
          });
        }
      }
    }
  }

  const upd = await client.query(
    `UPDATE "SalesOrders" SET "Status" = $1, "UpdatedBy" = $2, "UpdatedAt" = CURRENT_TIMESTAMP WHERE "Id" = $3 RETURNING *`,
    [nextStatus, userId, salesOrderId]
  );
  return upd.rows[0];
};

/**
 * Transition DeliveryChallan status and deduct/restore physical warehouse stock + release SO reservation.
 */
const applyDeliveryChallanTransition = async (client, { challanId, nextStatus, userId = null }) => {
  const dcRes = await client.query(
    `SELECT * FROM "DeliveryChallans" WHERE "Id" = $1 AND "IsDeleted" = FALSE FOR UPDATE`,
    [challanId]
  );
  if (dcRes.rows.length === 0) return null;

  const challan = dcRes.rows[0];
  const prevStatus = challan.Status || "Pending";
  const deductedStates = new Set(["Dispatched", "In Transit", "Delivered"]);

  const wasDeducted = deductedStates.has(prevStatus);
  const willDeduct = deductedStates.has(nextStatus);

  if (prevStatus !== nextStatus && (willDeduct !== wasDeducted || nextStatus === "Cancelled")) {
    const itemsRes = await client.query(
      `SELECT * FROM "DeliveryChallanItems" WHERE "ChallanId" = $1 AND "IsDeleted" = FALSE`,
      [challanId]
    );

    let linkedSoReserved = false;
    if (challan.SalesOrderId) {
      const soCheck = await client.query(
        `SELECT "Status" FROM "SalesOrders" WHERE "Id" = $1 FOR UPDATE`,
        [challan.SalesOrderId]
      );
      if (soCheck.rows.length > 0 && ["Confirmed", "Processing"].includes(soCheck.rows[0].Status)) {
        linkedSoReserved = true;
      }
    }

    for (const item of itemsRes.rows) {
      const dispatchedQty = Number(item.DispatchedQuantity || 0);
      const qty = Math.round(dispatchedQty > 0 ? dispatchedQty : Number(item.Quantity || 0));
      if (!item.ProductId || qty <= 0) continue;

      const targetWh = await resolveWarehouseId(client, item.ProductId, challan.WarehouseId, challan.CompanyId);
      if (!targetWh) continue;

      if (!wasDeducted && willDeduct) {
        await adjustWarehouseStock(client, {
          productId: item.ProductId,
          warehouseId: targetWh,
          quantityDelta: -qty,
          reservedDelta: linkedSoReserved ? -qty : 0,
          changeType: "OUT",
          reason: `Delivery Challan ${challan.ChallanNumber || challanId} ${nextStatus}`,
          userId,
          batchId: item.BatchId || null,
        });
      } else if (wasDeducted && nextStatus === "Cancelled") {
        await adjustWarehouseStock(client, {
          productId: item.ProductId,
          warehouseId: targetWh,
          quantityDelta: qty,
          changeType: "IN",
          reason: `Delivery Challan ${challan.ChallanNumber || challanId} cancelled restock`,
          userId,
          batchId: item.BatchId || null,
        });
      }
    }
  }

  const setReceivedNow = nextStatus === "Delivered";
  const upd = await client.query(
    `UPDATE "DeliveryChallans"
     SET "Status" = $1,
         "ReceivedAt" = CASE WHEN $2::boolean AND "ReceivedAt" IS NULL THEN CURRENT_TIMESTAMP ELSE "ReceivedAt" END,
         "UpdatedAt" = CURRENT_TIMESTAMP
     WHERE "Id" = $3
     RETURNING *`,
    [nextStatus, setReceivedNow, challanId]
  );
  return upd.rows[0];
};

/**
 * Transition SalesReturn status -> restore stock on Approved / Completed / Received.
 */
const applySalesReturnTransition = async (client, { returnId, nextStatus, userId = null }) => {
  const srRes = await client.query(
    `SELECT * FROM "SalesReturns" WHERE "Id" = $1 AND "IsDeleted" = FALSE FOR UPDATE`,
    [returnId]
  );
  if (srRes.rows.length === 0) return null;

  const ret = srRes.rows[0];
  const prevStatus = ret.Status || "Pending";
  const appliedStates = new Set(["Approved", "Completed", "Received"]);

  if (!appliedStates.has(prevStatus) && appliedStates.has(nextStatus)) {
    const itemsRes = await client.query(
      `SELECT * FROM "SalesReturnItems" WHERE "ReturnId" = $1 AND "IsDeleted" = FALSE`,
      [returnId]
    );
    for (const item of itemsRes.rows) {
      const qty = Math.round(Number(item.Quantity) || 0);
      if (!item.ProductId || qty <= 0) continue;
      if (["Scrap", "Write Off", "Damaged-Scrap"].includes(item.Condition)) continue;

      const targetWh = await resolveWarehouseId(client, item.ProductId, ret.WarehouseId, ret.CompanyId);
      if (!targetWh) continue;

      await adjustWarehouseStock(client, {
        productId: item.ProductId,
        warehouseId: targetWh,
        quantityDelta: qty,
        changeType: "IN",
        reason: `Sales Return ${ret.ReturnNumber || returnId} restock`,
        userId,
        batchId: item.BatchId || null,
      });
    }
  }

  const upd = await client.query(
    `UPDATE "SalesReturns" SET "Status" = $1, "UpdatedAt" = CURRENT_TIMESTAMP WHERE "Id" = $2 RETURNING *`,
    [nextStatus, returnId]
  );
  return upd.rows[0];
};

/**
 * Transition PurchaseReturn status -> deduct stock on Approved / Completed / Dispatched.
 */
const applyPurchaseReturnTransition = async (client, { returnId, nextStatus, userId = null }) => {
  const prRes = await client.query(
    `SELECT * FROM "PurchaseReturns" WHERE "Id" = $1 AND "IsDeleted" = FALSE FOR UPDATE`,
    [returnId]
  );
  if (prRes.rows.length === 0) return null;

  const ret = prRes.rows[0];
  const prevStatus = ret.Status || "Pending";
  const appliedStates = new Set(["Approved", "Completed", "Dispatched"]);

  if (!appliedStates.has(prevStatus) && appliedStates.has(nextStatus)) {
    const itemsRes = await client.query(
      `SELECT * FROM "PurchaseReturnItems" WHERE "ReturnId" = $1 AND "IsDeleted" = FALSE`,
      [returnId]
    );
    for (const item of itemsRes.rows) {
      const qty = Math.round(Number(item.Quantity) || 0);
      if (!item.ProductId || qty <= 0) continue;

      const targetWh = await resolveWarehouseId(client, item.ProductId, ret.WarehouseId, ret.CompanyId);
      if (!targetWh) continue;

      await adjustWarehouseStock(client, {
        productId: item.ProductId,
        warehouseId: targetWh,
        quantityDelta: -qty,
        changeType: "OUT",
        reason: `Purchase Return ${ret.ReturnNumber || returnId}`,
        userId,
        batchId: item.BatchId || null,
      });
    }
  }

  const upd = await client.query(
    `UPDATE "PurchaseReturns" SET "Status" = $1, "UpdatedAt" = CURRENT_TIMESTAMP WHERE "Id" = $2 RETURNING *`,
    [nextStatus, returnId]
  );
  return upd.rows[0];
};

/**
 * Transition ProductionOrder status -> consume BOM raw materials & add finished goods on Completed.
 */
const applyProductionOrderTransition = async (
  client,
  { productionOrderId, nextStatus, producedQuantity = null, rejectedQuantity = null, warehouseId = null, userId = null }
) => {
  const poRes = await client.query(
    `SELECT * FROM "ProductionOrders" WHERE "Id" = $1 AND "IsDeleted" = FALSE FOR UPDATE`,
    [productionOrderId]
  );
  if (poRes.rows.length === 0) return null;

  const po = poRes.rows[0];
  const prevStatus = po.Status || "Planned";
  const existingProduced = Number(po.ProducedQuantity || 0);
  const effectiveProducedQty = Math.round(
    producedQuantity !== null && producedQuantity !== undefined
      ? Number(producedQuantity) || 0
      : existingProduced > 0
      ? existingProduced
      : Number(po.PlannedQuantity || 0)
  );

  if (prevStatus !== "Completed" && nextStatus === "Completed" && effectiveProducedQty > 0) {
    const targetWh = await resolveWarehouseId(client, po.ProductId, warehouseId || po.WarehouseId, po.CompanyId);
    if (!targetWh) {
      throw new Error("Active warehouse required to complete production order");
    }

    // 1. Consume raw materials from BOM if BOMId is linked
    if (po.BOMId) {
      const bomRes = await client.query(
        `SELECT "Quantity" FROM "BOM" WHERE "Id" = $1 AND "IsDeleted" = FALSE`,
        [po.BOMId]
      );
      const bomBaseQty = Math.max(1, Number(bomRes.rows[0]?.Quantity || 1));
      const scale = effectiveProducedQty / bomBaseQty;

      const bomItemsRes = await client.query(
        `SELECT * FROM "BOMItems" WHERE "BOMId" = $1 AND "IsDeleted" = FALSE`,
        [po.BOMId]
      );

      for (const comp of bomItemsRes.rows) {
        if (!comp.ProductId) continue;
        const wastageFactor = 1 + Number(comp.WastagePercent || 0) / 100;
        const consumeQty = Math.ceil(Number(comp.Quantity || 0) * scale * wastageFactor);
        if (consumeQty <= 0) continue;

        const compWh = await resolveWarehouseId(client, comp.ProductId, targetWh, po.CompanyId);
        if (!compWh) continue;

        await adjustWarehouseStock(client, {
          productId: comp.ProductId,
          warehouseId: compWh,
          quantityDelta: -consumeQty,
          changeType: "OUT",
          reason: `Production Order ${po.OrderNumber || productionOrderId} material consumption`,
          userId,
        });
      }
    }

    // 2. Add produced finished good into warehouse & Products.StockQuantity
    await adjustWarehouseStock(client, {
      productId: po.ProductId,
      warehouseId: targetWh,
      quantityDelta: effectiveProducedQty,
      changeType: "IN",
      reason: `Production Order ${po.OrderNumber || productionOrderId} finished goods`,
      userId,
    });
  }

  const isCompleted = nextStatus === "Completed";
  const isInProgress = nextStatus === "In Progress";
  const upd = await client.query(
    `UPDATE "ProductionOrders"
     SET "Status" = $1,
         "ProducedQuantity" = CASE WHEN $2::boolean THEN COALESCE($3::int, "ProducedQuantity", "PlannedQuantity") ELSE "ProducedQuantity" END,
         "RejectedQuantity" = COALESCE($4::int, "RejectedQuantity"),
         "ActualStartDate" = CASE WHEN $5::boolean AND "ActualStartDate" IS NULL THEN CURRENT_DATE ELSE "ActualStartDate" END,
         "ActualEndDate" = CASE WHEN $2::boolean AND "ActualEndDate" IS NULL THEN CURRENT_DATE ELSE "ActualEndDate" END,
         "UpdatedAt" = CURRENT_TIMESTAMP
     WHERE "Id" = $6
     RETURNING *`,
    [nextStatus, isCompleted, effectiveProducedQty, rejectedQuantity, isInProgress, productionOrderId]
  );
  return upd.rows[0];
};

module.exports = {
  appPool,
  syncProductTotalStock,
  resolveWarehouseId,
  adjustWarehouseStock,
  applySalesOrderStatusTransition,
  applyDeliveryChallanTransition,
  applySalesReturnTransition,
  applyPurchaseReturnTransition,
  applyProductionOrderTransition,
};
