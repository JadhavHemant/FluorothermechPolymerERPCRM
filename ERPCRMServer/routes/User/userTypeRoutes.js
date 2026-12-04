const express = require('express');
const { createUserType,getUserTypes,getUserTypeById,updateUserType,deleteUserType} = require('../../controllers/UserApis/userTypeController');
const { verifyAccessToken, requireAdmin } = require('../../middlewares/authMiddleware');

const router = express.Router();


router.post(['/create/usertype', '/create/usertypes'], verifyAccessToken, requireAdmin, createUserType);
router.get('/get/usertypes', verifyAccessToken, getUserTypes);
router.get('/get/usertypes/:id', verifyAccessToken, getUserTypeById);
router.put(['/update/usertype/:id', '/update/usertypes/:id'], verifyAccessToken, requireAdmin, updateUserType);
router.delete(['/delete/usertype/:id', '/delete/usertypes/:id'], verifyAccessToken, requireAdmin, deleteUserType);
module.exports = router;
