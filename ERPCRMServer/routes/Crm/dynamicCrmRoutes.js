const express = require("express");
const { verifyAccessToken } = require("../../middlewares/authMiddleware");
const {
  getModuleSchema,
  listCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
  listPicklists,
  createPicklist,
  updatePicklist,
  deletePicklist,
  seedDefaultPicklists,
} = require("../../controllers/CrmApi/dynamicCrmController");

const router = express.Router();

router.use(verifyAccessToken);

router.get("/schema", getModuleSchema);

router.get("/fields", listCustomFields);
router.post("/fields", createCustomField);
router.put("/fields/:id", updateCustomField);
router.delete("/fields/:id", deleteCustomField);

router.get("/picklists", listPicklists);
router.post("/picklists/seed-defaults", seedDefaultPicklists);
router.post("/picklists", createPicklist);
router.put("/picklists/:id", updatePicklist);
router.delete("/picklists/:id", deletePicklist);

module.exports = router;
