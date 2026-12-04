const express = require("express");
const router = express.Router();
const { verifyAccessToken: authenticate } = require("../../../middlewares/authMiddleware");
const { createBatch, getAllBatches, getExpiringBatches, createSerialNumber, bulkCreateSerialNumbers, getAllSerialNumbers, updateSerialStatus } = require("../../../controllers/InventoryApis/batchSerialController");

router.post("/", authenticate, (req, res, next) =>
  String(req.baseUrl || "").includes("serial-number")
    ? createSerialNumber(req, res, next)
    : createBatch(req, res, next)
);
router.get("/", authenticate, (req, res, next) =>
  String(req.baseUrl || "").includes("serial-number")
    ? getAllSerialNumbers(req, res, next)
    : getAllBatches(req, res, next)
);
router.get("/expiring", authenticate, getExpiringBatches);
router.post("/bulk", authenticate, bulkCreateSerialNumbers);
router.put("/:id/status", authenticate, updateSerialStatus);

// Legacy double-prefixed aliases for backward compatibility
router.post("/batches", authenticate, createBatch);
router.get("/batches", authenticate, getAllBatches);
router.get("/batches/expiring", authenticate, getExpiringBatches);
router.post("/serial-numbers", authenticate, createSerialNumber);
router.post("/serial-numbers/bulk", authenticate, bulkCreateSerialNumbers);
router.get("/serial-numbers", authenticate, getAllSerialNumbers);
router.put("/serial-numbers/:id/status", authenticate, updateSerialStatus);

module.exports = router;