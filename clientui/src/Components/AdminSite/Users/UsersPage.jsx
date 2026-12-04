import React, { useEffect, useMemo, useState } from "react";
import axiosInstance from "../utils/axiosInstance";
import * as API from "../../Endpoint/Endpoint";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { resolveAssetUrl } from "../../../utils/assetUrl";
import ClassicCorporateOrgChart from "./ClassicCorporateOrgChart";
import { compressImageFile, formatFileSize } from "../../../utils/imageCompression";
import Cookies from "js-cookie";
import TitleBar from "../../TitleBar";
import SmartSelect from "../utils/SmartSelect";
import {
  fetchUserModuleAccess,
  saveUserModuleAccess,
  resetUserModuleAccess,
  getRoleDefaults,
  readCache,
} from "../../../utils/userModuleAccess";
import { emitCrmChange, subscribeCrmChanges } from "../../../features/crm/utils/crmSync";

const initialForm = {
  name: "",
  email: "",
  otp: "",
  password: "",
  mobileNumber: "",
  companyId: "",
  roleId: "",
  userTypeId: "",
  reportingManagerId: "",
  departmentId: "",
  designationId: "",
  hierarchyLevel: "0",
  address: "",
  city: "",
  state: "",
  country: "",
  postalCode: "",
};

const buildTree = (rows) => {
  const map = new Map();
  rows.forEach((row) => {
    map.set(row.UserId, { ...row, children: [] });
  });

  const roots = [];
  rows.forEach((row) => {
    const node = map.get(row.UserId);
    if (row.ReportingManagerId && map.has(row.ReportingManagerId)) {
      map.get(row.ReportingManagerId).children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
};

const toInitials = (value) => {
  const text = String(value || "").trim();
  if (!text) return "NA";
  const parts = text.split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("");
};

const getHierarchyImage = (node) => {
  const candidate =
    node?.userImage ||
    node?.Image ||
    node?.image ||
    node?.ProfileImage ||
    node?.profileImage ||
    node?.Avatar ||
    node?.avatar ||
    null;

  return candidate ? resolveAssetUrl(candidate) : "";
};

const findNodeById = (nodes, targetId) => {
  for (const node of nodes) {
    if (Number(node.UserId) === Number(targetId)) {
      return node;
    }

    if (node.children?.length) {
      const found = findNodeById(node.children, targetId);
      if (found) return found;
    }
  }
  return null;
};

const countDescendants = (node) => {
  if (!node?.children?.length) return 0;
  return node.children.reduce((total, child) => total + 1 + countDescendants(child), 0);
};

const HierarchyNode = ({
  node,
  depth = 0,
  expandedNodeIds,
  selectedHierarchyNodeId,
  onNodeClick,
}) => {
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  const isExpanded = expandedNodeIds.has(node.UserId);
  const isSelected = selectedHierarchyNodeId === node.UserId;
  const avatarSrc = getHierarchyImage(node);

  return (
    <li className="mb-3" style={{ marginLeft: `${depth * 12}px` }}>
      <button
        type="button"
        onClick={() => onNodeClick(node)}
        className={`group relative w-full overflow-hidden rounded-2xl border px-4 py-3 text-left text-sm shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-md ${
          isSelected
            ? "border-cyan-300 bg-cyan-50"
            : "border-slate-200 bg-white hover:border-slate-300"
        }`}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/60 via-transparent to-slate-100/40 opacity-80" />
        <div className="relative flex items-start gap-3">
          <span
            className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
              hasChildren
                ? "border-slate-300  text-slate-700 group-hover:border-cyan-300 group-hover:bg-cyan-100"
                : "border-transparent bg-transparent text-slate-400"
            }`}
          >
            {hasChildren ? (isExpanded ? "-" : "+") : "."}
          </span>
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={node.Name}
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
              onError={(event) => {
                event.target.style.display = "none";
              }}
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white">
              {toInitials(node.Name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-slate-800">{node.Name}</p>
              <span className="rounded-full  px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                Level {node.Level}
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">{node.Email || "No email"}</p>
            <p className="mt-1 text-[11px] text-slate-500">Record ID: {node.UserId}</p>
          </div>
        </div>
      </button>
      {hasChildren ? (
        <div
          className={`grid overflow-hidden transition-all duration-300 ease-out ${
            isExpanded ? "mt-2 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <ul className="min-h-0 border-l border-slate-300 pl-3">
            {node.children.map((child) => (
              <HierarchyNode
                key={child.UserId}
                node={child}
                depth={depth + 1}
                expandedNodeIds={expandedNodeIds}
                selectedHierarchyNodeId={selectedHierarchyNodeId}
                onNodeClick={onNodeClick}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
};

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userTypes, setUserTypes] = useState([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    companyId: "",
    roleId: "",
    userTypeId: "",
    isActive: "",
    sortBy: "UserId",
    sortOrder: "DESC",
  });
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const [hierarchyRows, setHierarchyRows] = useState([]);
  const [hierarchyMode, setHierarchyMode] = useState("org");
  const [hierarchyLoading, setHierarchyLoading] = useState(false);
  const [, setExpandedNodeIds] = useState(new Set());
  const [selectedHierarchyNodeId, setSelectedHierarchyNodeId] = useState(null);
  const [selectedRecordSummary, setSelectedRecordSummary] = useState(null);
  const [selectedRecordSummaryLoading, setSelectedRecordSummaryLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mode, setMode] = useState("create");
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [userImage, setUserImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [createOtpSending, setCreateOtpSending] = useState(false);
  const [createOtpSentTo, setCreateOtpSentTo] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [loggedInUser, setLoggedInUser] = useState(null);

  // ── Module Access state ──────────────────────────────────────────────────
  const [moduleModalOpen, setModuleModalOpen]   = useState(false);
  const [moduleTargetUser, setModuleTargetUser] = useState(null);   // full user object
  const [moduleFlags, setModuleFlags]           = useState({ crm: false, erp: false });
  const [moduleSaving, setModuleSaving]         = useState(false);
  // cache of { [userId]: { crm, erp } } so badges render immediately
  const [moduleCache, setModuleCache]           = useState({});

  // ── Client Subscription & PDF state (non-SuperAdmin users only) ──────────
  const [subModalOpen, setSubModalOpen]         = useState(false);
  const [subTargetUser, setSubTargetUser]       = useState(null);
  const [subLoading, setSubLoading]             = useState(false);
  const [subSaving, setSubSaving]               = useState(false);
  const [subDownloading, setSubDownloading]     = useState(false);
  const [subSending, setSubSending]             = useState(false);
  const [subHasExisting, setSubHasExisting]     = useState(false);
  const [subForm, setSubForm]                   = useState({
    subscriptionNumber: "",
    planCode: "Professional",
    planName: "Professional CRM + ERP",
    billingCycle: "Monthly",
    price: "2499",
    currency: "INR",
    modules: { crm: true, erp: true },
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    status: "Active",
    notes: "",
    recipientEmail: "",
    customMessage: "",
    lastSentToEmail: "",
    lastSentAt: "",
  });

  // Get logged-in user info from cookies
  useEffect(() => {
    try {
      const userCookie = Cookies.get("user");
      if (userCookie) {
        const parsed = JSON.parse(userCookie);
        setLoggedInUser(parsed);
      }
    } catch (e) {
      console.error("Error parsing user cookie:", e);
    }
  }, []);

  // Determine if the logged-in user is super admin (roleId=1) or admin (roleId=2)
  const isSuperAdmin = loggedInUser && Number(loggedInUser.roleId) === 1;
  const isAdminOrSuperAdmin = loggedInUser && (Number(loggedInUser.roleId) === 1 || Number(loggedInUser.roleId) === 2);

  const loadDepartments = React.useCallback(async ({ search: q = "" } = {}) => {
    const res = await axiosInstance.get(`${API.API_BASE_URL}/erp/departments`, { params: { search: q, limit: 50 } });
    const rows = res.data?.data || res.data || [];
    return (Array.isArray(rows) ? rows : []).map((d) => ({
      value: String(d.Id),
      label: d.Name || `Department #${d.Id}`,
    }));
  }, []);

  const loadDesignations = React.useCallback(async ({ search: q = "" } = {}) => {
    const res = await axiosInstance.get(`${API.API_BASE_URL}/erp/designations`, { params: { search: q, limit: 50 } });
    const rows = res.data?.data || res.data || [];
    return (Array.isArray(rows) ? rows : []).map((d) => ({
      value: String(d.Id),
      label: d.Name || `Designation #${d.Id}`,
    }));
  }, []);
  // Get the logged-in user's company ID
  const loggedInCompanyId = loggedInUser?.companyId ? String(loggedInUser.companyId) : "";

  // ── Module Access handlers ────────────────────────────────────────────────
  const openModuleModal = async (user) => {
    setModuleTargetUser(user);
    // Show cached value immediately, then refresh from backend
    const cached = readCache(user.id) ?? getRoleDefaults(user.roleId);
    setModuleFlags(cached);
    setModuleModalOpen(true);
    // Background fetch to get latest from backend
    const latest = await fetchUserModuleAccess(user.id, user.roleId);
    setModuleFlags(latest);
    setModuleCache((prev) => ({ ...prev, [user.id]: latest }));
  };

  const closeModuleModal = () => {
    setModuleModalOpen(false);
    setModuleTargetUser(null);
    setModuleSaving(false);
  };

  const handleSaveModuleAccess = async () => {
    if (!moduleTargetUser) return;
    setModuleSaving(true);
    try {
      await saveUserModuleAccess(moduleTargetUser.id, moduleFlags);
      setModuleCache((prev) => ({ ...prev, [moduleTargetUser.id]: { ...moduleFlags } }));
      toast.success(`Module access updated for ${moduleTargetUser.name}`);
      closeModuleModal();
    } catch {
      // saveUserModuleAccess already wrote to cache optimistically; API might 404 if
      // backend endpoint not deployed yet — still show success for the frontend state
      setModuleCache((prev) => ({ ...prev, [moduleTargetUser.id]: { ...moduleFlags } }));
      toast.success(`Module access saved locally for ${moduleTargetUser.name}`);
      closeModuleModal();
    } finally {
      setModuleSaving(false);
    }
  };

  const handleResetModuleAccess = async () => {
    if (!moduleTargetUser) return;
    setModuleSaving(true);
    try {
      const defaults = await resetUserModuleAccess(moduleTargetUser.id, moduleTargetUser.roleId);
      setModuleFlags(defaults);
      setModuleCache((prev) => ({ ...prev, [moduleTargetUser.id]: defaults }));
      toast.success(`Reset to role defaults for ${moduleTargetUser.name}`);
      closeModuleModal();
    } catch {
      toast.error("Failed to reset module access");
    } finally {
      setModuleSaving(false);
    }
  };

  /** Returns the display flags for a user row — from cache first, then role defaults */
  const getModuleBadges = (user) =>
    moduleCache[user.id] ?? readCache(user.id) ?? getRoleDefaults(user.roleId);

  const isSuperAdminRow = (user) => {
    if (!user) return false;
    if (Number(user.roleId) === 1) return true;
    const rName = String(getRoleName(user.roleId) || "").toLowerCase().replace(/[\s_-]+/g, "");
    return rName === "superadmin";
  };

  const SUBSCRIPTION_PRESETS = {
    Basic: { planName: "Basic Starter Plan", price: "999", modules: { crm: true, erp: false } },
    Professional: { planName: "Professional CRM + ERP", price: "2499", modules: { crm: true, erp: true } },
    Enterprise: { planName: "Enterprise Full Suite", price: "4999", modules: { crm: true, erp: true } },
    Custom: { planName: "Custom Client Plan", price: "0", modules: { crm: true, erp: true } },
  };

  const openSubscriptionModal = async (user) => {
    if (isSuperAdminRow(user)) {
      toast.error("Subscriptions are not applied to Super Admin users.");
      return;
    }
    setSubTargetUser(user);
    setSubModalOpen(true);
    setSubLoading(true);
    setSubHasExisting(false);
    const today = new Date().toISOString().split("T")[0];
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const defaultEnd = nextMonth.toISOString().split("T")[0];
    const currentFlags = getModuleBadges(user);

    setSubForm({
      subscriptionNumber: "",
      planCode: "Professional",
      planName: "Professional CRM + ERP",
      billingCycle: "Monthly",
      price: "2499",
      currency: "INR",
      modules: { crm: Boolean(currentFlags.crm), erp: Boolean(currentFlags.erp) },
      startDate: today,
      endDate: defaultEnd,
      status: "Active",
      notes: "",
      recipientEmail: user.email || "",
      customMessage: "",
      lastSentToEmail: "",
      lastSentAt: "",
    });

    try {
      const res = await axiosInstance.get(API.SUBSCRIPTIONS.GET(user.id));
      const existing = res.data?.data;
      if (existing) {
        setSubHasExisting(true);
        setSubForm({
          subscriptionNumber: existing.SubscriptionNumber || "",
          planCode: existing.PlanCode || "Professional",
          planName: existing.PlanName || "Professional CRM + ERP",
          billingCycle: existing.BillingCycle || "Monthly",
          price: String(existing.Price ?? "0"),
          currency: existing.Currency || "INR",
          modules: {
            crm: Boolean(existing.Modules?.crm),
            erp: Boolean(existing.Modules?.erp),
          },
          startDate: existing.StartDate ? String(existing.StartDate).split("T")[0] : today,
          endDate: existing.EndDate ? String(existing.EndDate).split("T")[0] : defaultEnd,
          status: existing.Status || "Active",
          notes: existing.Notes || "",
          recipientEmail: user.email || "",
          customMessage: "",
          lastSentToEmail: existing.LastSentToEmail || "",
          lastSentAt: existing.LastSentAt || "",
        });
      }
    } catch (error) {
      if (error.response?.status === 400) {
        toast.error(error.response?.data?.message || "Super Admin cannot have a subscription");
        setSubModalOpen(false);
      }
    } finally {
      setSubLoading(false);
    }
  };

  const handlePlanPresetChange = (planCode) => {
    const preset = SUBSCRIPTION_PRESETS[planCode] || SUBSCRIPTION_PRESETS.Custom;
    setSubForm((prev) => ({
      ...prev,
      planCode,
      planName: preset.planName,
      price: preset.price,
      modules: { ...preset.modules },
    }));
  };

  const handleApplySubscription = async (e) => {
    e.preventDefault();
    if (!subTargetUser) return;
    setSubSaving(true);
    try {
      const res = await axiosInstance.post(API.SUBSCRIPTIONS.ASSIGN, {
        userId: subTargetUser.id,
        planCode: subForm.planCode,
        planName: subForm.planName,
        billingCycle: subForm.billingCycle,
        price: Number(subForm.price || 0),
        currency: subForm.currency,
        modules: subForm.modules,
        startDate: subForm.startDate,
        endDate: subForm.endDate,
        status: subForm.status,
        notes: subForm.notes,
      });
      const saved = res.data?.data;
      setSubHasExisting(true);
      if (saved?.SubscriptionNumber) {
        setSubForm((prev) => ({ ...prev, subscriptionNumber: saved.SubscriptionNumber }));
      }
      const syncedFlags =
        subForm.status === "Active" ? subForm.modules : { crm: false, erp: false };
      setModuleCache((prev) => ({ ...prev, [subTargetUser.id]: { ...syncedFlags } }));
      try {
        localStorage.setItem(`uma:${subTargetUser.id}`, JSON.stringify(syncedFlags));
      } catch {
        // ignore storage error
      }
      toast.success(res.data?.message || "Subscription applied successfully");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to apply subscription");
    } finally {
      setSubSaving(false);
    }
  };

  const handleDownloadSubscriptionPdf = async () => {
    if (!subTargetUser) return;
    setSubDownloading(true);
    try {
      const res = await axiosInstance.get(API.SUBSCRIPTIONS.PDF(subTargetUser.id), {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `${subForm.subscriptionNumber || `subscription-${subTargetUser.id}`}.pdf`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success("Subscription PDF downloaded");
    } catch (error) {
      toast.error(error.response?.data?.message || "Apply subscription first before downloading PDF");
    } finally {
      setSubDownloading(false);
    }
  };

  const handleSendSubscriptionPdf = async () => {
    if (!subTargetUser) return;
    const recipient = String(subForm.recipientEmail || "").trim();
    if (!recipient) {
      toast.error("Please enter the client user email address");
      return;
    }
    setSubSending(true);
    try {
      const res = await axiosInstance.post(API.SUBSCRIPTIONS.SEND_PDF(subTargetUser.id), {
        recipientEmail: recipient,
        customMessage: subForm.customMessage,
      });
      const updated = res.data?.data;
      setSubForm((prev) => ({
        ...prev,
        lastSentToEmail: updated?.LastSentToEmail || recipient,
        lastSentAt: updated?.LastSentAt || new Date().toISOString(),
      }));
      toast.success(res.data?.message || `Subscription PDF sent to ${recipient}`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send subscription PDF");
    } finally {
      setSubSending(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const params = { search, page, limit, ...filters };
      // If user has a company and is not super admin, auto-filter by their company
      if (loggedInCompanyId && !isSuperAdmin) {
        params.companyId = loggedInCompanyId;
        params.scope = "company";
      }
      const response = await axiosInstance.get(API.GETALLUSERS, { params });
      setUsers(response.data.users || []);
      setTotalPages(response.data.totalPages || 1);
    } catch (error) {
      console.error("Error fetching users:", error);
      setUsers([]);
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await axiosInstance.get(API.COMPANIES.GET_ACTIVE);
      setCompanies(response.data?.data || []);
    } catch (error) {
      console.error("Error fetching companies:", error);
      setCompanies([]);
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await axiosInstance.get(API.ROLES);
      setRoles(response.data || []);
    } catch (error) {
      console.error("Error fetching roles:", error);
      setRoles([]);
    }
  };

  const fetchUserTypes = async () => {
    try {
      const response = await axiosInstance.get(API.USER_TYPES);
      setUserTypes(response.data || []);
    } catch (error) {
      console.error("Error fetching user types:", error);
      setUserTypes([]);
    }
  };

  const fetchHierarchy = async () => {
    setHierarchyLoading(true);
    try {
      const hierarchyUrl = hierarchyMode === "team" ? API.USERS_MY_TEAM : API.USERS_HIERARCHY;
      const response = await axiosInstance.get(hierarchyUrl);
      setHierarchyRows(response.data.hierarchy || []);
    } catch (error) {
      console.error("Error fetching hierarchy:", error);
      setHierarchyRows([]);
    } finally {
      setHierarchyLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search, page, filters]);

  useEffect(() => {
    fetchCompanies();
    fetchRoles();
    fetchUserTypes();
  }, []);

  useEffect(() => {
    fetchHierarchy();
  }, [hierarchyMode]);

  const hierarchyTree = useMemo(() => buildTree(hierarchyRows), [hierarchyRows]);

  useEffect(() => {
    if (!hierarchyTree.length) {
      setExpandedNodeIds(new Set());
      setSelectedHierarchyNodeId(null);
      return;
    }

    const firstRoot = hierarchyTree[0];
    setExpandedNodeIds(new Set([firstRoot.UserId]));
    setSelectedHierarchyNodeId(firstRoot.UserId);
  }, [hierarchyTree, hierarchyMode]);

  const handleHierarchyNodeClick = (node) => {
    setSelectedHierarchyNodeId(node.UserId);
    if (!node.children?.length) {
      return;
    }

    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(node.UserId)) {
        next.delete(node.UserId);
      } else {
        next.add(node.UserId);
      }
      return next;
    });
  };

  const handleFormFieldChange = (field, value) => {
    const normalizedValue = String(value || "").trim().toLowerCase();
    const shouldResetOtp = field === "email" && createOtpSentTo && normalizedValue !== createOtpSentTo;

    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (shouldResetOtp) {
        next.otp = "";
      }
      return next;
    });

    if (shouldResetOtp) {
      setCreateOtpSentTo("");
    }
  };

  const handleUserImageChange = async (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setUserImage(null);
      return;
    }

    try {
      const compressedFile = await compressImageFile(file);
      setUserImage(compressedFile);
      if (compressedFile.size < file.size) {
        toast.success(`Image optimized from ${formatFileSize(file.size)} to ${formatFileSize(compressedFile.size)}`);
      }
    } catch (error) {
      setUserImage(null);
      event.target.value = "";
      toast.error(error.message || "Unable to optimize image");
    }
  };

  const sendCreateUserOtp = async () => {
    const email = String(form.email || "").trim().toLowerCase();
    if (!email) {
      setStatusMessage("Please enter email before requesting OTP");
      toast.error("Please enter email before requesting OTP");
      return;
    }

    setCreateOtpSending(true);
    setStatusMessage("");

    try {
      const response = await axiosInstance.post(API.CREATEUSER_SEND_OTP, {
        email,
        name: form.name,
      });
      setCreateOtpSentTo(email);
      setForm((prev) => ({ ...prev, otp: "" }));
      setStatusMessage(response.data?.message || "OTP sent to email");
      toast.success(response.data?.message || "OTP sent to email");
    } catch (error) {
      setStatusMessage(error.response?.data?.message || "Unable to send OTP");
      toast.error(error.response?.data?.message || "Unable to send OTP");
    } finally {
      setCreateOtpSending(false);
    }
  };

  const openCreateModal = () => {
    setMode("create");
    setSelectedUserId(null);
    setForm(initialForm);
    setUserImage(null);
    setStatusMessage("");
    setCreateOtpSentTo("");
    setIsModalOpen(true);
  };

  const openEditModal = (user) => {
    setMode("edit");
    setSelectedUserId(user.id);
    setForm({
      name: user.name || "",
      email: user.email || "",
      password: "",
      mobileNumber: user.mobileNumber || "",
      companyId: user.companyId ? String(user.companyId) : "",
      roleId: user.roleId ? String(user.roleId) : "",
      userTypeId: user.userTypeId ? String(user.userTypeId) : "",
      reportingManagerId: user.reportingManagerId ? String(user.reportingManagerId) : "",
      departmentId: user.departmentId ? String(user.departmentId) : "",
      designationId: user.designationId ? String(user.designationId) : "",
      hierarchyLevel: user.hierarchyLevel != null ? String(user.hierarchyLevel) : "0",
      address: user.address || "",
      city: user.city || "",
      state: user.state || "",
      country: user.country || "",
      postalCode: user.postalCode || "",
    });
    setUserImage(null);
    setStatusMessage("");
    setCreateOtpSentTo("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(initialForm);
    setUserImage(null);
    setStatusMessage("");
    setCreateOtpSentTo("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatusMessage("");

    if (mode === "create" && !String(form.otp || "").trim()) {
      setStatusMessage("Email verification OTP is required for new users");
      toast.error("Email verification OTP is required for new users");
      setSaving(false);
      return;
    }

    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (mode === "edit" && key === "password" && !value) return;
        if (mode === "edit" && key === "otp") return;
        data.append(key, value);
      });

      if (mode === "edit") {
        data.append("userId", selectedUserId);
      }

      if (userImage) {
        data.append(mode === "create" ? "userImage" : "image", userImage);
      }

      if (mode === "create") {
        await axiosInstance.post(API.CREATEUSER, data, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setStatusMessage("User created successfully");
        toast.success("User created successfully");
      } else {
        await axiosInstance.put(API.UPDATE_USER, data, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setStatusMessage("User updated successfully");
        toast.success("User updated successfully");
      }

      await fetchUsers();
      await fetchHierarchy();
      emitCrmChange({ entity: "users", action: mode, id: selectedUserId });
      closeModal();
    } catch (error) {
      setStatusMessage(error.response?.data?.message || "Unable to save record");
      toast.error(error.response?.data?.message || "Unable to save user");
    } finally {
      setSaving(false);
    }
  };

  const getCompanyName = (companyId) => {
    if (!companyId) return "-";
    const company = companies.find((c) => String(c.Id) === String(companyId));
    return company?.CompanyName || companyId;
  };

  const getRoleName = (roleId) => {
    if (!roleId) return "-";
    const role = roles.find((item) => String(item.Id) === String(roleId));
    return role?.RoleName || roleId;
  };

  const getUserTypeName = (userTypeId) => {
    if (!userTypeId) return "-";
    const userType = userTypes.find((item) => String(item.UserTypeId) === String(userTypeId));
    return userType?.UserType || userTypeId;
  };

  // Filter manager options by the selected company in the form
  const managerOptions = useMemo(
    () =>
      users
        .filter((user) => {
          // If a company is selected in the form, only show managers from that company
          if (form.companyId) {
            return String(user.companyId) === String(form.companyId);
          }
          // If logged-in user has a company and is not super admin, filter by that company
          if (loggedInCompanyId && !isSuperAdmin) {
            return String(user.companyId) === loggedInCompanyId;
          }
          return true;
        })
        .map((user) => ({
          value: String(user.id),
          label: `${user.name} (${user.email})`,
        })),
    [users, form.companyId, loggedInCompanyId, isSuperAdmin]
  );

  const selectedHierarchyNode = useMemo(
    () => findNodeById(hierarchyTree, selectedHierarchyNodeId),
    [hierarchyTree, selectedHierarchyNodeId]
  );

  const selectedHierarchyUser = useMemo(() => {
    if (!selectedHierarchyNode) return null;
    return users.find((user) => Number(user.id) === Number(selectedHierarchyNode.UserId)) || null;
  }, [users, selectedHierarchyNode]);

  const selectedDirectReports = selectedHierarchyNode?.children?.length || 0;
  const selectedTotalReports = selectedHierarchyNode ? countDescendants(selectedHierarchyNode) : 0;

  useEffect(() => {
    if (!selectedHierarchyNodeId) {
      setSelectedRecordSummary(null);
      return;
    }

    let ignore = false;
    const fetchSelectedRecordSummary = async () => {
      setSelectedRecordSummaryLoading(true);
      try {
        const response = await axiosInstance.get(API.USERS_RECORD_SUMMARY(selectedHierarchyNodeId));
        if (!ignore) {
          setSelectedRecordSummary(response.data?.summary || null);
        }
      } catch (error) {
        if (!ignore) {
          setSelectedRecordSummary(null);
        }
        console.error("Error fetching selected user summary:", error);
      } finally {
        if (!ignore) {
          setSelectedRecordSummaryLoading(false);
        }
      }
    };

    fetchSelectedRecordSummary();
    const unsubscribe = subscribeCrmChanges(fetchSelectedRecordSummary);

    return () => {
      ignore = true;
      unsubscribe();
    };
  }, [selectedHierarchyNodeId]);

  const updateFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPage(1);
  };

  return (
    <div className="w-full space-y-4 p-3 sm:p-4">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Users List</h2>
            <p className="text-sm text-slate-500">Create and update records from a single clean list page.</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/Admin/users/register"
              className="btn-brand-outline"
            >
              <span>Register Page</span>
            </Link>
            <button
              onClick={openCreateModal}
              className="btn-brand-primary rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition"
            >
              Quick Create
            </button>
          </div>
        </div>

        <input
          type="text"
          placeholder="Search by name, email, or mobile..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          className="mb-4 w-full max-w-md rounded-xl border border-gray-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-6">
          <select
            value={filters.companyId}
            onChange={(event) => updateFilter("companyId", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">All Companies</option>
            {companies.map((company) => (
              <option key={company.Id} value={company.Id}>
                {company.CompanyName}
              </option>
            ))}
          </select>

          <select
            value={filters.roleId}
            onChange={(event) => updateFilter("roleId", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">All Roles</option>
            {roles.map((role) => (
              <option key={role.Id} value={role.Id}>
                {role.RoleName}
              </option>
            ))}
          </select>

          <select
            value={filters.userTypeId}
            onChange={(event) => updateFilter("userTypeId", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">All Access Types</option>
            {userTypes.map((userType) => (
              <option key={userType.UserTypeId} value={userType.UserTypeId}>
                {userType.UserType}
              </option>
            ))}
          </select>

          <select
            value={filters.isActive}
            onChange={(event) => updateFilter("isActive", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">All Status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>

          <select
            value={filters.sortBy}
            onChange={(event) => updateFilter("sortBy", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="UserId">Newest</option>
            <option value="Name">Name</option>
            <option value="Email">Email</option>
            <option value="CreatedAt">Created Date</option>
            <option value="HierarchyLevel">Hierarchy Level</option>
          </select>

          <select
            value={filters.sortOrder}
            onChange={(event) => updateFilter("sortOrder", event.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="DESC">Descending</option>
            <option value="ASC">Ascending</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="min-w-full bg-white text-sm">
            <thead className="bg-gray-100 text-gray-700">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Mobile</th>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Role</th>
                <th className="px-4 py-3 text-left">Access Type</th>
                <th className="px-4 py-3 text-left">Manager</th>
                <th className="px-4 py-3 text-left">Modules</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length ? (
                users.map((user) => (
                  <tr key={user.id} className="border-t border-gray-200">
                    <td className="px-4 py-3">{user.name}</td>
                    <td className="px-4 py-3">{user.email}</td>
                    <td className="px-4 py-3">{user.mobileNumber || "-"}</td>
                    <td className="px-4 py-3">{getCompanyName(user.companyId)}</td>
                    <td className="px-4 py-3">{getRoleName(user.roleId)}</td>
                    <td className="px-4 py-3">{getUserTypeName(user.userTypeId)}</td>
                    <td className="px-4 py-3">{user.reportingManagerName || "-"}</td>

                    {/* ── Module badges ── */}
                    <td className="px-4 py-3">
                      {(() => {
                        const flags = getModuleBadges(user);
                        return (
                          <div className="flex flex-wrap gap-1">
                            {flags.crm && (
                              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                                CRM
                              </span>
                            )}
                            {flags.erp && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                ERP
                              </span>
                            )}
                            {!flags.crm && !flags.erp && (
                              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-400">
                                None
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          user.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        }`}
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Link
                          to={`/Admin/HR/Users/${user.id}/dashboard`}
                          className="rounded-lg border border-emerald-300 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                        >
                          Dashboard
                        </Link>
                        <button
                          onClick={() => openEditModal(user)}
                          className="rounded-lg border border-blue-300 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>
                        {isAdminOrSuperAdmin && !isSuperAdminRow(user) ? (
                          <>
                            <Link
                              to={`/Admin/HR/Roles?tab=users&userId=${user.id}`}
                              className="rounded-lg border border-indigo-300 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              Permissions
                            </Link>
                            <button
                              onClick={() => openModuleModal(user)}
                              className="rounded-lg border border-violet-300 px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                            >
                              Modules
                            </button>
                            <button
                              onClick={() => openSubscriptionModal(user)}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                              title="Apply subscription & create/send PDF (non-SuperAdmin users)"
                            >
                              Subscription & PDF
                            </button>
                          </>
                        ) : isSuperAdminRow(user) ? (
                          <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                            Super Admin (Exempt)
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-gray-500">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={page <= 1}
            className="rounded border px-3 py-1 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-700">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={page >= totalPages}
            className="rounded border px-3 py-1 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-[#d8cfbf] dark:border-slate-700 bg-[#ece8db] dark:bg-slate-900 p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Organization Hierarchy</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">Corporate org chart with live user data.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setHierarchyMode("org")}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                hierarchyMode === "org"
                  ? "bg-teal-700 text-white"
                  : "border border-[#7aa9a4] dark:border-slate-600 bg-[#f5efe4] dark:bg-slate-800 text-[#285f63] dark:text-slate-200 hover:bg-[#eef4f3] dark:hover:bg-slate-700"
              }`}
            >
              Full Org
            </button>
            <button
              onClick={() => setHierarchyMode("team")}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                hierarchyMode === "team"
                  ? "bg-teal-700 text-white"
                  : "border border-[#7aa9a4] dark:border-slate-600 bg-[#f5efe4] dark:bg-slate-800 text-[#285f63] dark:text-slate-200 hover:bg-[#eef4f3] dark:hover:bg-slate-700"
              }`}
            >
              My Team
            </button>
            <button
              onClick={fetchHierarchy}
              className="rounded-lg border border-[#7aa9a4] dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-[#285f63] dark:text-slate-200 transition hover:bg-[#f4f9f8] dark:hover:bg-slate-700"
            >
              Refresh
            </button>
          </div>
        </div>

        {hierarchyLoading ? (
          <div className="rounded-xl border border-[#d1c6b4] dark:border-slate-700 bg-[#f3eee3] dark:bg-slate-800 px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
            Loading hierarchy...
          </div>
        ) : hierarchyRows.length ? (
          <div className="space-y-4">
            <ClassicCorporateOrgChart
              rows={hierarchyRows}
              getRoleName={getRoleName}
              selectedUserId={selectedHierarchyNodeId}
              onNodeClick={handleHierarchyNodeClick}
            />
            {selectedHierarchyNode && (
              <div className="rounded-2xl border border-[#d1c6b4] dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                      Selected User · Own-Record Summary
                    </p>
                    <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                      {selectedHierarchyNode.Name}{" "}
                      <span className="text-sm font-medium text-slate-500">
                        ({getRoleName(selectedHierarchyUser?.roleId || selectedHierarchyNode.RoleId)})
                      </span>
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Direct reports: {selectedDirectReports} · Total team: {selectedTotalReports}
                    </p>
                  </div>
                  <Link
                    to={`/Admin/HR/Users/${selectedHierarchyNodeId}/dashboard`}
                    className="inline-flex items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition"
                  >
                    Open Full Own-Record Dashboard
                  </Link>
                </div>

                {selectedRecordSummaryLoading ? (
                  <p className="mt-4 text-sm text-slate-500">Loading own-record summary...</p>
                ) : selectedRecordSummary ? (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {[
                      { label: "Leads", val: selectedRecordSummary.leads },
                      { label: "Opportunities", val: selectedRecordSummary.opportunities },
                      { label: "Activities", val: selectedRecordSummary.activities },
                      { label: "Cases", val: selectedRecordSummary.cases },
                      { label: "Accounts", val: selectedRecordSummary.accounts },
                      { label: "Contacts", val: selectedRecordSummary.contacts },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase text-slate-500">{stat.label}</p>
                        <p className="text-xl font-bold text-slate-900 mt-1">{stat.val ?? 0}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#d1c6b4] dark:border-slate-700 bg-[#f3eee3] dark:bg-slate-800 px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
            No hierarchy data available.
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          MODULE ACCESS MODAL — Super Admin only
          ══════════════════════════════════════════════════════════════════ */}
      {moduleModalOpen && moduleTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-800">Module Access</h2>
                <p className="mt-0.5 text-xs text-slate-500 truncate max-w-[220px]">
                  {moduleTargetUser.name} · {getRoleName(moduleTargetUser.roleId)}
                </p>
              </div>
              <button
                onClick={closeModuleModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4">

              {/* CRM toggle */}
              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer hover:border-blue-300 transition">
                <div>
                  <p className="text-sm font-semibold text-slate-800">CRM</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Accounts, Leads, Opportunities, Cases, Activities, Quotes…
                  </p>
                </div>
                <div className="relative ml-4 flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={moduleFlags.crm}
                    onChange={(e) => setModuleFlags((f) => ({ ...f, crm: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-blue-500 transition-colors" />
                  <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                </div>
              </label>

              {/* ERP toggle */}
              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer hover:border-emerald-300 transition">
                <div>
                  <p className="text-sm font-semibold text-slate-800">ERP / Inventory</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Products, Stock, Purchase Orders, Sales Orders, Finance…
                  </p>
                </div>
                <div className="relative ml-4 flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={moduleFlags.erp}
                    onChange={(e) => setModuleFlags((f) => ({ ...f, erp: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-emerald-500 transition-colors" />
                  <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                </div>
              </label>

              {/* Summary pill */}
              <div className="rounded-lg bg-slate-100 px-4 py-2.5 text-xs text-slate-600">
                <span className="font-medium">Access will be: </span>
                {moduleFlags.crm && moduleFlags.erp && <span className="font-semibold text-violet-700">CRM + ERP (Both)</span>}
                {moduleFlags.crm && !moduleFlags.erp && <span className="font-semibold text-blue-700">CRM only</span>}
                {!moduleFlags.crm && moduleFlags.erp && <span className="font-semibold text-emerald-700">ERP only</span>}
                {!moduleFlags.crm && !moduleFlags.erp && <span className="font-semibold text-red-600">No module access</span>}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={handleResetModuleAccess}
                disabled={moduleSaving}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 underline underline-offset-2 disabled:opacity-50"
              >
                Reset to role defaults
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={closeModuleModal}
                  className="rounded-lg bg-slate-600 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveModuleAccess}
                  disabled={moduleSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-violet-700 disabled:opacity-60 transition"
                >
                  {moduleSaving && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  Save
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          CLIENT SUBSCRIPTION & PDF MODAL — Non-SuperAdmin users only
          ══════════════════════════════════════════════════════════════════ */}
      {subModalOpen && subTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--card-background)] text-[var(--text-primary)] border border-[var(--border-color)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Client User Subscription & PDF
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {subTargetUser.name} ({subTargetUser.email}) · Role: {getRoleName(subTargetUser.roleId)}
                  {subForm.subscriptionNumber ? ` · ${subForm.subscriptionNumber}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)]"
              >
                ✕
              </button>
            </div>

            {subLoading ? (
              <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
                Loading subscription details...
              </div>
            ) : (
              <form onSubmit={handleApplySubscription} className="overflow-y-auto px-6 py-5 space-y-4">
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
                  Applies to client &amp; non-SuperAdmin users only. Applying a subscription automatically syncs this user&apos;s CRM/ERP module access and enables PDF export &amp; email delivery.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      Plan Preset
                    </label>
                    <select
                      value={subForm.planCode}
                      onChange={(e) => handlePlanPresetChange(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    >
                      <option value="Basic">Basic (CRM Only)</option>
                      <option value="Professional">Professional (CRM + ERP)</option>
                      <option value="Enterprise">Enterprise (Full Suite)</option>
                      <option value="Custom">Custom</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      Plan Name
                    </label>
                    <input
                      type="text"
                      value={subForm.planName}
                      onChange={(e) => setSubForm((p) => ({ ...p, planName: e.target.value }))}
                      required
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      Billing Cycle
                    </label>
                    <select
                      value={subForm.billingCycle}
                      onChange={(e) => setSubForm((p) => ({ ...p, billingCycle: e.target.value }))}
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Yearly">Yearly</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                        Currency
                      </label>
                      <select
                        value={subForm.currency}
                        onChange={(e) => setSubForm((p) => ({ ...p, currency: e.target.value }))}
                        className="w-full rounded-lg border border-[var(--border-color)] px-2 py-2 text-sm"
                      >
                        <option value="INR">INR</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                        Price
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={subForm.price}
                        onChange={(e) => setSubForm((p) => ({ ...p, price: e.target.value }))}
                        className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={subForm.startDate}
                      onChange={(e) => setSubForm((p) => ({ ...p, startDate: e.target.value }))}
                      required
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={subForm.endDate}
                      onChange={(e) => setSubForm((p) => ({ ...p, endDate: e.target.value }))}
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                      Subscription Status
                    </label>
                    <select
                      value={subForm.status}
                      onChange={(e) => setSubForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                    >
                      <option value="Active">Active</option>
                      <option value="Pending">Pending</option>
                      <option value="Expired">Expired</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div className="flex items-end gap-4 pb-1">
                    <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subForm.modules.crm}
                        onChange={(e) =>
                          setSubForm((p) => ({
                            ...p,
                            modules: { ...p.modules, crm: e.target.checked },
                          }))
                        }
                      />
                      <span>Include CRM</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subForm.modules.erp}
                        onChange={(e) =>
                          setSubForm((p) => ({
                            ...p,
                            modules: { ...p.modules, erp: e.target.checked },
                          }))
                        }
                      />
                      <span>Include ERP</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                    Notes / Terms
                  </label>
                  <textarea
                    rows={2}
                    value={subForm.notes}
                    onChange={(e) => setSubForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Optional billing or client terms..."
                    className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                  />
                </div>

                {/* Send PDF Section */}
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                      PDF Creation & Client Delivery
                    </p>
                    {subForm.lastSentAt && (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        Last sent to {subForm.lastSentToEmail} ({new Date(subForm.lastSentAt).toLocaleDateString()})
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                        Client Recipient Email
                      </label>
                      <input
                        type="email"
                        value={subForm.recipientEmail}
                        onChange={(e) =>
                          setSubForm((p) => ({ ...p, recipientEmail: e.target.value }))
                        }
                        placeholder="client@company.com"
                        className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                        Email Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={subForm.customMessage}
                        onChange={(e) =>
                          setSubForm((p) => ({ ...p, customMessage: e.target.value }))
                        }
                        placeholder="Please find your active plan PDF..."
                        className="w-full rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadSubscriptionPdf}
                        disabled={!subHasExisting || subDownloading}
                        className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        {subDownloading ? "Generating PDF..." : "Download Subscription PDF"}
                      </button>
                      <button
                        type="button"
                        onClick={handleSendSubscriptionPdf}
                        disabled={!subHasExisting || subSending}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        {subSending ? "Sending PDF..." : "Send PDF to Client"}
                      </button>
                    </div>
                    {!subHasExisting && (
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        Click &quot;Apply Subscription&quot; first to enable PDF actions.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setSubModalOpen(false)}
                    className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)]"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={subSaving}
                    className="btn-brand-primary rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {subSaving ? "Applying..." : "Apply Subscription"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl erp-form-scope" style={{ maxHeight: "92vh" }}>

            {/* ── Header ── */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-800">
                {mode === "create" ? "Create New User" : "Update User"}
              </h2>
              <button
                onClick={closeModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {/* ── Scrollable body ── */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {statusMessage && (
                <p className={`mb-4 rounded-lg px-4 py-2.5 text-sm ${statusMessage.toLowerCase().includes("success") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
                  {statusMessage}
                </p>
              )}

              <form id="user-modal-form" onSubmit={handleSave}>
                {/* shared field style */}
                {(() => {
                  const f = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-200";
                  const lbl = "mb-1 block text-sm text-slate-700";
                  const req = <span className="text-red-500 ml-0.5">*</span>;

                  return (
                    <div className="erp-form-grid">

                      {/* Name */}
                      <div>
                        <label className={lbl}>Name {req}</label>
                        <input type="text" value={form.name} onChange={(e) => handleFormFieldChange("name", e.target.value)}
                          placeholder="Full name" required className={f} />
                      </div>

                      {/* Email */}
                      <div>
                        <label className={lbl}>Email {req}</label>
                        <input type="email" value={form.email} onChange={(e) => handleFormFieldChange("email", e.target.value)}
                          placeholder="user@example.com" required className={f} />
                      </div>

                      {/* OTP — create only, spans 2 cols */}
                      {mode === "create" && (
                        <div className="sm:col-span-2">
                          <label className={lbl}>Email Verification OTP {req}</label>
                          <div className="flex gap-2">
                            <input type="text" value={form.otp} onChange={(e) => handleFormFieldChange("otp", e.target.value)}
                              placeholder="Enter 6 digit OTP" className={f} />
                            <button type="button" onClick={sendCreateUserOtp}
                              disabled={createOtpSending || !String(form.email || "").trim()}
                              className="whitespace-nowrap rounded-lg border border-blue-400 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition">
                              {createOtpSending ? "Sending…" : createOtpSentTo ? "Resend OTP" : "Send OTP"}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Password */}
                      <div>
                        <label className={lbl}>
                          Password {mode === "create" ? req : <span className="ml-1 text-xs text-slate-400">(leave blank to keep)</span>}
                        </label>
                        <input type="password" value={form.password} onChange={(e) => handleFormFieldChange("password", e.target.value)}
                          placeholder={mode === "edit" ? "Leave blank to keep current" : "Set a password"}
                          required={mode === "create"} className={f} />
                      </div>

                      {/* Mobile */}
                      <div>
                        <label className={lbl}>Mobile Number {req}</label>
                        <input type="text" value={form.mobileNumber} onChange={(e) => handleFormFieldChange("mobileNumber", e.target.value)}
                          placeholder="+91 98765 43210" required={mode === "create"} className={f} />
                      </div>

                      {/* Company */}
                      <div>
                        <label className={lbl}>Company {req}</label>
                        <select value={form.companyId} onChange={(e) => handleFormFieldChange("companyId", e.target.value)}
                          required className={f}>
                          <option value="">Select company</option>
                          {companies.map((c) => <option key={c.Id} value={c.Id}>{c.CompanyName}</option>)}
                        </select>
                      </div>

                      {/* Role */}
                      <div>
                        <label className={lbl}>Role {req}</label>
                        <select value={form.roleId} onChange={(e) => handleFormFieldChange("roleId", e.target.value)}
                          required className={f}>
                          <option value="">Select role</option>
                          {roles.map((r) => <option key={r.Id} value={r.Id}>{r.RoleName}</option>)}
                        </select>
                      </div>

                      {/* Access Type */}
                      <div>
                        <label className={lbl}>Access Type</label>
                        <select value={form.userTypeId} onChange={(e) => handleFormFieldChange("userTypeId", e.target.value)} className={f}>
                          <option value="">Select access type</option>
                          {userTypes.map((ut) => <option key={ut.UserTypeId} value={ut.UserTypeId}>{ut.UserType}</option>)}
                        </select>
                      </div>

                      {/* Reporting Manager */}
                      <div>
                        <label className={lbl}>Reporting Manager</label>
                        <select value={form.reportingManagerId} onChange={(e) => handleFormFieldChange("reportingManagerId", e.target.value)} className={f}>
                          <option value="">Select manager</option>
                          {managerOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                      </div>

                      {/* Department */}
                      <div>
                        <label className={lbl}>Department</label>
                        <SmartSelect
                          value={form.departmentId ? String(form.departmentId) : ""}
                          onChange={(val) => handleFormFieldChange("departmentId", val)}
                          loadOptions={loadDepartments}
                          label="Department"
                          placeholder="Search department..."
                          cacheKey="users:departments"
                        />
                      </div>

                      {/* Designation */}
                      <div>
                        <label className={lbl}>Designation</label>
                        <SmartSelect
                          value={form.designationId ? String(form.designationId) : ""}
                          onChange={(val) => handleFormFieldChange("designationId", val)}
                          loadOptions={loadDesignations}
                          label="Designation"
                          placeholder="Search designation..."
                          cacheKey="users:designations"
                        />
                      </div>

                      {/* Hierarchy Level */}
                      <div>
                        <label className={lbl}>Hierarchy Level</label>
                        <input type="number" min="0" value={form.hierarchyLevel} onChange={(e) => handleFormFieldChange("hierarchyLevel", e.target.value)}
                          placeholder="0" className={f} />
                      </div>

                      {/* Address — full width */}
                      <div className="erp-form-grid-full col-span-full">
                        <label className={lbl}>Address</label>
                        <input type="text" value={form.address} onChange={(e) => handleFormFieldChange("address", e.target.value)}
                          placeholder="Street address" className={f} />
                      </div>

                      {/* City */}
                      <div>
                        <label className={lbl}>City</label>
                        <input type="text" value={form.city} onChange={(e) => handleFormFieldChange("city", e.target.value)}
                          placeholder="City" className={f} />
                      </div>

                      {/* State */}
                      <div>
                        <label className={lbl}>State</label>
                        <input type="text" value={form.state} onChange={(e) => handleFormFieldChange("state", e.target.value)}
                          placeholder="State" className={f} />
                      </div>

                      {/* Country */}
                      <div>
                        <label className={lbl}>Country</label>
                        <input type="text" value={form.country} onChange={(e) => handleFormFieldChange("country", e.target.value)}
                          placeholder="Country" className={f} />
                      </div>

                      {/* Postal Code */}
                      <div>
                        <label className={lbl}>Postal Code</label>
                        <input type="text" value={form.postalCode} onChange={(e) => handleFormFieldChange("postalCode", e.target.value)}
                          placeholder="PIN / ZIP" className={f} />
                      </div>

                      {/* Profile Image — full width */}
                      <div className="erp-form-grid-full col-span-full">
                        <label className={lbl}>Profile Image</label>
                        <input type="file" accept="image/*" onChange={handleUserImageChange}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200 focus:outline-none" />
                      </div>

                    </div>
                  );
                })()}
              </form>
            </div>

            {/* ── Footer ── */}
            <div className="erp-form-footer border-t border-slate-200 bg-white px-6 py-4">
              <button type="button" onClick={closeModal}
                className="rounded-lg bg-slate-600 px-5 py-2 text-sm font-semibold uppercase tracking-wide text-white hover:bg-slate-700 transition">
                Cancel
              </button>
              <button type="submit" form="user-modal-form" disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold uppercase tracking-wide text-white hover:bg-blue-700 disabled:opacity-60 transition">
                {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                {saving ? "Saving…" : mode === "create" ? "Create" : "Update"}
              </button>
            </div>

          </div>
        </div>
      ) : null}
    </div>
  );
};

export default UsersPage;
