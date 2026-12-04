const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { verifyAccessToken } = require("../../../middlewares/authMiddleware");
const {
  uploadDocument,
  getDocumentsByEntity,
  updateDocument,
  deleteDocument,
  shareDocument,
  getDocumentVersions,
  downloadDocument,
  uploadDocumentVersion,
} = require("../../../controllers/InventoryApis/documentController");

const fs = require("fs");
const UPLOAD_TEMP_DIR = path.join(__dirname, "../../../uploads/documents");
if (!fs.existsSync(UPLOAD_TEMP_DIR)) {
  fs.mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(UPLOAD_TEMP_DIR)) {
      fs.mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });
    }
    cb(null, UPLOAD_TEMP_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `upload-${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB limit

router.use(verifyAccessToken);

router.post("/upload", upload.single("file"), uploadDocument);
router.get("/entity/:type/:id", getDocumentsByEntity);
router.put("/:id", updateDocument);
router.delete("/:id", deleteDocument);
router.post("/:id/share", shareDocument);
router.get("/:id/versions", getDocumentVersions);
router.post("/:id/versions", upload.single("file"), uploadDocumentVersion);
router.get("/:id/download", downloadDocument);

module.exports = router;