"use strict";

const express = require("express");
const router = express.Router();
const { verifyAccessToken, requireAdmin } = require("../../middlewares/authMiddleware");
const {
  listSubscriptions,
  getUserSubscription,
  applySubscription,
  downloadSubscriptionPdf,
  sendSubscriptionPdfToClient,
} = require("../../controllers/UserApis/subscriptionController");

router.use(verifyAccessToken);
router.use(requireAdmin);

router.get("/", listSubscriptions);
router.post("/assign", applySubscription);
router.get("/:userId", getUserSubscription);
router.get("/:userId/pdf", downloadSubscriptionPdf);
router.post("/:userId/send-pdf", sendSubscriptionPdfToClient);

module.exports = router;
