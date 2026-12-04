const express = require('express');
const { verifyAccessToken } = require('../../middlewares/authMiddleware');
const { requireModuleAccess: checkPermission } = require('../../middlewares/permissionMiddleware');
const { getAutomationConfig, updateAutomationConfig } = require('../../services/crm/automations/config');
const { resolveCompanyScope } = require('../../utils/companyScope');
const { appPool } = require('../../config/db');

const router = express.Router();

const resolveAutomationCompanyId = async (req, requestedCompanyId) => {
  const scope = resolveCompanyScope({
    req,
    requestedCompanyId,
    allowAllForSuperAdmin: true,
  });
  if (!scope.ok) return scope;
  if (scope.companyId != null) return scope;

  const fallbackResult = await appPool.query(
    `SELECT "Id" FROM "Companies" WHERE COALESCE("IsDelete", FALSE) = FALSE ORDER BY "Id" ASC LIMIT 1`
  );
  return {
    ...scope,
    companyId: fallbackResult.rows[0]?.Id ?? null,
  };
};

/**
 * GET /api/crm/settings/automation
 * Get CRM automation configuration for the current user's company.
 */
router.get('/automation', verifyAccessToken, checkPermission('settings', 'view'), async (req, res) => {
  try {
    const scope = await resolveAutomationCompanyId(req, req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }
    if (!scope.companyId) {
      return res.status(400).json({ message: 'Company context required' });
    }

    const config = await getAutomationConfig(scope.companyId);
    res.json({ companyId: scope.companyId, config });
  } catch (error) {
    console.error('Error fetching automation config:', error);
    res.status(500).json({ message: 'Failed to fetch automation configuration' });
  }
});

/**
 * PATCH /api/crm/settings/automation
 * Update CRM automation configuration for the current user's company.
 */
router.patch('/automation', verifyAccessToken, checkPermission('settings', 'edit'), async (req, res) => {
  try {
    const scope = await resolveAutomationCompanyId(req, req.body?.companyId || req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }
    const companyId = scope.companyId;
    const userId = req.user.userId;

    if (!companyId) {
      return res.status(400).json({ message: 'Company context required' });
    }

    const partialConfig = { ...(req.body || {}) };
    delete partialConfig.companyId;

    if (!partialConfig || typeof partialConfig !== 'object') {
      return res.status(400).json({ message: 'Invalid configuration object' });
    }

    const updatedConfig = await updateAutomationConfig(companyId, partialConfig, userId);
    res.json({
      message: 'Automation configuration updated successfully',
      companyId,
      config: updatedConfig,
    });
  } catch (error) {
    console.error('Error updating automation config:', error);
    res.status(500).json({ message: 'Failed to update automation configuration' });
  }
});

module.exports = router;