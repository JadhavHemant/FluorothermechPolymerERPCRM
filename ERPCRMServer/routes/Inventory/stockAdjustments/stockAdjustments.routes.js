const express = require("express");
const router = express.Router();
const { verifyAccessToken: authenticate } = require("../../../middlewares/authMiddleware");
const { requireCompanyScope, requireWarehouseScope } = require("../../../middlewares/scopeMiddleware");
const { createStockAdjustment, getAllStockAdjustments, getStockAdjustmentById, updateAdjustmentStatus } = require("../../../controllers/InventoryApis/stockAdjustments");

router.post(["/", "/stock-adjustments"], authenticate, requireCompanyScope, requireWarehouseScope("WarehouseId"), createStockAdjustment);
router.get(["/", "/stock-adjustments"], authenticate, requireCompanyScope, getAllStockAdjustments);
router.get(["/:id", "/stock-adjustments/:id"], authenticate, requireCompanyScope, getStockAdjustmentById);
router.put(["/:id/status", "/stock-adjustments/:id/status"], authenticate, requireCompanyScope, updateAdjustmentStatus);

module.exports = router;