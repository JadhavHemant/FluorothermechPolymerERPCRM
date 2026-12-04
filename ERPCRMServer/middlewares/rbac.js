/**
 * RBAC (Role-Based Access Control) Middleware
 * 
 * Supports both 5-role system and 20-role seeder system:
 *   1 = superadmin, 2 = admin, 3 = manager, 4 = employee, 5 = customer
 *   6-20 = roles from 004_seed_role_permissions.js seeder
 * 
 * Permission resolution priority:
 *   1. superadmin (1) → full access
 *   2. customer (5)   → CUSTOMER_ALLOWED_MODULES only
 *   3. admin (2)      → custom DB permissions or full access
 *   4. manager/employee (3/4) → custom DB permissions or ROLE_DEFAULTS
 *   5. roles 6-20     → custom DB permissions if assigned by seeder, else fallback defaults
 */

const { appPool } = require('../config/db');
const { verifyAccessToken: verifyWithRevocation } = require('../utils/tokenUtils');
  const {
  ROLE_IDS,
  ROLE_NAMES,
  ROLE_DEFAULTS,
  CUSTOMER_ALLOWED_MODULES,
  resolveRoleId,
  normalizeRoleName,
  normalizeRoleKey,
} = require('../config/roleConfig');

const isCustomerRole = (roleId, roleName = null, user = null) => {
  const numericId = Number(roleId || 0);
  if (ROLE_IDS.CUSTOMER && numericId === Number(ROLE_IDS.CUSTOMER)) return true;
  if (roleName && normalizeRoleKey(roleName) === 'customer') return true;
  if (user && normalizeRoleKey(user.roleName ?? user.RoleName) === 'customer') return true;
  return false;
};

const METHOD_TO_ACTION = {
  GET: 'view',
  POST: 'create',
  PUT: 'edit',
  PATCH: 'edit',
  DELETE: 'delete',
};

const URL_TO_MODULE = [
  { pattern: '/api/crm/accounts', module: 'accounts' },
  { pattern: '/api/crm/contacts', module: 'contacts' },
  { pattern: '/api/crm/leads', module: 'leads' },
  { pattern: '/api/crm/opportunities', module: 'opportunities' },
  { pattern: '/api/crm/opportunity-products', module: 'opportunityProducts' },
  { pattern: '/api/crm/activities', module: 'activities' },
  { pattern: '/api/crm/quotes', module: 'quotes' },
  { pattern: '/api/crm/invoices', module: 'invoices' },
  { pattern: '/api/crm/payments', module: 'payments' },
  { pattern: '/api/crm/retentions', module: 'retentions' },
  { pattern: '/api/crm/presales', module: 'presales' },
  { pattern: '/api/crm/cases', module: 'cases' },
  { pattern: '/api/crm/task-types', module: 'settings' },
  { pattern: '/api/crm/sales-stages', module: 'settings' },
  { pattern: '/api/crm/industries', module: 'settings' },
  { pattern: '/api/crm/followup-types', module: 'settings' },
  { pattern: '/api/crm/lead-sources', module: 'settings' },
  { pattern: '/api/crm/comments', module: 'comments' },
  { pattern: '/api/crm/assignments', module: 'assignments' },
  { pattern: '/api/crm/visibility', module: 'visibility' },
  { pattern: '/api/crm/groups', module: 'groups' },
  { pattern: '/api/crm/group-members', module: 'groupMembers' },
  { pattern: '/api/crm/settings', module: 'settings' },
  { pattern: '/api/crm/dynamic', module: 'settings' },
  { pattern: '/api/products', module: 'products' },
  { pattern: '/api/productcategory', module: 'productCategory' },
  { pattern: '/api/units', module: 'units' },
  { pattern: '/api/warehouses', module: 'warehouses' },
  { pattern: '/api/product-stock', module: 'productStock' },
  { pattern: '/api/stock-movements', module: 'stockMovements' },
  { pattern: '/api/purchase-orders', module: 'purchaseOrders' },
  { pattern: '/api/purchase-order-items', module: 'purchaseOrderItems' },
  { pattern: '/api/sales-orders', module: 'salesOrders' },
  { pattern: '/api/suppliers', module: 'suppliers' },
  { pattern: '/api/Suppliers', module: 'suppliers' },
  { pattern: '/api/customers', module: 'customers' },
  { pattern: '/api/Customers', module: 'customers' },
  { pattern: '/api/taxes', module: 'taxes' },
  { pattern: '/api/Taxes', module: 'taxes' },
  { pattern: '/api/product-tax-map', module: 'productTaxMap' },
  { pattern: '/api/ProductTaxMap', module: 'productTaxMap' },
  { pattern: '/api/profit-loss-reports', module: 'profitLossReports' },
  { pattern: '/api/ProfitLossReports', module: 'profitLossReports' },
  { pattern: '/api/brands', module: 'brands' },
  { pattern: '/api/stock-transfers', module: 'stockTransfers' },
  { pattern: '/api/stock-adjustments', module: 'stockAdjustments' },
  { pattern: '/api/stock-valuation', module: 'stockValuation' },
  { pattern: '/api/reorder-levels', module: 'reorderLevels' },
  { pattern: '/api/grn', module: 'grn' },
  { pattern: '/api/batches', module: 'batches' },
  { pattern: '/api/serial-numbers', module: 'serialNumbers' },
  { pattern: '/api/erp/purchase-requisitions', module: 'purchaseRequisitions' },
  { pattern: '/api/erp/purchase-returns', module: 'purchaseReturns' },
  { pattern: '/api/erp/sales-quotations', module: 'salesQuotations' },
  { pattern: '/api/erp/delivery-challans', module: 'deliveryChallans' },
  { pattern: '/api/erp/sales-returns', module: 'salesReturns' },
  { pattern: '/api/erp/bom', module: 'bom' },
  { pattern: '/api/erp/production-orders', module: 'productionOrders' },
  { pattern: '/api/erp/expenses', module: 'expenses' },
  { pattern: '/api/erp/approvals', module: 'approvals' },
  { pattern: '/api/erp/racks', module: 'racks' },
  { pattern: '/api/erp/bins', module: 'bins' },
  { pattern: '/api/erp/departments', module: 'departments' },
  { pattern: '/api/erp/designations', module: 'designations' },
  { pattern: '/api/erp/employees', module: 'employees' },
  { pattern: '/api/erp', module: 'erp' },
  { pattern: '/api/wms', module: 'wms' },
  { pattern: '/api/accounts', module: 'accounting' },
  { pattern: '/api/finance', module: 'finance' },
  { pattern: '/api/financial-years', module: 'finance' },
  { pattern: '/api/rfqs', module: 'rfqs' },
  { pattern: '/api/documents', module: 'documents' },
  { pattern: '/api/email', module: 'email' },
  { pattern: '/api/reports', module: 'reports' },
  { pattern: '/api/dashboard', module: 'dashboard' },
  { pattern: '/api/system', module: 'settings' },
  { pattern: '/api/chat', module: 'chat' },
  { pattern: '/api/teams-chat', module: 'chat' },
  { pattern: '/api/chat-workspace', module: 'chat' },
  { pattern: '/api/utils', module: 'dataImportExport' },
  { pattern: '/api/field-permissions', module: 'roles' },
  { pattern: '/api/record-permissions', module: 'roles' },
  { pattern: '/api/users', module: 'users' },
  { pattern: '/api/subscriptions', module: 'users' },
  { pattern: '/api/profile', module: 'users' },
  { pattern: '/api/company', module: 'company' },
  { pattern: '/api/roles', module: 'roles' },
  { pattern: '/api/usertypes', module: 'userTypes' },
  { pattern: '/api/audit-logs', module: 'auditLogs' },
  { pattern: '/api/AuditLogs', module: 'auditLogs' },
];

const EXCLUDED_PATHS = [
  '/users/login',
  '/auth/login',
  '/auth/login/2fa',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/users/register',
  '/users/forgot-password',
  '/users/reset-password',
  '/users/register/send-otp',
  '/users/verify-otp',
  '/token/refresh-token',
  '/token/logout',
  '/health',
  '/metrics',
  '/uploads',
  '/monitoring/execution-log',
];

// Fallback defaults for seeder roles 6-20 when no custom permissions are assigned
const SEEDER_ROLE_DEFAULTS = {
  6:  { view: true, create: true, edit: false, delete: false, export: false },
  7:  { view: true, create: true, edit: false, delete: false, export: false },
  8:  { view: true, create: true, edit: false, delete: false, export: false },
  9:  { view: true, create: true, edit: false, delete: false, export: false },
  10: { view: true, create: true, edit: false, delete: false, export: false },
  11: { view: true, create: false, edit: false, delete: false, export: false },
  12: { view: true, create: false, edit: false, delete: false, export: false },
  13: { view: true, create: true, edit: false, delete: false, export: false },
  14: { view: true, create: true, edit: false, delete: false, export: false },
  15: { view: true, create: true, edit: false, delete: false, export: false },
  16: { view: true, create: true, edit: false, delete: false, export: false },
  17: { view: true, create: true, edit: false, delete: false, export: false },
  18: { view: true, create: true, edit: false, delete: false, export: false },
  19: { view: true, create: true, edit: false, delete: false, export: false },
  20: { view: true, create: false, edit: false, delete: false, export: false },
};

const MODULE_ALIASES = {
  categories: ['categories', 'productCategory'],
  productCategory: ['productCategory', 'categories'],
  stock: ['stock', 'productStock'],
  productStock: ['productStock', 'stock'],
  companies: ['companies', 'company'],
  company: ['company', 'companies'],
  finance: ['finance', 'accounting'],
  accounting: ['accounting', 'finance'],
  dataImportExport: ['dataImportExport', 'erp'],
  departments: ['departments', 'erp'],
  designations: ['designations', 'erp'],
  employees: ['employees', 'erp'],
  racks: ['racks', 'erp'],
  bins: ['bins', 'erp'],
  purchaseRequisitions: ['purchaseRequisitions', 'erp'],
  purchaseReturns: ['purchaseReturns', 'erp'],
  salesQuotations: ['salesQuotations', 'erp'],
  deliveryChallans: ['deliveryChallans', 'erp'],
  salesReturns: ['salesReturns', 'erp'],
  bom: ['bom', 'erp'],
  productionOrders: ['productionOrders', 'erp'],
  expenses: ['expenses', 'erp'],
  approvals: ['approvals', 'erp'],
  wms: ['wms', 'erp'],
  rfqs: ['rfqs', 'erp'],
  stockTransfers: ['stockTransfers', 'stock', 'productStock', 'erp'],
  stockAdjustments: ['stockAdjustments', 'stock', 'productStock', 'erp'],
  stockValuation: ['stockValuation', 'stock', 'productStock', 'erp'],
  reorderLevels: ['reorderLevels', 'stock', 'productStock', 'erp'],
  batches: ['batches', 'products', 'erp'],
  serialNumbers: ['serialNumbers', 'products', 'erp'],
  grn: ['grn', 'purchaseOrders', 'erp'],
  purchaseOrderItems: ['purchaseOrderItems', 'purchaseOrders'],
  taxes: ['taxes', 'finance', 'erp'],
  productTaxMap: ['productTaxMap', 'taxes', 'products'],
  profitLossReports: ['profitLossReports', 'reports'],
  salesOrders: ['salesOrders', 'sales-orders'],
};

const CRM_MODULES = new Set([
  'accounts', 'contacts', 'leads', 'opportunities', 'opportunityProducts',
  'activities', 'quotes', 'invoices', 'payments', 'retentions', 'presales',
  'cases', 'comments', 'assignments', 'visibility', 'groups', 'groupMembers',
]);

const ERP_MODULES = new Set([
  'products', 'productCategory', 'categories', 'units', 'brands', 'warehouses',
  'productStock', 'stock', 'stockMovements', 'purchaseOrders', 'purchaseOrderItems',
  'salesOrders', 'suppliers', 'customers', 'taxes', 'productTaxMap',
  'stockTransfers', 'stockAdjustments', 'stockValuation', 'reorderLevels',
  'grn', 'batches', 'serialNumbers', 'erp', 'wms', 'accounting', 'finance',
  'rfqs', 'racks', 'bins', 'departments', 'designations', 'employees',
  'purchaseRequisitions', 'purchaseReturns', 'salesQuotations', 'deliveryChallans',
  'salesReturns', 'bom', 'productionOrders', 'expenses', 'approvals', 'dataImportExport',
]);

const isSelfProfileOrPermPath = (fullPath, req) => {
  const selfUserId = Number(req.user?.userId ?? req.user?.UserId ?? 0);
  if (
    fullPath === '/api/users/profile' ||
    fullPath === '/api/users/me/permissions' ||
    fullPath === '/api/auth/me' ||
    fullPath === '/api/roles/config' ||
    fullPath === '/api/users/my-team' ||
    fullPath === '/api/users/org/hierarchy' ||
    fullPath.startsWith('/api/rbac/menus/my-menus')
  ) {
    return true;
  }
  if (selfUserId && req.method === 'GET') {
    if (
      fullPath === `/api/users/${selfUserId}/permissions` ||
      fullPath === `/api/users/${selfUserId}/module-access` ||
      fullPath === `/api/users/${selfUserId}/record-summary` ||
      fullPath === `/api/users/${selfUserId}/records`
    ) {
      return true;
    }
  }
  return false;
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const rolePermissionsCache = new Map();
const userPermissionsCache = new Map();

const getCachedRolePermissions = (roleId) => {
  const entry = rolePermissionsCache.get(Number(roleId));
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    rolePermissionsCache.delete(Number(roleId));
    return null;
  }
  return entry;
};

const invalidateRoleCache = (roleId) => {
  rolePermissionsCache.delete(Number(roleId));
  userPermissionsCache.clear();
  if (process.env.NODE_ENV !== 'production') {
    console.log(`🗑️ RBAC Cache: Invalidated roleId ${roleId}`);
  }
};

const invalidateUserCache = (userId) => {
  userPermissionsCache.delete(Number(userId));
  if (process.env.NODE_ENV !== 'production') {
    console.log(`🗑️ RBAC Cache: Invalidated userId ${userId}`);
  }
};

const fetchUserOverrides = async (userId) => {
  const numericUserId = Number(userId);
  if (!numericUserId) return { permissions: null, moduleAccess: null };
  const cached = userPermissionsCache.get(numericUserId);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached;
  }
  userPermissionsCache.delete(numericUserId);

  try {
    const res = await appPool.query(
      `SELECT "Permissions", "ModuleAccess", "RoleId"
       FROM "Users"
       WHERE "UserId" = $1
         AND COALESCE("IsDeleted", FALSE) = FALSE
         AND COALESCE("IsDelete", FALSE) = FALSE
         AND "IsActive" = TRUE
       LIMIT 1`,
      [numericUserId]
    );
    const row = res.rows[0] || null;
    const entry = {
      permissions: row?.Permissions && typeof row.Permissions === 'object' ? row.Permissions : null,
      moduleAccess: row?.ModuleAccess && typeof row.ModuleAccess === 'object' ? row.ModuleAccess : null,
      dbRoleId: row?.RoleId || null,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    userPermissionsCache.set(numericUserId, entry);
    return entry;
  } catch (err) {
    return { permissions: null, moduleAccess: null, dbRoleId: null };
  }
};

const fetchRoleRow = async (roleId) => {
  const numericId = Number(roleId);
  const cached = getCachedRolePermissions(numericId);
  if (cached) return cached;

  const result = await appPool.query(
    `SELECT "Permissions", "RoleName"
     FROM "Roles"
     WHERE "Id" = $1 AND COALESCE("IsDeleted", FALSE) = FALSE AND "IsActive" = TRUE`,
    [numericId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const entry = {
    permissions: row.Permissions,
    roleName: row.RoleName,
    companyId: null,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
  rolePermissionsCache.set(numericId, entry);
  return entry;
};

const getModuleFromPath = (path) => {
  for (const mapping of URL_TO_MODULE) {
    if (path.startsWith(mapping.pattern)) return mapping.module;
  }
  return null;
};

const getActionFromMethod = (method, path) => {
  if (path.startsWith('/api/utils/export')) return 'export';
  if (path.startsWith('/api/utils/import')) return 'import';
  return METHOD_TO_ACTION[method] || 'view';
};

const isExcludedPath = (path) => {
  return EXCLUDED_PATHS.some((excluded) => path.startsWith(excluded));
};

const resolveEffectivePermissions = async (roleId) => {
  const numericId = Number(roleId);

  if (numericId === ROLE_IDS.SUPERADMIN) {
    return { resolvedPermissions: null, isSuperAdmin: true, roleName: ROLE_NAMES[ROLE_IDS.SUPERADMIN], companyId: null };
  }

  if (ROLE_IDS.CUSTOMER && numericId === Number(ROLE_IDS.CUSTOMER)) {
    return { resolvedPermissions: CUSTOMER_ALLOWED_MODULES, isSuperAdmin: false, roleName: 'customer', companyId: null };
  }

  const roleRow = await fetchRoleRow(numericId);
  if (!roleRow) {
    return { resolvedPermissions: null, isSuperAdmin: false, roleName: null, companyId: null };
  }

  const roleKey = normalizeRoleKey(roleRow.roleName);
  if (roleKey === 'superadmin') {
    return { resolvedPermissions: null, isSuperAdmin: true, roleName: roleRow.roleName, companyId: null };
  }
  if (roleKey === 'customer') {
    return { resolvedPermissions: CUSTOMER_ALLOWED_MODULES, isSuperAdmin: false, roleName: roleRow.roleName, companyId: null };
  }

  const dbPermissions = roleRow.permissions;
  const hasCustomPermissions = dbPermissions !== null && dbPermissions !== undefined &&
    typeof dbPermissions === 'object' && Object.keys(dbPermissions).length > 0;

  if (numericId === ROLE_IDS.ADMIN) {
    if (hasCustomPermissions) {
      return { resolvedPermissions: dbPermissions, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
    }
    return { resolvedPermissions: null, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
  }

  if (hasCustomPermissions) {
    return { resolvedPermissions: dbPermissions, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
  }

  if (numericId === ROLE_IDS.MANAGER || numericId === ROLE_IDS.EMPLOYEE) {
    return { resolvedPermissions: ROLE_DEFAULTS[numericId] || {}, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
  }

  if (numericId >= 6 && numericId <= 20) {
    return { resolvedPermissions: SEEDER_ROLE_DEFAULTS[numericId] || ROLE_DEFAULTS[ROLE_IDS.EMPLOYEE] || { view: true }, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
  }

  return { resolvedPermissions: ROLE_DEFAULTS[ROLE_IDS.EMPLOYEE] || { view: true }, isSuperAdmin: false, roleName: roleRow.roleName, companyId: roleRow.companyId };
};

const lookupModuleEntry = (permObj, moduleKey) => {
  if (!permObj || typeof permObj !== 'object') return undefined;
  const candidates = MODULE_ALIASES[moduleKey] || [moduleKey];
  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(permObj, key) && permObj[key] !== undefined && permObj[key] !== null) {
      return permObj[key];
    }
  }
  return undefined;
};

const hasModulePermission = (resolvedPermissions, moduleKey, action, userOverrides = null) => {
  if (userOverrides?.moduleAccess) {
    if (userOverrides.moduleAccess.crm === false && CRM_MODULES.has(moduleKey)) {
      return false;
    }
    if (userOverrides.moduleAccess.erp === false && ERP_MODULES.has(moduleKey)) {
      return false;
    }
  }

  // Per-user explicit permission overrides take top precedence
  if (userOverrides?.permissions && Object.keys(userOverrides.permissions).length > 0) {
    const userModPerm = lookupModuleEntry(userOverrides.permissions, moduleKey);
    if (userModPerm !== undefined) {
      if (Array.isArray(userModPerm)) return userModPerm.includes(action);
      if (typeof userModPerm === 'object') return userModPerm[action] === true;
      return Boolean(userModPerm);
    }
  }

  if (resolvedPermissions === null) return true;

  const modulePerms = lookupModuleEntry(resolvedPermissions, moduleKey);

  // If the module key is not found BUT the resolvedPermissions
  // has top-level action keys (e.g. { view: true, create: true }),
  // treat as flat permissions that apply to ALL modules.
  if (!modulePerms) {
    // Check if resolvedPermissions itself is flat (action-level)
    const hasActionKeys = ['view', 'create', 'edit', 'delete', 'export', 'import']
      .some(actionKey => resolvedPermissions[actionKey] !== undefined);
    if (hasActionKeys) {
      return resolvedPermissions[action] === true;
    }
    return false;
  }

  // modulePerms could be an object like { view: true } or an array like ['view']
  if (Array.isArray(modulePerms)) return modulePerms.includes(action);
  return modulePerms[action] === true;
};

const resolveUserEffectivePermissions = async (userId, roleId) => {
  const userOverrides = await fetchUserOverrides(userId);
  const effectiveRoleId = Number(roleId || userOverrides.dbRoleId || 0);
  const roleEffective = await resolveEffectivePermissions(effectiveRoleId);

  if (roleEffective.isSuperAdmin) {
    return {
      isSuperAdmin: true,
      roleId: effectiveRoleId,
      roleName: roleEffective.roleName,
      rolePermissions: null,
      userPermissions: {},
      moduleAccess: { crm: true, erp: true },
      effectivePermissions: null,
    };
  }

  const rolePerms = roleEffective.resolvedPermissions;
  const userPerms = userOverrides.permissions || {};

  // Build merged module->actions object when structured (for UI consumption)
  let merged = null;
  if (rolePerms === null && Object.keys(userPerms).length === 0) {
    merged = null; // Full admin access
  } else {
    const base = rolePerms && typeof rolePerms === 'object' ? { ...rolePerms } : {};
    for (const [k, v] of Object.entries(userPerms)) {
      if (v && typeof v === 'object') {
        base[k] = v;
      }
    }
    merged = base;
  }

  return {
    isSuperAdmin: false,
    roleId: effectiveRoleId,
    roleName: roleEffective.roleName,
    rolePermissions: rolePerms,
    userPermissions: userPerms,
    moduleAccess: userOverrides.moduleAccess || null,
    effectivePermissions: merged,
    hasModulePermission: (modKey, act) =>
      hasModulePermission(rolePerms, modKey, act, userOverrides),
  };
};

const canAssignPermissions = (assignerRoleId, targetRoleId, assignerCompanyId, targetCompanyId, targetRoleName = null) => {
  const assigner = Number(assignerRoleId);
  const target = Number(targetRoleId);

  if (target === ROLE_IDS.SUPERADMIN || normalizeRoleKey(targetRoleName) === 'superadmin') {
    return { allowed: false, reason: 'Cannot modify superadmin permissions' };
  }
  if (isCustomerRole(target, targetRoleName)) {
    return { allowed: false, reason: 'Customers cannot have custom permissions' };
  }
  if (assigner === ROLE_IDS.SUPERADMIN) return { allowed: true };

  if (assigner === ROLE_IDS.ADMIN) {
    if (target === ROLE_IDS.ADMIN) return { allowed: false, reason: 'Admin cannot modify another admin\'s permissions' };
    if (assignerCompanyId && targetCompanyId && Number(assignerCompanyId) !== Number(targetCompanyId)) {
      return { allowed: false, reason: 'Admin can only assign permissions within their own company' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'You do not have permission to assign roles' };
};

const checkAssignPermission = async (req, res, next) => {
  try {
    const targetRoleId = Number(req.params.id || req.params.roleId);
    if (!targetRoleId) return res.status(400).json({ message: 'Invalid role ID' });

    const roleRow = await fetchRoleRow(targetRoleId);
    if (!roleRow) return res.status(404).json({ message: 'Role not found or inactive' });

    const assignerRoleId = resolveRoleId(req.user);
    if (!assignerRoleId) return res.status(403).json({ message: 'Forbidden: No role assigned to you' });

    const targetCompanyId = roleRow.companyId || req.body.companyId || null;
    const assignerCompanyId = req.user.companyId || null;

    const assignmentCheck = canAssignPermissions(assignerRoleId, targetRoleId, assignerCompanyId, targetCompanyId, roleRow.roleName);
    if (!assignmentCheck.allowed) return res.status(403).json({ message: assignmentCheck.reason });

    if (assignerRoleId === ROLE_IDS.ADMIN) {
      const permissionsBeingGranted = req.body.permissions;
      if (permissionsBeingGranted && typeof permissionsBeingGranted === 'object' && Object.keys(permissionsBeingGranted).length > 0) {
        const adminPerms = await resolveEffectivePermissions(assignerRoleId);
        const adminPermissions = adminPerms.resolvedPermissions;
        if (adminPermissions !== null) {
          for (const [moduleKey, moduleActions] of Object.entries(permissionsBeingGranted)) {
            const actionsToCheck = typeof moduleActions === 'object'
              ? (Array.isArray(moduleActions) ? moduleActions : Object.keys(moduleActions).filter(a => moduleActions[a] === true))
              : [moduleActions];
            for (const action of actionsToCheck) {
              if (!hasModulePermission(adminPermissions, moduleKey, action)) {
                return res.status(403).json({
                  message: `Cannot grant "${action}" on "${moduleKey}": you do not have this permission yourself`,
                });
              }
            }
          }
        }
      }
    }

    next();
  } catch (error) {
    console.error('checkAssignPermission middleware error:', error);
    return res.status(500).json({ message: 'Server error during authorization check' });
  }
};

const checkPermission = (moduleKey, action) => {
  return async (req, res, next) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Authentication required' });

      const roleId = resolveRoleId(req.user);
      if (Number(roleId) === ROLE_IDS.SUPERADMIN) {
        if (process.env.NODE_ENV !== 'production') {
          console.log(`✅ RBAC: Super admin bypass for ${req.method} ${req.path}`);
        }
        return next();
      }

      if (!roleId) {
        console.warn(`⚠️ RBAC: No role assigned for user ${req.user.userId || req.user.UserId} on ${req.path}`);
        return res.status(403).json({ message: 'Forbidden: No role assigned' });
      }

      const effective = await resolveEffectivePermissions(roleId);
      if (!effective.roleName) {
        console.warn(`⚠️ RBAC: Role ${roleId} not found or inactive for ${req.path}`);
        return res.status(403).json({ message: 'Forbidden: Role not found or inactive' });
      }

      const userId = req.user.userId || req.user.UserId;
      const userOverrides = await fetchUserOverrides(userId);
      const { resolvedPermissions } = effective;
      if (!hasModulePermission(resolvedPermissions, moduleKey, action, userOverrides)) {
        if (process.env.NODE_ENV !== 'production') {
          console.log(`🔒 RBAC: Role "${effective.roleName}" (ID: ${roleId}) denied "${action}" access to module "${moduleKey}" on ${req.path}`);
        }
        return res.status(403).json({
          message: `Forbidden: Missing "${action}" permission for module "${moduleKey}"`,
        });
      }

      if (process.env.NODE_ENV !== 'production') {
        console.log(`✅ RBAC: Role "${effective.roleName}" (ID: ${roleId}) granted ${action} access to ${moduleKey} for ${req.path}`);
      }
      next();
    } catch (error) {
      console.error('RBAC middleware error:', error);
      return res.status(500).json({ message: 'Server error during authorization check' });
    }
  };
};

const extractTokenFromRequest = (req) => {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  const rawCookie = req.headers?.cookie;
  if (rawCookie) {
    const cookies = Object.fromEntries(
      rawCookie.split(';').map((entry) => {
        const [name, ...rest] = entry.trim().split('=');
        return [name.trim(), decodeURIComponent(rest.join('='))];
      })
    );
    return cookies.accessToken || null;
  }
  return null;
};

const rbacMiddleware = async (req, res, next) => {
  try {
    if (req.method === 'OPTIONS') return next();
    if (isExcludedPath(req.path)) return next();

    if (!req.user) {
      const token = extractTokenFromRequest(req);
      if (token) {
        try {
          const decoded = await verifyWithRevocation(token);
          if (decoded) req.user = decoded;
        } catch (_) {
          // Let route-level auth middleware reject invalid/expired tokens
        }
      }
    }

    if (!req.user) return next();

    const roleId = resolveRoleId(req.user);
    if (Number(roleId) === ROLE_IDS.SUPERADMIN) return next();

    const fullPath = req.baseUrl ? `${req.baseUrl}${req.path}` : req.path;
    if (isSelfProfileOrPermPath(fullPath, req)) return next();

    const moduleKey = getModuleFromPath(fullPath);
    if (!moduleKey) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`⚠️ RBAC: No module mapping for path: ${fullPath}`);
      }
      return next();
    }

    const action = getActionFromMethod(req.method, fullPath);
    if (!roleId) {
      console.warn(`⚠️ RBAC: User has no role assigned for ${fullPath}`);
      return res.status(403).json({ message: 'Forbidden: No role assigned' });
    }

    const effective = await resolveEffectivePermissions(roleId);
    if (!effective.roleName) {
      console.warn(`⚠️ RBAC: Role ${roleId} not found for user ${req.user.userId || req.user.UserId} on ${fullPath}`);
      return res.status(403).json({ message: 'Forbidden: Role not found' });
    }
    if (effective.isSuperAdmin) return next();

    const userId = req.user.userId || req.user.UserId;
    const userOverrides = await fetchUserOverrides(userId);
    const { resolvedPermissions, companyId } = effective;
    if (Number(roleId) === ROLE_IDS.ADMIN && resolvedPermissions === null) {
      const userCompanyId = req.user.companyId || companyId;
      if (userCompanyId) {
        req.rbac = { companyScoped: true, companyId: userCompanyId };
      }
    }

    let allowed = hasModulePermission(resolvedPermissions, moduleKey, action, userOverrides);

    // Non-customer staff loading shared active reference dropdowns, assignee lookups, or RoleAccess user lists
    if (!allowed && req.method === 'GET' && !isCustomerRole(roleId, effective.roleName, req.user)) {
      if (fullPath === '/api/users/getall/profiles') {
        const isCompanyLookup = String(req.query?.scope || '').toLowerCase() === 'company';
        if (
          isCompanyLookup ||
          hasModulePermission(resolvedPermissions, 'roles', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'users', 'create', userOverrides)
        ) {
          allowed = true;
        }
      } else if (/^\/api\/users\/\d+\/(record-summary|records)$/.test(fullPath)) {
        if (
          hasModulePermission(resolvedPermissions, 'reports', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'dashboard', 'view', userOverrides)
        ) {
          allowed = true;
        }
      } else if (
        fullPath === '/api/productcategory/active' ||
        fullPath === '/api/units/active' ||
        fullPath === '/api/company/active' ||
        (fullPath === '/api/finance/currencies' && (
          String(req.query?.isActive || '').toLowerCase() === 'true' ||
          hasModulePermission(resolvedPermissions, 'presales', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'quotes', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'invoices', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'salesOrders', 'view', userOverrides) ||
          hasModulePermission(resolvedPermissions, 'purchaseOrders', 'view', userOverrides)
        )) ||
        [
          '/api/crm/task-types',
          '/api/crm/sales-stages',
          '/api/crm/industries',
          '/api/crm/followup-types',
          '/api/crm/lead-sources',
        ].includes(fullPath)
      ) {
        allowed = true;
      }
    }

    if (!allowed) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`🔒 RBAC: Role "${effective.roleName}" (ID: ${roleId}) denied "${action}" action on "${moduleKey}" for ${req.path}`);
      }
      return res.status(403).json({
        message: `Forbidden: Missing "${action}" permission for "${moduleKey}"`,
      });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`✅ RBAC: Role "${effective.roleName}" (ID: ${roleId}) granted ${action} access to ${moduleKey} for ${req.method} ${req.path}`);
    }
    next();
  } catch (error) {
    console.error('RBAC global middleware error:', error);
    return res.status(500).json({ message: 'Server error during authorization check' });
  }
};

module.exports = {
  checkPermission,
  rbacMiddleware,
  getModuleFromPath,
  URL_TO_MODULE,
  checkAssignPermission,
  canAssignPermissions,
  invalidateRoleCache,
  invalidateUserCache,
  resolveUserEffectivePermissions,
  hasModulePermission,
};