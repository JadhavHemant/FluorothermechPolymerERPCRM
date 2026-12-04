/**
 * Frontend Permission Helpers
 * 
 * Centralized permission checking for the React UI.
 * Mirrors the backend's permission matrix for consistent UX.
 * 
 * NOTE: Frontend permission checks are UX-only. The real security
 * boundary is the backend. Always validate on the server.
 */

import { useEffect, useState } from 'react';
import axiosInstance from '../Components/AdminSite/utils/axiosInstance';
import { USER_PERMISSIONS } from '../Components/Endpoint/Endpoint';
import { getSessionUser } from './sessionUser';

// ── Role Constants ─────────────────────────────────────────────────────

export const ROLES = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  MANAGER: 3,
  EMPLOYEE: 4,
  CUSTOMER: 5,
};

export const ROLE_NAMES = {
  1: 'Super Admin',
  2: 'Admin',
  3: 'Manager',
  4: 'Team Lead',
  5: 'Sales Executive',
  6: 'Support Executive',
};

export const ROLE_HIERARCHY = [5, 4, 3, 2, 1]; // lowest → highest

// ── Permission Matrix ──────────────────────────────────────────────────

/**
 * Default permission matrix matching the backend.
 * null = full access, array = allowed actions list, empty = no access.
 * 
 * Format: { [roleId]: { [resource]: ['action1', 'action2', ...] } }
 */
const DEFAULT_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: null, // full access — bypass all checks

  [ROLES.ADMIN]: null, // full access within company scope

  [ROLES.MANAGER]: {
    dashboard: ['view'],
    users: ['view', 'edit'],
    products: ['view', 'create', 'edit', 'export'],
    categories: ['view', 'export'],
    units: ['view', 'export'],
    brands: ['view', 'export'],
    warehouses: ['view', 'edit', 'export'],
    stock: ['view', 'create', 'edit', 'export'],
    stockMovements: ['view', 'create', 'edit', 'export'],
    suppliers: ['view', 'export'],
    purchaseOrders: ['view', 'create', 'edit', 'export'],
    purchaseRequisitions: ['view', 'create', 'edit', 'export'],
    purchaseReturns: ['view', 'create', 'edit', 'export'],
    salesOrders: ['view', 'create', 'edit', 'export'],
    salesQuotations: ['view', 'create', 'edit', 'export'],
    deliveryChallans: ['view', 'create', 'edit', 'export'],
    salesReturns: ['view', 'create', 'edit', 'export'],
    customers: ['view', 'create', 'edit', 'export'],
    accounts: ['view', 'create', 'edit', 'export'],
    contacts: ['view', 'create', 'edit', 'export'],
    leads: ['view', 'create', 'edit', 'export'],
    opportunities: ['view', 'create', 'edit', 'export'],
    presales: ['view', 'create', 'edit', 'export'],
    cases: ['view', 'create', 'edit', 'export'],
    reports: ['view', 'export'],
    approvals: ['view', 'create', 'edit', 'export'],
    chat: ['view', 'create', 'edit'],
    notifications: ['view'],
    settings: [],
    roles: [],
    companies: [],
    billing: ['view'],
  },

  [ROLES.EMPLOYEE]: {
    dashboard: ['view'],
    accounts: ['view', 'create'],
    contacts: ['view', 'create'],
    leads: ['view', 'create'],
    opportunities: ['view', 'create'],
    activities: ['view', 'create'],
    quotes: ['view', 'create'],
    invoices: ['view', 'create'],
    payments: ['view', 'create'],
    presales: ['view', 'create'],
    cases: ['view', 'create'],
    retentions: ['view', 'create'],
    products: ['view', 'export'],
    categories: ['view', 'export'],
    units: ['view', 'export'],
    brands: ['view', 'export'],
    warehouses: ['view', 'export'],
    stock: ['view', 'export'],
    stockMovements: ['view', 'export'],
    suppliers: ['view', 'export'],
    purchaseOrders: ['view', 'export'],
    salesOrders: ['view', 'export'],
    customers: ['view', 'export'],
    salesQuotations: ['view', 'export'],
    chat: ['view'],
    notifications: ['view'],
  },

  [ROLES.CUSTOMER]: {
    salesOrders: ['view'],
    invoices: ['view'],
    customers: ['view'],
    notifications: ['view'],
  },
};

// ── Permission Checking ────────────────────────────────────────────────

const LIVE_PERM_PREFIX = 'erp_live_perms_v1:';
export const PERMISSIONS_UPDATED_EVENT = 'erp:permissions-updated';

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
  salesOrders: ['salesOrders', 'sales-orders'],
};

const CRM_MODULE_SET = new Set([
  'accounts', 'contacts', 'leads', 'opportunities', 'opportunityProducts',
  'activities', 'quotes', 'invoices', 'payments', 'retentions', 'presales',
  'cases', 'comments', 'assignments', 'visibility', 'groups', 'groupMembers',
]);

const ERP_MODULE_SET = new Set([
  'products', 'productCategory', 'categories', 'units', 'brands', 'warehouses',
  'productStock', 'stock', 'stockMovements', 'purchaseOrders', 'purchaseOrderItems',
  'salesOrders', 'suppliers', 'customers', 'taxes', 'productTaxMap',
  'stockTransfers', 'stockAdjustments', 'stockValuation', 'reorderLevels',
  'grn', 'batches', 'serialNumbers', 'erp', 'wms', 'accounting', 'finance',
  'rfqs', 'racks', 'bins', 'departments', 'designations', 'employees',
  'purchaseRequisitions', 'purchaseReturns', 'salesQuotations', 'deliveryChallans',
  'salesReturns', 'bom', 'productionOrders', 'expenses', 'approvals', 'dataImportExport',
]);

const resolveUserIdFromObj = (user) => Number(user?.id ?? user?.userId ?? user?.UserId ?? 0);

export const readLivePermissionsCache = (user = getSessionUser()) => {
  const userId = resolveUserIdFromObj(user);
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`${LIVE_PERM_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setLivePermissionsCache = (userId, payload) => {
  if (!userId || !payload) return;
  try {
    localStorage.setItem(`${LIVE_PERM_PREFIX}${userId}`, JSON.stringify(payload));
    if (payload.moduleAccess && typeof payload.moduleAccess.crm === 'boolean' && typeof payload.moduleAccess.erp === 'boolean') {
      localStorage.setItem(`uma:${userId}`, JSON.stringify(payload.moduleAccess));
    }
    window.dispatchEvent(new CustomEvent(PERMISSIONS_UPDATED_EVENT, { detail: { userId, payload } }));
  } catch {
    // ignore storage errors
  }
};

export const clearLivePermissionsCache = (userId) => {
  if (!userId) return;
  try {
    localStorage.removeItem(`${LIVE_PERM_PREFIX}${userId}`);
    window.dispatchEvent(new CustomEvent(PERMISSIONS_UPDATED_EVENT, { detail: { userId, payload: null } }));
  } catch {
    // ignore
  }
};

export const fetchMyEffectivePermissions = async () => {
  try {
    const res = await axiosInstance.get(USER_PERMISSIONS.ME);
    const data = res.data;
    if (data?.userId) {
      setLivePermissionsCache(data.userId, data);
    }
    return data;
  } catch {
    return null;
  }
};

const lookupPermEntry = (permObj, resource) => {
  if (!permObj || typeof permObj !== 'object') return undefined;
  const candidates = MODULE_ALIASES[resource] || [resource];
  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(permObj, key) && permObj[key] !== undefined && permObj[key] !== null) {
      return permObj[key];
    }
  }
  return undefined;
};

/**
 * Get the effective permissions for a user.
 * Prefers live DB-synced permissions (user overrides + role permissions),
 * falling back to DEFAULT_PERMISSIONS when not yet fetched.
 *
 * @param {Object} [user] - User object (defaults to session user)
 * @returns {Object|null} Permissions object, or null for full access
 */
export const getPermissions = (user = getSessionUser()) => {
  if (!user) return {};

  const live = readLivePermissionsCache(user);
  if (live) {
    if (live.isSuperAdmin) return null;
    if (live.effectivePermissions !== undefined) return live.effectivePermissions;
  }

  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  if (user?.effectivePermissions !== undefined) return user.effectivePermissions;
  return DEFAULT_PERMISSIONS[roleId] || {};
};

/**
 * Check if a user has permission for a specific resource+action.
 *
 * @param {string} resource - Resource key (e.g., 'users', 'products')
 * @param {string} action - Action key (e.g., 'view', 'create', 'edit', 'delete', 'export')
 * @param {Object} [user] - User object (defaults to session user)
 * @returns {boolean}
 */
export const hasPermission = (resource, action = 'view', user = getSessionUser()) => {
  if (!user) return false;

  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  const roleName = String(user?.roleName ?? user?.RoleName ?? '').trim().toLowerCase();

  // Superadmin has full access
  if (roleId === ROLES.SUPER_ADMIN || roleName === 'super admin' || roleName === 'superadmin') return true;

  const live = readLivePermissionsCache(user);
  const moduleAccess = live?.moduleAccess ?? user?.moduleAccess ?? null;

  if (moduleAccess) {
    if (moduleAccess.crm === false && CRM_MODULE_SET.has(resource)) return false;
    if (moduleAccess.erp === false && ERP_MODULE_SET.has(resource)) return false;
  }

  const userPerms = live?.userPermissions;
  if (userPerms && typeof userPerms === 'object' && Object.keys(userPerms).length > 0) {
    const userEntry = lookupPermEntry(userPerms, resource);
    if (userEntry !== undefined) {
      if (Array.isArray(userEntry)) return userEntry.includes(action);
      if (typeof userEntry === 'object') return userEntry[action] === true;
      return Boolean(userEntry);
    }
  }

  const rolePerms =
    live?.rolePermissions !== undefined
      ? live.rolePermissions
      : live?.effectivePermissions !== undefined
      ? live.effectivePermissions
      : user?.effectivePermissions !== undefined
      ? user.effectivePermissions
      : (roleName.replace(/[\s_-]+/g, '') === 'customer'
          ? DEFAULT_PERMISSIONS[ROLES.CUSTOMER]
          : DEFAULT_PERMISSIONS[roleId] || DEFAULT_PERMISSIONS[ROLES.EMPLOYEE]);

  if (rolePerms === null) return true; // full access (e.g. Admin without restrictions)
  if (!rolePerms || typeof rolePerms !== 'object') return false;

  const resourcePerms = lookupPermEntry(rolePerms, resource);
  if (!resourcePerms) {
    const hasFlatActions = ['view', 'create', 'edit', 'delete', 'export', 'import']
      .some((k) => rolePerms[k] !== undefined);
    if (hasFlatActions) {
      return rolePerms[action] === true;
    }
    return false;
  }

  if (Array.isArray(resourcePerms)) return resourcePerms.includes(action);
  if (typeof resourcePerms === 'object') return resourcePerms[action] === true;
  return Boolean(resourcePerms);
};

/**
 * Check if user can access a module (any action).
 * 
 * @param {string} resource - Resource key
 * @param {Object} [user] - User object
 * @returns {boolean}
 */
export const canAccessModule = (resource, user = getSessionUser()) => {
  return hasPermission(resource, 'view', user);
};

/**
 * Check if user is superadmin.
 */
export const isSuperAdmin = (user = getSessionUser()) => {
  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  return roleId === ROLES.SUPER_ADMIN;
};

/**
 * Check if user is admin or above.
 */
export const isAdminOrAbove = (user = getSessionUser()) => {
  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  return roleId <= ROLES.ADMIN;
};

/**
 * Check if user is manager or above.
 */
export const isManagerOrAbove = (user = getSessionUser()) => {
  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  return roleId <= ROLES.MANAGER;
};

/**
 * Get user's role level (1 = highest privilege, 5 = lowest).
 */
export const getRoleLevel = (user = getSessionUser()) => {
  return Number(user?.roleId ?? user?.RoleId ?? ROLES.CUSTOMER);
};

/**
 * Compare two role IDs — returns true if roleA has equal or higher privilege than roleB.
 */
export const isRoleAtLeast = (roleA, roleB) => {
  return Number(roleA) <= Number(roleB);
};

// ── React Hook ─────────────────────────────────────────────────────────

/**
 * React hook for permission checking in components.
 * 
 * Usage:
 *   const { can, isAdmin, isManager } = usePermission();
 *   if (can('products', 'create')) { ... }
 *   if (isAdmin) { ... }
 */
export const usePermission = () => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(PERMISSIONS_UPDATED_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(PERMISSIONS_UPDATED_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const user = getSessionUser();
  const roleId = Number(user?.roleId ?? user?.RoleId ?? 0);
  const rawRoleName = String(user?.roleName ?? user?.RoleName ?? '').trim();
  const normRoleName = rawRoleName.toLowerCase().replace(/[\s_-]+/g, '');
  const isCustRole = normRoleName === 'customer';

  return {
    /** Check permission for resource + action */
    can: (resource, action = 'view') => hasPermission(resource, action, user),

    /** Check if user can access a module */
    canAccess: (resource) => canAccessModule(resource, user),

    /** Current role ID */
    roleId,

    /** Current role name */
    roleName: rawRoleName || ROLE_NAMES[roleId] || 'Unknown',

    /** Role hierarchy checks */
    isSuperAdmin: roleId === ROLES.SUPER_ADMIN || normRoleName === 'superadmin',
    isAdmin: roleId === ROLES.ADMIN || normRoleName === 'admin',
    isManager: roleId === ROLES.MANAGER || normRoleName === 'manager',
    isEmployee: (roleId >= ROLES.EMPLOYEE && !isCustRole),
    isCustomer: isCustRole,

    /** Combined checks */
    isAdminOrAbove: (roleId > 0 && roleId <= ROLES.ADMIN) || normRoleName === 'superadmin' || normRoleName === 'admin',
    isManagerOrAbove: (roleId > 0 && roleId <= ROLES.MANAGER) || normRoleName === 'superadmin' || normRoleName === 'admin' || normRoleName === 'manager',

    /** User object */
    user,
  };
};

const ADMIN_ROUTE_PERMISSIONS = [
  { path: '/Admin/Accounts', permission: 'accounts:view' },
  { path: '/Admin/Contact', permission: 'contacts:view' },
  { path: '/Admin/Leads', permission: 'leads:view' },
  { path: '/Admin/Opportunities', permission: 'opportunities:view' },
  { path: '/Admin/Activities', permission: 'activities:view' },
  { path: '/Admin/Quotes', permission: 'quotes:view' },
  { path: '/Admin/Invoices', permission: 'invoices:view' },
  { path: '/Admin/Payments', permission: 'payments:view' },
  { path: '/Admin/PreSales', permission: 'presales:view' },
  { path: '/Admin/Cases', permission: 'cases:view' },
  { path: '/Admin/Retentions', permission: 'retentions:view' },
  { path: '/Admin/Master', permission: 'settings:view' },
  { path: '/Admin/CRM/', permission: 'settings:view' },
  { path: '/Admin/ERP/ProductCategory', permission: 'categories:view' },
  { path: '/Admin/ERP/Units', permission: 'units:view' },
  { path: '/Admin/ERP/Brands', permission: 'brands:view' },
  { path: '/Admin/ERP/Products', permission: 'products:view' },
  { path: '/Admin/ERP/Warehouse', permission: 'warehouses:view' },
  { path: '/Admin/ERP/ProductStock', permission: 'stock:view' },
  { path: '/Admin/ERP/StockMovements', permission: 'stockMovements:view' },
  { path: '/Admin/ERP/StockTransfers', permission: 'stockTransfers:view' },
  { path: '/Admin/ERP/StockAdjustments', permission: 'stockAdjustments:view' },
  { path: '/Admin/ERP/StockValuation', permission: 'stockValuation:view' },
  { path: '/Admin/ERP/ReorderLevels', permission: 'reorderLevels:view' },
  { path: '/Admin/ERP/Batches', permission: 'batches:view' },
  { path: '/Admin/ERP/SerialNumbers', permission: 'serialNumbers:view' },
  { path: '/Admin/ERP/PurchaseOrders', permission: 'purchaseOrders:view' },
  { path: '/Admin/ERP/PurchaseOrderItems', permission: 'purchaseOrders:view' },
  { path: '/Admin/ERP/PurchaseRequisitions', permission: 'purchaseRequisitions:view' },
  { path: '/Admin/ERP/GRN', permission: 'grn:view' },
  { path: '/Admin/ERP/Suppliers', permission: 'suppliers:view' },
  { path: '/Admin/ERP/RFQs', permission: 'rfqs:view' },
  { path: '/Admin/ERP/SalesOrders', permission: 'salesOrders:view' },
  { path: '/Admin/ERP/SalesQuotations', permission: 'salesQuotations:view' },
  { path: '/Admin/ERP/DeliveryChallans', permission: 'deliveryChallans:view' },
  { path: '/Admin/ERP/SalesReturns', permission: 'salesReturns:view' },
  { path: '/Admin/ERP/Sell', permission: 'salesOrders:create' },
  { path: '/Admin/ERP/Customers', permission: 'customers:view' },
  { path: '/Admin/ERP/Expenses', permission: 'expenses:view' },
  { path: '/Admin/ERP/PurchaseReturns', permission: 'purchaseReturns:view' },
  { path: '/Admin/ERP/JournalEntries', permission: 'accounting:view' },
  { path: '/Admin/ERP/ChartOfAccounts', permission: 'accounting:view' },
  { path: '/Admin/ERP/FinancialYear', permission: 'finance:view' },
  { path: '/Admin/ERP/Currencies', permission: 'finance:view' },
  { path: '/Admin/ERP/HSNCodes', permission: 'finance:view' },
  { path: '/Admin/ERP/PriceLists', permission: 'finance:view' },
  { path: '/Admin/ERP/InvoiceMatching', permission: 'finance:view' },
  { path: '/Admin/ERP/BOM', permission: 'bom:view' },
  { path: '/Admin/ERP/ProductionOrders', permission: 'productionOrders:view' },
  { path: '/Admin/ERP/WMS/', permission: 'wms:view' },
  { path: '/Admin/ERP/Approvals', permission: 'approvals:view' },
  { path: '/Admin/ERP/ImportExport', permission: 'dataImportExport:view' },
  { path: '/Admin/ERP/AuditLogs', permission: 'auditLogs:view' },
  { path: '/Admin/ERP/Documents', permission: 'documents:view' },
  { path: '/Admin/ERP/EmailLogs', permission: 'email:view' },
  { path: '/Admin/ERP/RecordPermissions', permission: 'roles:view' },
  { path: '/Admin/ERP/Departments', permission: 'departments:view' },
  { path: '/Admin/ERP/Designations', permission: 'designations:view' },
  { path: '/Admin/ERP/Racks', permission: 'racks:view' },
  { path: '/Admin/ERP/Bins', permission: 'bins:view' },
  { path: '/Admin/ERP/ABCAnalysis', permission: 'reports:view' },
  { path: '/Admin/ERP/StockAging', permission: 'reports:view' },
  { path: '/Admin/ERP/VendorPerformance', permission: 'reports:view' },
  { path: '/Admin/HR/Users/Register', permission: 'users:create' },
  { path: '/Admin/HR/Users', permission: 'users:view' },
  { path: '/Admin/HR/Companies', permission: 'companies:view' },
  { path: '/Admin/HR/Roles', permission: 'roles:view' },
  { path: '/Admin/HR/UserTypes', permission: 'userTypes:view' },
  { path: '/Admin/Chat', permission: 'chat:view' },
  { path: '/Admin/Reports', permission: 'reports:view' },
  { path: '/Admin/modules', permission: 'roles:view' },
];

export const canVisitAdminRoute = (pathname, user = getSessionUser()) => {
  if (!pathname || pathname === '/Admin' || pathname === '/Admin/profile' || pathname.startsWith('/Admin/settings') || pathname === '/Admin/ERP/TwoFASetup') {
    return true;
  }
  const match = ADMIN_ROUTE_PERMISSIONS.find(
    (entry) => pathname === entry.path || (entry.path.endsWith('/') && pathname.startsWith(entry.path)) || pathname.startsWith(`${entry.path}/`)
  );
  if (!match) return true;
  const [resource, action] = match.permission.split(':');
  return hasPermission(resource, action || 'view', user);
};

// ── Navigation Filtering ───────────────────────────────────────────────

/**
 * Filter navigation items based on user permissions.
 * 
 * @param {Array} items - Navigation items with optional `permission` field (resource:action)
 * @param {Object} [user] - User object
 * @returns {Array} Filtered navigation items
 */
export const filterNavByPermission = (items, user = getSessionUser()) => {
  return items.filter((item) => {
    if (!item.permission) return true; // no permission required
    const [resource, action] = item.permission.split(':');
    return hasPermission(resource, action || 'view', user);
  });
};

// ── Portal Config ──────────────────────────────────────────────────────

/**
 * Get allowed admin portal sections based on user role.
 */
export const getAllowedAdminSections = (user = getSessionUser()) => {
  const sections = {
    dashboard: { label: 'Dashboard', icon: 'LayoutDashboard', permission: 'dashboard:view' },
    inventory: { label: 'Inventory', icon: 'Package', permission: 'products:view' },
    products: { label: 'Products', icon: 'Package2', permission: 'products:view' },
    categories: { label: 'Categories', icon: 'Tag', permission: 'categories:view' },
    suppliers: { label: 'Suppliers', icon: 'Truck', permission: 'suppliers:view' },
    purchaseOrders: { label: 'Purchase Orders', icon: 'ShoppingCart', permission: 'purchaseOrders:view' },
    salesOrders: { label: 'Sales Orders', icon: 'Receipt', permission: 'salesOrders:view' },
    customers: { label: 'Customers', icon: 'Users', permission: 'customers:view' },
    warehouse: { label: 'Warehouse', icon: 'Warehouse', permission: 'warehouses:view' },
    stockTransfer: { label: 'Stock Transfer', icon: 'ArrowLeftRight', permission: 'stock:view' },
    reports: { label: 'Reports', icon: 'FileText', permission: 'reports:view' },
    analytics: { label: 'Analytics', icon: 'BarChart3', permission: 'reports:view' },
    crm: { label: 'CRM', icon: 'Folder', permission: 'accounts:view' },
    users: { label: 'Users & Roles', icon: 'UserCog', permission: 'users:view' },
    settings: { label: 'Settings', icon: 'Settings', permission: 'settings:view' },
    notifications: { label: 'Notifications', icon: 'Bell', permission: 'notifications:view' },
    chat: { label: 'Chat', icon: 'MessageSquare', permission: 'chat:view' },
  };

  return Object.entries(sections).reduce((acc, [key, section]) => {
    const [resource, action] = section.permission.split(':');
    if (hasPermission(resource, action || 'view', user)) {
      acc[key] = section;
    }
    return acc;
  }, {});
};

export default { hasPermission, usePermission, getPermissions, ROLES, ROLE_NAMES };