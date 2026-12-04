const express = require("express");
const { verifyAccessToken, requireAdmin } = require("../../middlewares/authMiddleware");
const { 
  checkAssignPermission 
} = require("../../middlewares/rbac");
const { 
  getRoles, 
  getRolePermissions, 
  saveRolePermissions,
  createRole,
  updateRole,
  deleteRole
} = require("../../controllers/UserApis/roleController");

const router = express.Router();

router.get("/", verifyAccessToken, getRoles);
router.get("/:roleId/permissions", verifyAccessToken, getRolePermissions);
router.post("/:roleId/permissions", verifyAccessToken, checkAssignPermission, saveRolePermissions);
router.post("/create", verifyAccessToken, requireAdmin, createRole);
router.put("/:id", verifyAccessToken, checkAssignPermission, updateRole);
router.delete("/:id", verifyAccessToken, requireAdmin, deleteRole);

module.exports = router;
