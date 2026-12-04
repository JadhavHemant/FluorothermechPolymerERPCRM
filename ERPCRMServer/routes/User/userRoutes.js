const express = require('express');
const router = express.Router();

const uploadUserImage = require('../../middlewares/uploadMiddleware');
const loginLimiter = require('../../middlewares/loginRateLimiter');
const {
  sendRegistrationOtp,
  registerUser,
  loginUser,
  getProfile,
  getAllUsers,
  getCompanies,
  updateUser,
  adminGetCompanies,
  toggleSoftDelete,
  toggleActivation,
  toggleFlag,
  forgotPassword,
  resetPassword,
  getOrgHierarchy,
  getMyTeamHierarchy,
  getDirectReports,
  getCompanyOrgChart,
  getUserRecordSummary,
  getUserModuleRecords,
  getMyPermissions,
  getUserPermissions,
  saveUserPermissions,
  resetUserPermissions,
  getUserModuleAccess,
  saveUserModuleAccess,
  resetUserModuleAccess,
} = require('../../controllers/UserApis/userController');
const { verifyAccessToken, requireAdmin } = require('../../middlewares/authMiddleware');

// Open APIs (anyone can access)
router.post('/login', loginLimiter, loginUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/getall/profiles', verifyAccessToken, getAllUsers);

// Org hierarchy (could be open or protected; here: protected)
router.get('/org/hierarchy', verifyAccessToken, getOrgHierarchy);
router.get('/my-team', verifyAccessToken, getMyTeamHierarchy);
router.get('/direct-reports/:userId', verifyAccessToken, getDirectReports);
router.get('/company/:companyId/org-chart', verifyAccessToken, getCompanyOrgChart);
router.get('/me/permissions', verifyAccessToken, getMyPermissions);
router.get('/:userId/permissions', verifyAccessToken, getUserPermissions);
router.post('/:userId/permissions', verifyAccessToken, requireAdmin, saveUserPermissions);
router.delete('/:userId/permissions', verifyAccessToken, requireAdmin, resetUserPermissions);
router.get('/:userId/module-access', verifyAccessToken, getUserModuleAccess);
router.patch('/:userId/module-access', verifyAccessToken, requireAdmin, saveUserModuleAccess);
router.delete('/:userId/module-access', verifyAccessToken, requireAdmin, resetUserModuleAccess);

router.get('/:userId/record-summary', verifyAccessToken, getUserRecordSummary);
router.get('/:userId/records', verifyAccessToken, getUserModuleRecords);

// APIs With Token
router.get('/profile', verifyAccessToken, getProfile);
router.post('/register/send-otp', sendRegistrationOtp);
router.post(
  '/register',
  uploadUserImage.single('profileImage'),
  registerUser
);
router.put(
  '/update',
  verifyAccessToken,
  uploadUserImage.single('image'),
  updateUser
);
router.get('/superadmin/company', verifyAccessToken, getCompanies);
router.get('/admin/company', verifyAccessToken, adminGetCompanies);
router.put('/toggle-delete/:id', verifyAccessToken, toggleSoftDelete);
router.put('/toggle-activate/:id', verifyAccessToken, toggleActivation);
router.put('/toggle-flag/:id', verifyAccessToken, toggleFlag);

module.exports = router;
