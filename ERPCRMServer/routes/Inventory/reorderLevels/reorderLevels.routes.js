const express = require("express");
const router = express.Router();
const { verifyAccessToken } = require("../../../middlewares/authMiddleware");
const {
  getAllReorderLevels,
  getReorderLevelById,
  upsertReorderLevel,
  deleteReorderLevel,
  getReorderAlerts,
  autoReplenish,
  getReorderHistory,
} = require("../../../controllers/InventoryApis/reorderLevelController");

router.use(verifyAccessToken);

// Reorder Levels CRUD & named routes (named endpoints MUST precede /:id)
router.get("/", getAllReorderLevels);
router.post("/", upsertReorderLevel);

// Alerts & Auto-replenishment
router.get("/alerts", getReorderAlerts);
router.post("/auto-replenish", autoReplenish);

// History
router.get("/history", getReorderHistory);

// Param routes last
router.get("/:id", getReorderLevelById);
router.delete("/:id", deleteReorderLevel);

module.exports = router;