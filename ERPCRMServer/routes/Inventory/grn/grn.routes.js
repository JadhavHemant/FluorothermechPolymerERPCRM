const express = require("express");
const router = express.Router();
const { verifyAccessToken: authenticate } = require("../../../middlewares/authMiddleware");
const { requireCompanyScope, requireWarehouseScope } = require("../../../middlewares/scopeMiddleware");
const { createGRN, getAllGRNs, getGRNById } = require("../../../controllers/InventoryApis/grnController");

router.post(["/", "/grn"], authenticate, requireCompanyScope, requireWarehouseScope("WarehouseId"), createGRN);
router.get(["/", "/grn"], authenticate, requireCompanyScope, getAllGRNs);
router.get(["/:id", "/grn/:id"], authenticate, requireCompanyScope, getGRNById);

module.exports = router;