const express = require("express");
const { verifyAccessToken } = require("../../middlewares/authMiddleware");
const { createCrudRouter } = require("./createCrudRouter");
const presalesController = require("../../controllers/CrmApi/entityControllers").presalesController;
const {
  getSourcePreview,
  convertFromSource,
  convertPresaleToQuote,
  reassignPresale,
} = require("../../controllers/CrmApi/presalesActions");

const router = express.Router();

router.use(verifyAccessToken);

router.get("/source-preview", getSourcePreview);
router.post("/convert-from-source", convertFromSource);
router.post("/:id/convert-to-quote", convertPresaleToQuote);
router.patch("/:id/assign", reassignPresale);

const crudRouter = createCrudRouter(presalesController);
router.use("/", crudRouter);

module.exports = router;