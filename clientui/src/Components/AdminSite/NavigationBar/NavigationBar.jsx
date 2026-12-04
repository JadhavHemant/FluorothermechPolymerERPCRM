import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from "@headlessui/react";
import {
  AcademicCapIcon,
  HomeIcon,
  Bars3Icon,
  XMarkIcon,
  ChevronDownIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  FolderIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTrainingTour } from "../../../context/TrainingTourContext";
import ScreenGuideBar from "../../Training/ScreenGuideBar";
import LogoutButton from "../LogoutButton/LogoutButton";
import { useEffect, useMemo, useState } from "react";
import { startSessionKeepalive, stopSessionKeepalive } from "../utils/sessionKeepalive";
import axiosInstance from "../utils/axiosInstance";
import * as API from "../../Endpoint/Endpoint";
import { resolveAssetUrl } from "../../../utils/assetUrl";
import { isSuperAdminUser } from "../../../utils/sessionUser";
import {
  canVisitAdminRoute,
  fetchMyEffectivePermissions,
  setLivePermissionsCache,
  usePermission,
} from "../../../utils/permissions";

export default function NavigationBar() {
  const [uData, setData] = useState(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [isHovering, setIsHovering] = useState(false);
  const location = useLocation();
  const { can, isSuperAdmin: isPermSuperAdmin } = usePermission();
  const { openTrainingHub } = useTrainingTour();

  const isSuperAdmin = isPermSuperAdmin || (uData && isSuperAdminUser(uData));

  // ── Navigation — original order: Dashboard → CRM → Master → ERP modules → System ──
  const rawNavigation = [
    // ── TOP LEVEL ──────────────────────────────────────────────
    { name: "Dashboard", href: "/Admin", icon: HomeIcon },

    // ── CRM ────────────────────────────────────────────────────
    {
      name: "CRM",
      icon: FolderIcon,
      children: [
        { name: "Accounts",      href: "/Admin/Accounts",      permission: "accounts:view" },
        { name: "Contacts",      href: "/Admin/Contact",       permission: "contacts:view" },
        { name: "Leads",         href: "/Admin/Leads",         permission: "leads:view" },
        { name: "Opportunities", href: "/Admin/Opportunities", permission: "opportunities:view" },
        { name: "Activities",    href: "/Admin/Activities",    permission: "activities:view" },
        { name: "Quotes",        href: "/Admin/Quotes",        permission: "quotes:view" },
        { name: "Invoices",      href: "/Admin/Invoices",      permission: "invoices:view" },
        { name: "Payments",      href: "/Admin/Payments",      permission: "payments:view" },
        { name: "PreSales",      href: "/Admin/PreSales",      permission: "presales:view" },
        { name: "Cases",         href: "/Admin/Cases",         permission: "cases:view" },
        { name: "Retention",     href: "/Admin/Retentions",    permission: "retentions:view" },
      ],
    },

    // ── MASTER DATA ────────────────────────────────────────────
    {
      name: "Master Data",
      icon: FolderIcon,
      children: [
        { name: "All Master Data",    href: "/Admin/Master",              permission: "settings:view" },
        { name: "Task Types",         href: "/Admin/CRM/TaskTypes",       permission: "settings:view" },
        { name: "Sales Stages",       href: "/Admin/CRM/SalesStages",     permission: "settings:view" },
        { name: "Industries",         href: "/Admin/CRM/Industries",      permission: "settings:view" },
        { name: "Follow-up Types",    href: "/Admin/CRM/FollowupTypes",   permission: "settings:view" },
        { name: "Lead Sources",       href: "/Admin/CRM/LeadSources",     permission: "settings:view" },
        { name: "Product Categories", href: "/Admin/ERP/ProductCategory", permission: "categories:view" },
        { name: "Units",              href: "/Admin/ERP/Units",           permission: "units:view" },
        { name: "Brands",             href: "/Admin/ERP/Brands",          permission: "brands:view" },
      ],
    },

    // ── ERP — INVENTORY ────────────────────────────────────────
    {
      name: "Inventory",
      icon: FolderIcon,
      children: [
        { name: "Overview",          href: "/Admin/ERP",                  permission: "departments:view" },
        { name: "Products",          href: "/Admin/ERP/Products",         permission: "products:view" },
        { name: "Warehouse",         href: "/Admin/ERP/Warehouse",        permission: "warehouses:view" },
        { name: "Product Stock",     href: "/Admin/ERP/ProductStock",     permission: "stock:view" },
        { name: "Stock Movements",   href: "/Admin/ERP/StockMovements",   permission: "stockMovements:view" },
        { name: "Stock Transfers",   href: "/Admin/ERP/StockTransfers",   permission: "stockTransfers:view" },
        { name: "Stock Adjustments", href: "/Admin/ERP/StockAdjustments", permission: "stockAdjustments:view" },
        { name: "Stock Valuation",   href: "/Admin/ERP/StockValuation",   permission: "stockValuation:view" },
        { name: "Reorder Levels",    href: "/Admin/ERP/ReorderLevels",    permission: "reorderLevels:view" },
        { name: "Batches",           href: "/Admin/ERP/Batches",          permission: "batches:view" },
        { name: "Serial Numbers",    href: "/Admin/ERP/SerialNumbers",    permission: "serialNumbers:view" },
      ],
    },

    // ── ERP — PROCUREMENT ──────────────────────────────────────
    {
      name: "Procurement",
      icon: FolderIcon,
      children: [
        { name: "Purchase Orders",   href: "/Admin/ERP/PurchaseOrders",       permission: "purchaseOrders:view" },
        { name: "Purchase Items",    href: "/Admin/ERP/PurchaseOrderItems",   permission: "purchaseOrders:view" },
        { name: "Requisitions",      href: "/Admin/ERP/PurchaseRequisitions", permission: "purchaseRequisitions:view" },
        { name: "GRN",               href: "/Admin/ERP/GRN",                  permission: "grn:view" },
        { name: "Suppliers",         href: "/Admin/ERP/Suppliers",            permission: "suppliers:view" },
        { name: "RFQs",              href: "/Admin/ERP/RFQs",                 permission: "rfqs:view" },
      ],
    },

    // ── ERP — SALES ────────────────────────────────────────────
    {
      name: "Sales",
      icon: FolderIcon,
      children: [
        { name: "Sales Orders",      href: "/Admin/ERP/SalesOrders",     permission: "salesOrders:view" },
        { name: "Sales Quotations",  href: "/Admin/ERP/SalesQuotations", permission: "salesQuotations:view" },
        { name: "Delivery Challans", href: "/Admin/ERP/DeliveryChallans",permission: "deliveryChallans:view" },
        { name: "Sales Returns",     href: "/Admin/ERP/SalesReturns",    permission: "salesReturns:view" },
        { name: "Sell (POS)",        href: "/Admin/ERP/Sell",            permission: "salesOrders:create" },
        { name: "Customers",         href: "/Admin/ERP/Customers",       permission: "customers:view" },
      ],
    },

    // ── ERP — FINANCE ──────────────────────────────────────────
    {
      name: "Finance",
      icon: FolderIcon,
      children: [
        { name: "Expenses",          href: "/Admin/ERP/Expenses",        permission: "expenses:view" },
        { name: "Purchase Returns",  href: "/Admin/ERP/PurchaseReturns", permission: "purchaseReturns:view" },
        { name: "Journal Entries",   href: "/Admin/ERP/JournalEntries",  permission: "accounting:view" },
        { name: "Chart of Accounts", href: "/Admin/ERP/ChartOfAccounts", permission: "accounting:view" },
        { name: "Financial Year",    href: "/Admin/ERP/FinancialYear",   permission: "finance:view" },
        { name: "Currencies",        href: "/Admin/ERP/Currencies",      permission: "finance:view" },
        { name: "HSN Codes",         href: "/Admin/ERP/HSNCodes",        permission: "finance:view" },
        { name: "Price Lists",       href: "/Admin/ERP/PriceLists",      permission: "finance:view" },
        { name: "Invoice Matching",  href: "/Admin/ERP/InvoiceMatching", permission: "finance:view" },
      ],
    },

    // ── ERP — PRODUCTION ───────────────────────────────────────
    {
      name: "Production",
      icon: FolderIcon,
      children: [
        { name: "Bill of Materials", href: "/Admin/ERP/BOM",              permission: "bom:view" },
        { name: "Production Orders", href: "/Admin/ERP/ProductionOrders", permission: "productionOrders:view" },
      ],
    },

    // ── ERP — WMS ──────────────────────────────────────────────
    {
      name: "WMS",
      icon: FolderIcon,
      children: [
        { name: "Cycle Count",   href: "/Admin/ERP/WMS/CycleCount",   permission: "wms:view" },
        { name: "Picking Lists", href: "/Admin/ERP/WMS/PickingLists", permission: "wms:view" },
        { name: "Putaway",       href: "/Admin/ERP/WMS/Putaway",      permission: "wms:view" },
      ],
    },

    // ── ADMIN / HR ─────────────────────────────────────────────
    {
      name: "HR & Admin",
      icon: FolderIcon,
      children: [
        { name: "Users",          href: "/Admin/HR/Users",          permission: "users:view" },
        { name: "Register User",  href: "/Admin/HR/Users/Register", permission: "users:create" },
        { name: "Org Chart",      href: "/Admin/HR/OrgChart",       permission: "users:view" },
        { name: "Companies",      href: "/Admin/HR/Companies",      permission: "companies:view" },
        { name: "Roles & Access", href: "/Admin/HR/Roles",          permission: "roles:view" },
        { name: "User Types",     href: "/Admin/HR/UserTypes",      permission: "userTypes:view" },
      ],
    },

    // ── APPROVALS ──────────────────────────────────────────────
    {
      name: "Approvals",
      icon: FolderIcon,
      children: [
        { name: "Approval Requests", href: "/Admin/ERP/Approvals", permission: "approvals:view" },
      ],
    },

    // ── SYSTEM ─────────────────────────────────────────────────
    { name: "Chat",    href: "/Admin/Chat",    icon: ChatBubbleLeftRightIcon, permission: "chat:view" },
    { name: "Reports", href: "/Admin/Reports", icon: ChartBarIcon,            permission: "reports:view" },
    {
      name: "Settings",
      icon: Cog6ToothIcon,
      children: [
        { name: "Profile",          href: "/Admin/profile" },
        { name: "App Settings",     href: "/Admin/settings" },
        { name: "Import / Export",  href: "/Admin/ERP/ImportExport",  permission: "dataImportExport:view" },
        { name: "Audit Logs",       href: "/Admin/ERP/AuditLogs",     permission: "auditLogs:view" },
        { name: "Documents",        href: "/Admin/ERP/Documents",     permission: "documents:view" },
        { name: "Email Logs",       href: "/Admin/ERP/EmailLogs",     permission: "email:view" },
        { name: "2FA Setup",        href: "/Admin/ERP/TwoFASetup" },
        ...(isSuperAdmin ? [{ name: "System Modules", href: "/Admin/modules" }] : []),
      ],
    },
  ];

  const hasNavPermission = (permStr) => {
    if (!permStr) return true;
    const [resource, action] = permStr.split(":");
    return can(resource, action || "view");
  };

  const navigation = useMemo(() => {
    return rawNavigation
      .map((item) => {
        if (item.children) {
          const allowedChildren = item.children.filter((c) => hasNavPermission(c.permission));
          if (allowedChildren.length === 0) return null;
          return { ...item, children: allowedChildren };
        }
        return hasNavPermission(item.permission) ? item : null;
      })
      .filter(Boolean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [can, isSuperAdmin]);

  useEffect(() => {
    axiosInstance
      .get(API.PROFILE)
      .then((res) => {
        const profile = res.data?.profile || null;
        setData(profile);
        if (profile?.id && profile?.effectivePermissions !== undefined) {
          setLivePermissionsCache(profile.id, {
            userId: profile.id,
            roleId: profile.roleId,
            roleName: profile.roleName,
            isSuperAdmin: Number(profile.roleId) === 1,
            moduleAccess: profile.moduleAccess || null,
            effectivePermissions: profile.effectivePermissions,
          });
        }
      })
      .catch(() => {
        // Ignore profile error; RouteAuthGate handles unauthenticated state
      });

    fetchMyEffectivePermissions();
    startSessionKeepalive();

    return () => {
      stopSessionKeepalive();
    };
  }, []);

  function classNames(...classes) {
    return classes.filter(Boolean).join(" ");
  }

  const isPathActive = (href) => location.pathname === href;

  const isGroupActive = (item) =>
    item.children?.some((child) => isPathActive(child.href));

  const handleDropdownToggle = (menuName) => {
    setOpenDropdown((prev) => (prev === menuName ? null : menuName));
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
    if (!isSidebarCollapsed) {
      setOpenDropdown(null);
    }
  };

  const isSidebarExpanded = !isSidebarCollapsed || isHovering;

  return (
    <>
      <div className="flex h-screen w-full overflow-hidden">
      <aside
        data-tour="sidebar-nav"
        className={classNames(
          "hidden sm:flex sm:flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-all duration-300 ease-in-out flex-shrink-0 border-r border-[var(--sidebar-divider)]",
          isSidebarExpanded ? "w-64" : "w-20"
        )}
        onMouseEnter={() => !isSidebarCollapsed && setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--sidebar-divider)] flex-shrink-0 bg-[var(--sidebar-bg)]">
          {isSidebarExpanded ? (
            <>
              <div className="select-none">
                <h1 className="text-lg font-bold text-[var(--sidebar-text)]">Shivani.ERP</h1>
              </div>
              <button
                data-tour="sidebar-collapse-btn"
                onClick={toggleSidebar}
                className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] p-1 rounded hover:bg-[var(--sidebar-hover-bg)] transition"
                title="Collapse sidebar"
              >
                <ChevronDoubleLeftIcon className="h-5 w-5" />
              </button>
            </>
          ) : (
            <button
              data-tour="sidebar-collapse-btn"
              onClick={toggleSidebar}
              className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] p-1 rounded hover:bg-[var(--sidebar-hover-bg)] transition mx-auto"
              title="Expand sidebar"
            >
              <ChevronDoubleRightIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
          {navigation.map((item) =>
            item.children ? (
              <div key={item.name}>
                <button
                  onClick={() => isSidebarExpanded && handleDropdownToggle(item.name)}
                  className={classNames(
                    "flex items-center w-full px-3 py-2.5 text-sm font-medium rounded-lg transition-all",
                    openDropdown === item.name
                      ? "bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                      : isGroupActive(item)
                      ? "bg-orange-500 text-white"
                      : "hover:bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                  )}
                  title={!isSidebarExpanded ? item.name : ""}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0 text-[var(--sidebar-icon)]" />
                  {isSidebarExpanded && (
                    <>
                      <span className="ml-3 flex-1 text-left">{item.name}</span>
                      <ChevronDownIcon
                        className={classNames(
                          "h-4 w-4 transition-transform duration-200",
                          openDropdown === item.name ? "rotate-180" : ""
                        )}
                      />
                    </>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {openDropdown === item.name && isSidebarExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="ml-11 mt-1 space-y-1 overflow-hidden"
                    >
                      {item.children.map((subItem) => (
                        <Link
                          key={subItem.name}
                          to={subItem.href}
                          className={classNames(
                            location.pathname === subItem.href
                              ? "bg-orange-500 text-white"
                              : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
                            "block px-3 py-2 rounded-lg text-sm transition-all"
                          )}
                        >
                          {subItem.name}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                key={item.name}
                to={item.href}
                className={classNames(
                  isPathActive(item.href)
                    ? "bg-orange-500 text-white"
                    : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)]",
                  "flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                )}
                title={!isSidebarExpanded ? item.name : ""}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {isSidebarExpanded && <span className="ml-3">{item.name}</span>}
              </Link>
            )
          )}
        </nav>

        <div className="border-t border-[var(--sidebar-divider)] p-3 flex-shrink-0 space-y-2">
          <button
            type="button"
            data-tour="sidebar-training-btn"
            onClick={openTrainingHub}
            className={classNames(
              "flex items-center w-full rounded-lg border border-blue-500/25 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 px-3 py-2 text-xs font-semibold transition cursor-pointer",
              isSidebarExpanded ? "gap-2.5 justify-start" : "justify-center"
            )}
            title="Training Guide & Interactive Tours"
          >
            <AcademicCapIcon className="h-5 w-5 flex-shrink-0" />
            {isSidebarExpanded && <span>Training Guide</span>}
          </button>
          <Menu as="div" className="relative" data-tour="user-profile-menu">
            <MenuButton
              className={classNames(
                "flex items-center w-full rounded-lg hover:bg-[var(--sidebar-hover-bg)] p-2 transition",
                isSidebarExpanded ? "gap-3" : "justify-center"
              )}
            >
              <div className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-500 text-white font-bold flex-shrink-0">
                {uData?.image ? (
                  <img
                    src={resolveAssetUrl(uData.image)}
                    alt="User"
                    className="w-9 h-9 rounded-full object-cover"
                  />
                ) : (
                  uData?.name?.charAt(0).toUpperCase() || "?"
                )}
              </div>
              {isSidebarExpanded && (
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-[var(--sidebar-text)] truncate">
                    {uData?.name || "User"}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {uData?.email || "user@example.com"}
                  </p>
                </div>
              )}
            </MenuButton>

            <MenuItems className="absolute bottom-full left-0 mb-2 w-48 rounded-lg bg-[var(--card-background)] shadow-lg py-1 border border-[var(--border-color)]">
              <MenuItem>
                <Link
                  to="/Admin/profile"
                  className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] rounded-md mx-1"
                >
                  Your Profile
                </Link>
              </MenuItem>
              <MenuItem>
                <Link
                  to="/Admin/settings"
                  className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] rounded-md mx-1"
                >
                  Settings
                </Link>
              </MenuItem>
              <MenuItem>
                <div className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] cursor-pointer rounded-md mx-1">
                  <LogoutButton />
                </div>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </aside>

      <div className="sm:hidden fixed top-0 left-0 right-0 h-16 bg-[var(--sidebar-bg)] border-b border-[var(--sidebar-divider)] flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)] p-1.5 rounded-md"
          >
            {isMobileOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
          </button>
          <h1 className="text-base font-bold text-[var(--sidebar-text)]">Shivani.ERP</h1>
        </div>

        <Menu as="div" className="relative">
          <MenuButton className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-500 text-white font-bold">
            {uData?.image ? (
              <img
                src={resolveAssetUrl(uData.image)}
                alt="User"
                className="w-9 h-9 rounded-full object-cover"
              />
            ) : (
              uData?.name?.charAt(0).toUpperCase() || "?"
            )}
          </MenuButton>

          <MenuItems className="absolute right-0 mt-2 w-48 rounded-lg bg-[var(--card-background)] shadow-lg py-1 border border-[var(--border-color)]">
            <MenuItem>
              <Link to="/Admin/profile" className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)]">
                Your Profile
              </Link>
            </MenuItem>
            <MenuItem>
              <Link to="/Admin/settings" className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)]">
                Settings
              </Link>
            </MenuItem>
            <MenuItem>
              <div className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] cursor-pointer">
                <LogoutButton />
              </div>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>

      <main className="flex-1 min-w-0 w-full min-h-screen overflow-y-auto overflow-x-hidden bg-[var(--bg-primary)] pt-16 sm:pt-0">
        {canVisitAdminRoute(location.pathname) ? (
          <>
            <ScreenGuideBar />
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="min-h-full"
            >
              <Outlet />
            </motion.div>
          </>
        ) : (
          <div className="flex min-h-[70vh] items-center justify-center p-6">
            <div className="max-w-md rounded-2xl border border-red-200 dark:border-red-900/50 bg-[var(--card-background)] p-8 text-center shadow-sm">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">Access Restricted</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                You do not have permission to view this module. Contact your administrator to request access.
              </p>
              <Link
                to="/Admin"
                className="btn-brand-primary mt-5 inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white rounded-lg"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        )}
      </main>

      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 sm:hidden"
            onClick={() => setIsMobileOpen(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="absolute top-16 left-0 w-72 h-[calc(100vh-4rem)] bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-divider)] shadow-xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <nav className="p-4 space-y-1">
                {navigation.map((item) =>
                  item.children ? (
                    <div key={item.name}>
                      <button
                        onClick={() => handleDropdownToggle(item.name)}
                        className="flex items-center justify-between w-full px-3 py-2.5 text-sm font-medium rounded-lg hover:bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                      >
                        <div className="flex items-center gap-3">
                          <item.icon className="h-5 w-5 text-[var(--sidebar-icon)]" />
                          <span>{item.name}</span>
                        </div>
                        <ChevronDownIcon
                          className={classNames(
                            "h-4 w-4 transition-transform",
                            openDropdown === item.name ? "rotate-180" : ""
                          )}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {openDropdown === item.name && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="ml-11 mt-1 space-y-1 overflow-hidden"
                          >
                            {item.children.map((subItem) => (
                              <Link
                                key={subItem.name}
                                to={subItem.href}
                                onClick={() => setIsMobileOpen(false)}
                                className={classNames(
                                  isPathActive(subItem.href)
                                    ? "bg-orange-500 text-white"
                                    : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
                                  "block px-3 py-2 rounded-lg text-sm"
                                )}
                              >
                                {subItem.name}
                              </Link>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setIsMobileOpen(false)}
                      className={classNames(
                        isPathActive(item.href)
                          ? "bg-orange-500 text-white"
                          : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)]",
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium"
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                      <span>{item.name}</span>
                    </Link>
                  )
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileOpen(false);
                    openTrainingHub();
                  }}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-semibold text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 mt-2"
                >
                  <AcademicCapIcon className="h-5 w-5" />
                  <span>Training Guide</span>
                </button>
              </nav>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
}
