const express = require("express");
const router = express.Router();
const { verifyAccessToken } = require("../../middlewares/authMiddleware");
const {
  setup2FA,
  verify2FA,
  disable2FA,
  generateBackupCodes,
  verify2FALogin,
  get2FAStatus,
} = require("../../controllers/auth/twoFactorController");

// Public route for 2FA verification during login (must be before verifyAccessToken)
router.post("/login/2fa", verify2FALogin);

// All remaining routes require authentication
router.use(verifyAccessToken);

// 2FA Setup & Management
router.post("/2fa/setup", setup2FA);
router.post("/2fa/verify", verify2FA);
router.post("/2fa/disable", disable2FA);
router.post("/2fa/backup-codes", generateBackupCodes);
router.get("/2fa/status", get2FAStatus);

module.exports = router;
