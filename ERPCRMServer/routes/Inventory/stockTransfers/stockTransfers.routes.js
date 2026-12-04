const express = require("express");
const router = express.Router();
const { verifyAccessToken: authenticate } = require("../../../middlewares/authMiddleware");
const { requireCompanyScope, requireWarehouseScope } = require("../../../middlewares/scopeMiddleware");
const { createStockTransfer, getAllStockTransfers, getStockTransferById, updateTransferStatus } = require("../../../controllers/InventoryApis/stockTransfers");

router.post(
  ["/", "/stock-transfers"],
  authenticate,
  requireCompanyScope,
  requireWarehouseScope("FromWarehouseId"),
  requireWarehouseScope("ToWarehouseId"),
  createStockTransfer
);
router.get(["/", "/stock-transfers"], authenticate, requireCompanyScope, getAllStockTransfers);
router.get(["/:id", "/stock-transfers/:id"], authenticate, requireCompanyScope, getStockTransferById);
router.put(["/:id/status", "/stock-transfers/:id/status"], authenticate, requireCompanyScope, updateTransferStatus);

module.exports = router;