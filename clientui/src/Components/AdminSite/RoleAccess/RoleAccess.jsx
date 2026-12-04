import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import axiosInstance from "../utils/axiosInstance";
import * as API from "../../Endpoint/Endpoint";
import toast from "react-hot-toast";
import { ShieldCheck, Users, Plus, RotateCcw, Search } from "lucide-react";
import { fetchMyEffectivePermissions, usePermission } from "../../../utils/permissions";
import TitleBar from "../../TitleBar";

const MODULE_GROUPS = [
  { key: "all", label: "All Modules" },
  { key: "core", label: "Core & Analytics" },
  { key: "crm", label: "CRM" },
  { key: "inventory", label: "Inventory" },
  { key: "procurement", label: "Procurement" },
  { key: "sales", label: "Sales" },
  { key: "finance", label: "Finance" },
  { key: "operations", label: "Production & WMS" },
  { key: "admin", label: "HR, Admin & System" },
];

const MODULES = [
  { key: "dashboard", label: "Dashboard", group: "core" },
  { key: "reports", label: "Reports & Analytics", group: "core" },
  { key: "chat", label: "Teams Chat", group: "core" },

  { key: "accounts", label: "CRM Accounts", group: "crm" },
  { key: "contacts", label: "CRM Contacts", group: "crm" },
  { key: "leads", label: "CRM Leads", group: "crm" },
  { key: "opportunities", label: "CRM Opportunities", group: "crm" },
  { key: "activities", label: "CRM Activities", group: "crm" },
  { key: "quotes", label: "CRM Quotes", group: "crm" },
  { key: "invoices", label: "CRM Invoices", group: "crm" },
  { key: "payments", label: "CRM Payments", group: "crm" },
  { key: "presales", label: "CRM PreSales", group: "crm" },
  { key: "cases", label: "CRM Cases", group: "crm" },
  { key: "retentions", label: "CRM Retentions", group: "crm" },
  { key: "settings", label: "CRM Master Data & Studio", group: "crm" },

  { key: "products", label: "Products", group: "inventory" },
  { key: "categories", label: "Product Categories", group: "inventory" },
  { key: "units", label: "Units", group: "inventory" },
  { key: "brands", label: "Brands", group: "inventory" },
  { key: "warehouses", label: "Warehouses", group: "inventory" },
  { key: "racks", label: "Warehouse Racks", group: "inventory" },
  { key: "bins", label: "Warehouse Bins", group: "inventory" },
  { key: "stock", label: "Product Stock", group: "inventory" },
  { key: "stockMovements", label: "Stock Movements", group: "inventory" },
  { key: "stockTransfers", label: "Stock Transfers", group: "inventory" },
  { key: "stockAdjustments", label: "Stock Adjustments", group: "inventory" },
  { key: "stockValuation", label: "Stock Valuation", group: "inventory" },
  { key: "reorderLevels", label: "Reorder Levels", group: "inventory" },
  { key: "batches", label: "Batches", group: "inventory" },
  { key: "serialNumbers", label: "Serial Numbers", group: "inventory" },

  { key: "suppliers", label: "Suppliers", group: "procurement" },
  { key: "purchaseOrders", label: "Purchase Orders", group: "procurement" },
  { key: "purchaseRequisitions", label: "Purchase Requisitions", group: "procurement" },
  { key: "grn", label: "Goods Receipt Notes (GRN)", group: "procurement" },
  { key: "rfqs", label: "RFQs", group: "procurement" },

  { key: "customers", label: "Customers", group: "sales" },
  { key: "salesOrders", label: "Sales Orders", group: "sales" },
  { key: "salesQuotations", label: "Sales Quotations", group: "sales" },
  { key: "deliveryChallans", label: "Delivery Challans", group: "sales" },
  { key: "salesReturns", label: "Sales Returns", group: "sales" },

  { key: "expenses", label: "Expenses", group: "finance" },
  { key: "purchaseReturns", label: "Purchase Returns", group: "finance" },
  { key: "accounting", label: "Chart of Accounts & Journals", group: "finance" },
  { key: "finance", label: "Finance (Currencies, HSN, Price Lists)", group: "finance" },

  { key: "bom", label: "Bill of Materials (BOM)", group: "operations" },
  { key: "productionOrders", label: "Production Orders", group: "operations" },
  { key: "wms", label: "WMS (Cycle Count, Picking, Putaway)", group: "operations" },
  { key: "approvals", label: "Approval Workflows", group: "operations" },

  { key: "users", label: "Users Management", group: "admin" },
  { key: "roles", label: "Roles & Access Control", group: "admin" },
  { key: "userTypes", label: "User Types", group: "admin" },
  { key: "companies", label: "Companies", group: "admin" },
  { key: "departments", label: "Departments", group: "admin" },
  { key: "designations", label: "Designations", group: "admin" },
  { key: "employees", label: "Employees", group: "admin" },
  { key: "dataImportExport", label: "Data Import / Export", group: "admin" },
  { key: "documents", label: "Documents", group: "admin" },
  { key: "email", label: "Email Logs", group: "admin" },
  { key: "auditLogs", label: "Audit Logs", group: "admin" },
];

const ACTIONS = ["view", "create", "edit", "delete", "export"];

const ACTION_LABELS = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  export: "Export",
};

const normalizeModuleEntry = (entry) => {
  if (!entry) return {};
  if (Array.isArray(entry)) {
    return ACTIONS.reduce((acc, a) => {
      acc[a] = entry.includes(a);
      return acc;
    }, {});
  }
  if (typeof entry === "object") {
    return ACTIONS.reduce((acc, a) => {
      acc[a] = entry[a] === true;
      return acc;
    }, {});
  }
  return {};
};

const buildEmptyMatrix = () => {
  const matrix = {};
  MODULES.forEach((mod) => {
    matrix[mod.key] = { view: false, create: false, edit: false, delete: false, export: false };
  });
  return matrix;
};

const expandFlatOrPartialMatrix = (rawPerm, roleId) => {
  if (rawPerm === null) {
    // Null means full access (SuperAdmin/Admin without custom matrix)
    const full = {};
    MODULES.forEach((mod) => {
      full[mod.key] = { view: true, create: true, edit: true, delete: true, export: true };
    });
    return full;
  }

  const base = buildEmptyMatrix();
  if (!rawPerm || typeof rawPerm !== "object") {
    if (Number(roleId) === 1 || Number(roleId) === 2) {
      MODULES.forEach((mod) => {
        base[mod.key] = { view: true, create: true, edit: true, delete: true, export: true };
      });
    }
    return base;
  }

  const hasFlat = ["view", "create", "edit", "delete", "export"].some((a) => rawPerm[a] !== undefined);
  MODULES.forEach((mod) => {
    if (rawPerm[mod.key] !== undefined) {
      base[mod.key] = normalizeModuleEntry(rawPerm[mod.key]);
    } else if (hasFlat) {
      base[mod.key] = {
        view: Boolean(rawPerm.view),
        create: Boolean(rawPerm.create),
        edit: Boolean(rawPerm.edit),
        delete: Boolean(rawPerm.delete),
        export: Boolean(rawPerm.export),
      };
    }
  });
  return base;
};

const RoleAccess = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "users" ? "users" : "roles";
  const queryUserId = searchParams.get("userId") || "";

  const { user: sessionUser, isSuperAdmin, isAdminOrAbove } = usePermission();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [moduleSearch, setModuleSearch] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("all");

  // Role permissions state
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedRole, setSelectedRole] = useState("");

  // Create Role modal
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [creatingRole, setCreatingRole] = useState(false);

  // User permissions state
  const [usersList, setUsersList] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(queryUserId);
  const [userPermLoading, setUserPermLoading] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userMeta, setUserMeta] = useState(null);
  const [userInheritedMatrix, setUserInheritedMatrix] = useState(() => buildEmptyMatrix());
  const [userEffectiveMatrix, setUserEffectiveMatrix] = useState(() => buildEmptyMatrix());
  const [userOverrideKeys, setUserOverrideKeys] = useState(new Set());
  const [userModuleFlags, setUserModuleFlags] = useState({ crm: true, erp: true });

  const filteredModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    return MODULES.filter((m) => {
      if (selectedGroup !== "all" && m.group !== selectedGroup) return false;
      if (q && !m.label.toLowerCase().includes(q) && !m.key.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [moduleSearch, selectedGroup]);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(API.ROLES);
      const rolesData = response.data || [];
      setRoles(rolesData);

      const permsMap = {};
      await Promise.all(
        rolesData.map(async (role) => {
          try {
            const permsRes = await axiosInstance.get(`${API.API_BASE_URL}/roles/${role.Id}/permissions`);
            const raw = permsRes.data?.permissions;
            const hasSaved = raw && typeof raw === "object" && Object.keys(raw).length > 0;
            permsMap[role.Id] = hasSaved ? expandFlatOrPartialMatrix(raw, role.Id) : buildEmptyMatrix();
            if (!hasSaved && Number(role.Id) <= 2) {
              permsMap[role.Id] = expandFlatOrPartialMatrix(null, role.Id);
            }
          } catch {
            permsMap[role.Id] = buildEmptyMatrix();
          }
        })
      );
      setPermissions(permsMap);

      if (rolesData.length > 0) {
        setSelectedRole((prev) => prev || String(rolesData[0].Id));
      }
    } catch (error) {
      console.error("Error fetching roles:", error);
      toast.error("Failed to load roles");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsersForTab = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`${API.GETALLUSERS}?limit=100&page=1`);
      const list = res.data?.users || res.data?.data || [];
      setUsersList(Array.isArray(list) ? list : []);
      if (!selectedUserId && list.length > 0) {
        const firstEditable = list.find((u) => Number(u.roleId) !== 1) || list[0];
        if (firstEditable?.id) setSelectedUserId(String(firstEditable.id));
      }
    } catch {
      toast.error("Failed to load users list");
    }
  }, [selectedUserId]);

  useEffect(() => {
    fetchRoles();
    fetchUsersForTab();
  }, [fetchRoles, fetchUsersForTab]);

  const loadSelectedUserPermissions = useCallback(async (uid) => {
    if (!uid) return;
    setUserPermLoading(true);
    try {
      const res = await axiosInstance.get(API.USER_PERMISSIONS.GET(uid));
      const data = res.data;
      setUserMeta(data);

      const roleMatrix = expandFlatOrPartialMatrix(data.rolePermissions, data.roleId);
      const userOverrideObj = data.userPermissions && typeof data.userPermissions === "object" ? data.userPermissions : {};
      const effectiveMatrix = expandFlatOrPartialMatrix(data.rolePermissions, data.roleId);

      const overrideKeys = new Set();
      Object.entries(userOverrideObj).forEach(([k, v]) => {
        if (v && typeof v === "object") {
          effectiveMatrix[k] = normalizeModuleEntry(v);
          overrideKeys.add(k);
        }
      });

      setUserInheritedMatrix(roleMatrix);
      setUserEffectiveMatrix(effectiveMatrix);
      setUserOverrideKeys(overrideKeys);
      setUserModuleFlags(
        data.moduleAccess && typeof data.moduleAccess === "object"
          ? { crm: Boolean(data.moduleAccess.crm), erp: Boolean(data.moduleAccess.erp) }
          : {
              crm: Number(data.roleId) <= 3,
              erp: Number(data.roleId) <= 4,
            }
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load user permissions");
    } finally {
      setUserPermLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "users" && selectedUserId) {
      loadSelectedUserPermissions(selectedUserId);
    }
  }, [activeTab, selectedUserId, loadSelectedUserPermissions]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    if (tab === "users" && selectedUserId) next.set("userId", selectedUserId);
    setSearchParams(next, { replace: true });
  };

  // ── Role Permission Handlers ─────────────────────────────────────────────────
  const handlePermissionChange = (roleId, moduleKey, action) => {
    setPermissions((prev) => ({
      ...prev,
      [roleId]: {
        ...prev[roleId],
        [moduleKey]: {
          ...(prev[roleId]?.[moduleKey] || {}),
          [action]: !(prev[roleId]?.[moduleKey]?.[action] || false),
        },
      },
    }));
  };

  const handleSelectAllModule = (roleId, moduleKey, value) => {
    setPermissions((prev) => {
      const updatedModule = {};
      ACTIONS.forEach((action) => {
        updatedModule[action] = value;
      });
      return {
        ...prev,
        [roleId]: {
          ...prev[roleId],
          [moduleKey]: updatedModule,
        },
      };
    });
  };

  const handleSelectAllRole = (roleId, value) => {
    setPermissions((prev) => {
      const updatedRole = { ...(prev[roleId] || {}) };
      filteredModules.forEach((mod) => {
        updatedRole[mod.key] = {};
        ACTIONS.forEach((action) => {
          updatedRole[mod.key][action] = value;
        });
      });
      return {
        ...prev,
        [roleId]: updatedRole,
      };
    });
  };

  const savePermissions = async () => {
    if (!selectedRole) return toast.error("Please select a role");

    setSaving(true);
    try {
      const rolePermissions = permissions[selectedRole] || {};
      await axiosInstance.post(`${API.API_BASE_URL}/roles/${selectedRole}/permissions`, {
        permissions: rolePermissions,
      });
      toast.success("Role permissions saved");
      if (Number(sessionUser?.roleId) === Number(selectedRole)) {
        await fetchMyEffectivePermissions();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save role permissions");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    const trimmed = newRoleName.trim();
    if (!trimmed) return toast.error("Role name is required");
    setCreatingRole(true);
    try {
      const res = await axiosInstance.post(`${API.API_BASE_URL}/roles/create`, {
        roleName: trimmed,
        isActive: true,
        permissions: {},
      });
      toast.success(`Role "${trimmed}" created`);
      setNewRoleName("");
      setShowCreateRoleModal(false);
      await fetchRoles();
      if (res.data?.Id) setSelectedRole(String(res.data.Id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create role");
    } finally {
      setCreatingRole(false);
    }
  };

  // ── User Permission Handlers ─────────────────────────────────────────────────
  const handleUserPermToggle = (moduleKey, action) => {
    setUserEffectiveMatrix((prev) => ({
      ...prev,
      [moduleKey]: {
        ...(prev[moduleKey] || {}),
        [action]: !(prev[moduleKey]?.[action] || false),
      },
    }));
    setUserOverrideKeys((prev) => {
      const next = new Set(prev);
      next.add(moduleKey);
      return next;
    });
  };

  const handleUserModuleAll = (moduleKey, value) => {
    setUserEffectiveMatrix((prev) => ({
      ...prev,
      [moduleKey]: ACTIONS.reduce((acc, a) => ({ ...acc, [a]: value }), {}),
    }));
    setUserOverrideKeys((prev) => {
      const next = new Set(prev);
      next.add(moduleKey);
      return next;
    });
  };

  const handleUserSelectAllFiltered = (value) => {
    const nextOverrides = new Set(userOverrideKeys);
    setUserEffectiveMatrix((prev) => {
      const next = { ...prev };
      filteredModules.forEach((mod) => {
        next[mod.key] = ACTIONS.reduce((acc, a) => ({ ...acc, [a]: value }), {});
        nextOverrides.add(mod.key);
      });
      return next;
    });
    setUserOverrideKeys(nextOverrides);
  };

  const handleSaveUserPermissions = async () => {
    if (!selectedUserId) return toast.error("Select a user first");
    setUserSaving(true);
    try {
      // Save only modules where user differs from inherited role OR was explicitly overridden
      const payload = {};
      MODULES.forEach((mod) => {
        const eff = userEffectiveMatrix[mod.key] || {};
        const inh = userInheritedMatrix[mod.key] || {};
        const differs = ACTIONS.some((a) => Boolean(eff[a]) !== Boolean(inh[a]));
        if (differs || userOverrideKeys.has(mod.key)) {
          payload[mod.key] = ACTIONS.reduce((acc, a) => ({ ...acc, [a]: Boolean(eff[a]) }), {});
        }
      });

      await Promise.all([
        axiosInstance.post(API.USER_PERMISSIONS.SAVE(selectedUserId), { permissions: payload }),
        axiosInstance.patch(API.USER_MODULE_ACCESS.SET(selectedUserId), { modules: userModuleFlags }),
      ]);

      toast.success("User permissions & portal access saved");
      await loadSelectedUserPermissions(selectedUserId);

      const currentUid = Number(sessionUser?.id ?? sessionUser?.userId ?? 0);
      if (currentUid === Number(selectedUserId)) {
        await fetchMyEffectivePermissions();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save user permissions");
    } finally {
      setUserSaving(false);
    }
  };

  const handleResetUserPermissions = async () => {
    if (!selectedUserId) return;
    if (!window.confirm("Clear all custom permission overrides for this user and inherit role defaults?")) return;
    setUserSaving(true);
    try {
      await Promise.all([
        axiosInstance.delete(API.USER_PERMISSIONS.RESET(selectedUserId)),
        axiosInstance.delete(API.USER_MODULE_ACCESS.RESET(selectedUserId)),
      ]);
      toast.success("User permissions reset to role defaults");
      await loadSelectedUserPermissions(selectedUserId);
      const currentUid = Number(sessionUser?.id ?? sessionUser?.userId ?? 0);
      if (currentUid === Number(selectedUserId)) {
        await fetchMyEffectivePermissions();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reset user permissions");
    } finally {
      setUserSaving(false);
    }
  };

  const filteredUsersList = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (!q) return true;
      return (
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.email || "").toLowerCase().includes(q) ||
        String(u.roleName || "").toLowerCase().includes(q)
      );
    });
  }, [usersList, userSearch]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-10">
        <div className="text-slate-600 dark:text-slate-300 font-medium">Loading permissions center...</div>
      </div>
    );
  }

  const selectedRoleData = roles.find((r) => String(r.Id) === selectedRole);
  const currentPermissions = permissions[selectedRole] || {};
  const isRoleReadOnly =
    Number(selectedRole) === 1 ||
    (!isSuperAdmin && Number(selectedRole) === 2) ||
    !isAdminOrAbove;

  const isTargetUserSuperAdmin = Number(userMeta?.roleId) === 1;
  const isTargetUserProtectedAdmin = !isSuperAdmin && Number(userMeta?.roleId) === 2 && Number(sessionUser?.id) !== Number(selectedUserId);
  const isUserReadOnly = !isAdminOrAbove || isTargetUserSuperAdmin || isTargetUserProtectedAdmin;

  return (
    <div className="w-full space-y-5 p-3 sm:p-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        {/* Header & Tabs */}
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Dynamic Access & Permissions Center
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Assign permissions by Role or configure per-User overrides. Users automatically see only permitted modules and actions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => switchTab("roles")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "roles"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Role Permissions
            </button>
            <button
              type="button"
              onClick={() => switchTab("users")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "users"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              }`}
            >
              <Users className="h-4 w-4" />
              User Permissions
            </button>
          </div>
        </div>

        {/* ══════════════════ TAB 1: ROLE PERMISSIONS ══════════════════ */}
        {activeTab === "roles" && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((role) => (
                  <button
                    key={role.Id}
                    type="button"
                    onClick={() => setSelectedRole(String(role.Id))}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                      selectedRole === String(role.Id)
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    }`}
                  >
                    {role.RoleName}
                  </button>
                ))}
                {isAdminOrAbove && (
                  <button
                    type="button"
                    onClick={() => setShowCreateRoleModal(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-blue-400 px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Role
                  </button>
                )}
              </div>

              {selectedRoleData && (
                <button
                  type="button"
                  onClick={savePermissions}
                  disabled={saving || isRoleReadOnly}
                  className="btn-brand-primary text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Role Permissions"}
                </button>
              )}
            </div>

            {selectedRoleData && (
              <>
                {isRoleReadOnly && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
                    {Number(selectedRole) === 1
                      ? "SuperAdmin always retains unrestricted full access across the platform."
                      : "You cannot modify Admin role permissions."}
                  </div>
                )}

                {/* Search & Group Filter */}
                <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="Filter modules..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {MODULE_GROUPS.map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => setSelectedGroup(g.key)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          selectedGroup === g.key
                            ? "bg-slate-800 text-white dark:bg-blue-600"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  {!isRoleReadOnly && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectAllRole(selectedRole, true)}
                        className="rounded border border-green-300 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-green-700 dark:text-green-400 hover:bg-green-50"
                      >
                        Grant Visible
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectAllRole(selectedRole, false)}
                        className="rounded border border-red-300 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50"
                      >
                        Revoke Visible
                      </button>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700 text-sm">
                    <thead className="bg-slate-100 dark:bg-slate-800">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                          Module ({filteredModules.length})
                        </th>
                        {ACTIONS.map((action) => (
                          <th key={action} className="px-3 py-3 text-center text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                            {ACTION_LABELS[action]}
                          </th>
                        ))}
                        <th className="px-3 py-3 text-center text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                          All
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredModules.map((mod) => {
                        const modulePerms = currentPermissions[mod.key] || {};
                        const allSelected = ACTIONS.every((action) => modulePerms[action]);
                        const someSelected = ACTIONS.some((action) => modulePerms[action]);

                        return (
                          <tr key={mod.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span className="font-medium text-slate-800 dark:text-slate-100">{mod.label}</span>
                              <span className="ml-2 text-[11px] uppercase tracking-wide text-slate-400">
                                {mod.group}
                              </span>
                            </td>
                            {ACTIONS.map((action) => (
                              <td key={action} className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isRoleReadOnly}
                                  checked={modulePerms[action] || false}
                                  onChange={() => handlePermissionChange(selectedRole, mod.key, action)}
                                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                                />
                              </td>
                            ))}
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                disabled={isRoleReadOnly}
                                checked={allSelected}
                                ref={(el) => {
                                  if (el) el.indeterminate = someSelected && !allSelected;
                                }}
                                onChange={() => handleSelectAllModule(selectedRole, mod.key, !allSelected)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}

        {/* ══════════════════ TAB 2: USER PERMISSIONS ══════════════════ */}
        {activeTab === "users" && (
          <div className="space-y-5">
            {/* User Picker */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-end rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Search User
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter by name, email, role..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Select User ({filteredUsersList.length})
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedUserId(nextId);
                    const next = new URLSearchParams(searchParams);
                    next.set("tab", "users");
                    if (nextId) next.set("userId", nextId);
                    setSearchParams(next, { replace: true });
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
                >
                  <option value="">-- Choose User --</option>
                  {filteredUsersList.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.name} ({u.email}) — {u.roleName || `Role #${u.roleId}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {!isUserReadOnly && selectedUserId && (
                  <>
                    <button
                      type="button"
                      onClick={handleResetUserPermissions}
                      disabled={userSaving}
                      className="btn-brand-soft inline-flex items-center gap-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset to Role
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveUserPermissions}
                      disabled={userSaving}
                      className="btn-brand-primary text-white text-xs"
                    >
                      {userSaving ? "Saving..." : "Save User Permissions"}
                    </button>
                  </>
                )}
              </div>
            </div>

            {userPermLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading user permissions...</div>
            ) : !selectedUserId || !userMeta ? (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-800 dark:text-amber-200">
                Select a user above to inspect and customize their effective permissions.
              </div>
            ) : (
              <>
                {/* User Summary & Portal Flags */}
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-white dark:bg-slate-900">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {userMeta.userName}
                      </h3>
                      <span className="rounded-full bg-blue-100 dark:bg-blue-900/50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                        Role: {userMeta.roleName || `#${userMeta.roleId}`}
                      </span>
                      {userOverrideKeys.size > 0 && (
                        <span className="rounded-full bg-violet-100 dark:bg-violet-900/40 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                          {userOverrideKeys.size} Module Overrides
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{userMeta.email}</p>
                  </div>

                  {!isUserReadOnly && (
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="erp-form-checkbox cursor-pointer">
                        <input
                          type="checkbox"
                          checked={userModuleFlags.crm}
                          onChange={(e) => setUserModuleFlags((f) => ({ ...f, crm: e.target.checked }))}
                          className="h-4 w-4 rounded text-blue-600"
                        />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          CRM Portal Enabled
                        </span>
                      </label>
                      <label className="erp-form-checkbox cursor-pointer">
                        <input
                          type="checkbox"
                          checked={userModuleFlags.erp}
                          onChange={(e) => setUserModuleFlags((f) => ({ ...f, erp: e.target.checked }))}
                          className="h-4 w-4 rounded text-emerald-600"
                        />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          ERP Portal Enabled
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {isUserReadOnly && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
                    {isTargetUserSuperAdmin
                      ? "SuperAdmin always has unrestricted access and cannot be restricted."
                      : "You cannot modify this Admin user's permissions."}
                  </div>
                )}

                {/* Search & Group Filter */}
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="Filter modules..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {MODULE_GROUPS.map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => setSelectedGroup(g.key)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          selectedGroup === g.key
                            ? "bg-slate-800 text-white dark:bg-blue-600"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  {!isUserReadOnly && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleUserSelectAllFiltered(true)}
                        className="rounded border border-green-300 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-green-700 dark:text-green-400 hover:bg-green-50"
                      >
                        Grant Visible
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUserSelectAllFiltered(false)}
                        className="rounded border border-red-300 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50"
                      >
                        Revoke Visible
                      </button>
                    </div>
                  )}
                </div>

                {/* User Matrix */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700 text-sm">
                    <thead className="bg-slate-100 dark:bg-slate-800">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                          Module ({filteredModules.length})
                        </th>
                        {ACTIONS.map((action) => (
                          <th key={action} className="px-3 py-3 text-center text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                            {ACTION_LABELS[action]}
                          </th>
                        ))}
                        <th className="px-3 py-3 text-center text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                          All
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredModules.map((mod) => {
                        const modulePerms = userEffectiveMatrix[mod.key] || {};
                        const inheritedPerms = userInheritedMatrix[mod.key] || {};
                        const isOverridden =
                          userOverrideKeys.has(mod.key) ||
                          ACTIONS.some((a) => Boolean(modulePerms[a]) !== Boolean(inheritedPerms[a]));
                        const allSelected = ACTIONS.every((action) => modulePerms[action]);
                        const someSelected = ACTIONS.some((action) => modulePerms[action]);

                        return (
                          <tr
                            key={mod.key}
                            className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                              isOverridden ? "bg-violet-50/40 dark:bg-violet-950/20" : ""
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span className="font-medium text-slate-800 dark:text-slate-100">{mod.label}</span>
                              {isOverridden && (
                                <span className="ml-2 rounded bg-violet-100 dark:bg-violet-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                  Override
                                </span>
                              )}
                            </td>
                            {ACTIONS.map((action) => (
                              <td key={action} className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isUserReadOnly}
                                  checked={modulePerms[action] || false}
                                  onChange={() => handleUserPermToggle(mod.key, action)}
                                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                                />
                              </td>
                            ))}
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                disabled={isUserReadOnly}
                                checked={allSelected}
                                ref={(el) => {
                                  if (el) el.indeterminate = someSelected && !allSelected;
                                }}
                                onChange={() => handleUserModuleAll(mod.key, !allSelected)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Create Role Modal */}
      {showCreateRoleModal && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="erp-animate-modal w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden erp-form-scope">
            <TitleBar title="Create Custom Role" onClose={() => setShowCreateRoleModal(false)} />
            <form onSubmit={handleCreateRole} className="p-6 space-y-4">
              <div>
                <label className="erp-form-label">Role Name *</label>
                <input
                  type="text"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g., Sales Executive, Warehouse Supervisor"
                  required
                  autoFocus
                />
              </div>
              <div className="erp-form-footer">
                <button
                  type="button"
                  onClick={() => setShowCreateRoleModal(false)}
                  className="btn-brand-soft"
                  disabled={creatingRole}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-brand-primary text-white"
                  disabled={creatingRole}
                >
                  {creatingRole ? "Creating..." : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoleAccess;
