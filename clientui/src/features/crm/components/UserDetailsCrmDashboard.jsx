import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  ClipboardDocumentListIcon,
  CreditCardIcon,
  CurrencyRupeeIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  InboxStackIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserCircleIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import * as API from "../../../Components/Endpoint/Endpoint";
import { getSessionUser } from "../../../utils/sessionUser";
import { resolveAssetUrl } from "../../../utils/assetUrl";
import { subscribeCrmChanges } from "../utils/crmSync";

const CRM_USER_MODULES = [
  { key: "leads", label: "Leads", adminRoute: "/Admin/Leads", userRoute: "/user/leads", icon: InboxStackIcon },
  { key: "opportunities", label: "Opportunities", adminRoute: "/Admin/Opportunities", userRoute: "/user/opportunities", icon: BriefcaseIcon },
  { key: "activities", label: "Activities", adminRoute: "/Admin/Activities", userRoute: "/user/activities", icon: CalendarDaysIcon },
  { key: "cases", label: "Cases", adminRoute: "/Admin/Cases", userRoute: "/user/cases", icon: ClipboardDocumentListIcon },
  { key: "accounts", label: "Accounts", adminRoute: "/Admin/Accounts", userRoute: "/user/accounts", icon: BuildingOffice2Icon },
  { key: "contacts", label: "Contacts", adminRoute: "/Admin/Contact", userRoute: "/user/contacts", icon: UserGroupIcon },
  { key: "quotes", label: "Quotes", adminRoute: "/Admin/Quotes", userRoute: "/user/quotes", icon: DocumentTextIcon },
  { key: "invoices", label: "Invoices", adminRoute: "/Admin/Invoices", userRoute: "/user/invoices", icon: DocumentTextIcon },
  { key: "payments", label: "Payments", adminRoute: "/Admin/Payments", userRoute: "/user/payments", icon: CreditCardIcon },
  { key: "presales", label: "Pre-Sales", adminRoute: "/Admin/PreSales", userRoute: "/user/presales", icon: ShieldCheckIcon },
  { key: "retentions", label: "Retentions", adminRoute: "/Admin/Retentions", userRoute: "/user/retentions", icon: SparklesIcon },
];

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "-";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleDateString();
};

const toInitials = (name) => {
  const clean = String(name || "").trim();
  if (!clean) return "U";
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
};

const getRecordTitle = (moduleKey, row) => {
  switch (moduleKey) {
    case "accounts":
      return row.Name || `Account #${row.Id}`;
    case "contacts":
      return [row.FirstName, row.LastName].filter(Boolean).join(" ") || row.Email || `Contact #${row.Id}`;
    case "leads":
      return row.AccountName || row.ContactName || row.Description || `Lead #${row.Id}`;
    case "opportunities":
      return row.OpportunityName || row.AccountName || `Opportunity #${row.Id}`;
    case "activities":
      return row.Subject || row.Type || `Activity #${row.Id}`;
    case "cases":
      return row.Subject || `Case #${row.Id}`;
    case "quotes":
      return row.QuoteNumber || `Quote #${row.Id}`;
    case "invoices":
      return row.InvoiceNumber || `Invoice #${row.Id}`;
    case "payments":
      return row.ReferenceNumber || row.InvoiceNumber || `Payment #${row.Id}`;
    case "presales":
      return row.ClientName || row.OpportunityName || row.RelatedTo || `Pre-Sale #${row.Id}`;
    case "retentions":
      return row.Type || row.AccountName || `Retention #${row.Id}`;
    default:
      return `Record #${row.Id}`;
  }
};

const getRecordSubtitle = (moduleKey, row) => {
  switch (moduleKey) {
    case "accounts":
      return [row.IndustryName, row.Website].filter(Boolean).join(" · ") || "CRM Account";
    case "contacts":
      return [row.AccountName, row.Email || row.Phone].filter(Boolean).join(" · ") || "CRM Contact";
    case "leads":
      return [row.LeadSourceName, row.AssignedToName ? `Owner: ${row.AssignedToName}` : null].filter(Boolean).join(" · ") || "Own Lead";
    case "opportunities":
      return [row.AccountName, row.SalesStageName, row.BudgetAmount != null ? formatCurrency(row.BudgetAmount) : null].filter(Boolean).join(" · ") || "Own Opportunity";
    case "activities":
      return [row.Type, row.AccountName || row.OpportunityName, row.DueDate ? `Due ${formatDate(row.DueDate)}` : null].filter(Boolean).join(" · ") || "Activity";
    case "cases":
      return [row.Priority ? `Priority: ${row.Priority}` : null, row.AccountName || row.OpportunityName].filter(Boolean).join(" · ") || "Support Case";
    case "quotes":
      return [row.AccountName || row.OpportunityName, row.TotalAmount != null ? formatCurrency(row.TotalAmount) : null].filter(Boolean).join(" · ") || "Commercial Quote";
    case "invoices":
      return [row.AccountName || row.QuoteNumber, row.TotalAmount != null ? formatCurrency(row.TotalAmount) : null].filter(Boolean).join(" · ") || "Customer Invoice";
    case "payments":
      return [row.InvoiceNumber, row.PaymentMethod, row.Amount != null ? formatCurrency(row.Amount) : null].filter(Boolean).join(" · ") || "Payment Record";
    case "presales":
      return [row.TaskTypeName, row.OpportunityName, row.Hyperscaler].filter(Boolean).join(" · ") || "Pre-Sales Task";
    case "retentions":
      return [row.AccountName || row.OpportunityName, row.NextActionDate ? `Next: ${formatDate(row.NextActionDate)}` : null].filter(Boolean).join(" · ") || "Retention Follow-up";
    default:
      return "";
  }
};

const getRecordStatus = (moduleKey, row) => {
  if (moduleKey === "invoices") return row.PaymentStatus || "Pending";
  if (moduleKey === "accounts" || moduleKey === "contacts") return row.IsActive === false ? "Inactive" : "Active";
  return row.Status || "Open";
};

const getStatusBadgeClass = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (["won", "paid", "received", "completed", "accepted", "qualified", "converted", "active", "closed"].includes(normalized)) {
    return "bg-emerald-100 text-emerald-800";
  }
  if (["lost", "disqualified", "rejected", "failed", "overdue", "inactive"].includes(normalized)) {
    return "bg-rose-100 text-rose-800";
  }
  if (["pending", "partial", "planned", "in progress", "draft"].includes(normalized)) {
    return "bg-amber-100 text-amber-800";
  }
  return "bg-sky-100 text-sky-800";
};

export default function UserDetailsCrmDashboard({
  userId: propUserId = null,
  portal = "user",
  backTo = null,
}) {
  const sessionUser = useMemo(() => getSessionUser() || {}, []);
  const currentSessionUserId = Number(sessionUser.userId || sessionUser.UserId || sessionUser.id || 0);
  const targetUserId = Number(propUserId || currentSessionUserId || 0);
  const isOwnDashboard = targetUserId > 0 && targetUserId === currentSessionUserId;

  const [activeModule, setActiveModule] = useState("leads");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [error, setError] = useState("");
  const [userDetails, setUserDetails] = useState(null);
  const [summary, setSummary] = useState({});
  const [records, setRecords] = useState([]);
  const [recordsTotal, setRecordsTotal] = useState(0);

  const loadSummary = useCallback(async () => {
    if (!targetUserId) return;
    setSummaryLoading(true);
    setError("");
    try {
      const response = await axiosInstance.get(API.USERS_RECORD_SUMMARY(targetUserId));
      setUserDetails(response.data?.user || null);
      setSummary(response.data?.summary || {});
    } catch (err) {
      console.error("Failed to fetch user record summary:", err);
      setError(err.response?.data?.message || "Unable to load user details dashboard");
    } finally {
      setSummaryLoading(false);
    }
  }, [targetUserId]);

  const loadModuleRecords = useCallback(async () => {
    if (!targetUserId || !activeModule) return;
    setRecordsLoading(true);
    try {
      const response = await axiosInstance.get(API.USERS_RECORDS(targetUserId), {
        params: { module: activeModule, limit: 50, offset: 0 },
      });
      setRecords(Array.isArray(response.data?.records) ? response.data.records : []);
      setRecordsTotal(Number(response.data?.pagination?.total || 0));
    } catch (err) {
      console.error("Failed to fetch user own records:", err);
      setRecords([]);
      setRecordsTotal(0);
    } finally {
      setRecordsLoading(false);
    }
  }, [targetUserId, activeModule]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadModuleRecords();
  }, [loadModuleRecords]);

  useEffect(() => {
    return subscribeCrmChanges(() => {
      loadSummary();
      loadModuleRecords();
    });
  }, [loadSummary, loadModuleRecords]);

  const activeModuleMeta = useMemo(
    () => CRM_USER_MODULES.find((item) => item.key === activeModule) || CRM_USER_MODULES[0],
    [activeModule]
  );

  const basePath = portal === "admin" ? "/Admin" : "/user";
  const locationText = [userDetails?.City, userDetails?.State, userDetails?.Country].filter(Boolean).join(", ");

  const kpiCards = [
    {
      label: "Own Leads",
      value: summary.leads ?? 0,
      subtext: `${summary.qualifiedLeads ?? 0} qualified or converted`,
      icon: InboxStackIcon,
      accent: "bg-slate-900 text-white",
    },
    {
      label: "Own Open Pipeline",
      value: formatCurrency(summary.pipelineValue ?? 0),
      subtext: `${summary.openOpportunities ?? 0} open · ${summary.wonOpportunities ?? 0} won (${formatCurrency(summary.wonValue ?? 0)})`,
      icon: CurrencyRupeeIcon,
      accent: "bg-blue-600 text-white",
    },
    {
      label: "Pending Tasks & Cases",
      value: (summary.pendingActivities ?? 0) + (summary.openCases ?? 0),
      subtext: `${summary.pendingActivities ?? 0} activities · ${summary.openCases ?? 0} open cases`,
      icon: CalendarDaysIcon,
      accent: "bg-emerald-600 text-white",
    },
    {
      label: "Collections & Quotes",
      value: formatCurrency(summary.receivedPaymentValue ?? 0),
      subtext: `${summary.quotes ?? 0} quotes · ${summary.invoices ?? 0} invoices · ${summary.payments ?? 0} payments`,
      icon: CreditCardIcon,
      accent: "bg-amber-500 text-slate-950",
    },
  ];

  return (
    <div className="w-full p-3 sm:p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          {backTo && (
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Back
            </Link>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isOwnDashboard ? "My User Details & CRM Dashboard" : "User Details & CRM Dashboard"}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Real-time overview filtered strictly on an own-record ownership basis
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadSummary();
              loadModuleRecords();
            }}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            <ArrowPathIcon className={`h-4 w-4 ${summaryLoading || recordsLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {isOwnDashboard && (
            <Link
              to={`${basePath}/profile`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition"
            >
              <UserCircleIcon className="h-4 w-4" />
              My Profile
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* User Details Profile Card */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            {userDetails?.Image ? (
              <img
                src={resolveAssetUrl(userDetails.Image)}
                alt={userDetails.Name || "User"}
                className="h-16 w-16 rounded-2xl object-cover border border-gray-200 flex-shrink-0"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
                {toInitials(userDetails?.Name || sessionUser.name || sessionUser.Name)}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-gray-900">
                  {userDetails?.Name || sessionUser.name || sessionUser.Name || "User"}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    userDetails?.IsActive === false
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-700"
                  }`}
                >
                  {userDetails?.IsActive === false ? "Inactive" : "Active"}
                </span>
                {userDetails?.RoleName && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                    {userDetails.RoleName}
                  </span>
                )}
                {userDetails?.UserTypeName && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                    {userDetails.UserTypeName}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
                {(userDetails?.Email || sessionUser.email) && (
                  <span className="inline-flex items-center gap-1.5">
                    <EnvelopeIcon className="h-4 w-4 text-gray-400" />
                    {userDetails?.Email || sessionUser.email}
                  </span>
                )}
                {userDetails?.MobileNumber && (
                  <span className="inline-flex items-center gap-1.5">
                    <PhoneIcon className="h-4 w-4 text-gray-400" />
                    {userDetails.MobileNumber}
                  </span>
                )}
                {locationText && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon className="h-4 w-4 text-gray-400" />
                    {locationText}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-gray-200 pt-4 lg:pt-0 lg:pl-6 text-sm">
            <div>
              <p className="text-xs font-medium text-gray-500">Company</p>
              <p className="font-semibold text-gray-900 mt-0.5">{userDetails?.CompanyName || "All / Default"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">Reporting Manager</p>
              <p className="font-semibold text-gray-900 mt-0.5">{userDetails?.ReportingManagerName || "Top Level / None"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">Record Scope</p>
              <p className="font-semibold text-blue-600 mt-0.5">Own Records Basis</p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`${card.accent} rounded-2xl p-5 shadow-sm flex items-start justify-between gap-3`}>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{card.label}</p>
                <p className="text-2xl font-bold mt-2">{summaryLoading ? "..." : card.value}</p>
                <p className="text-xs mt-1.5 opacity-85">{card.subtext}</p>
              </div>
              <div className="rounded-xl bg-white/15 p-2.5">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Own-Record CRM Explorer */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Own CRM Records</h3>
            <p className="text-xs text-gray-500">
              Showing records created by, owned by, or assigned directly to{" "}
              <span className="font-semibold text-gray-700">{userDetails?.Name || "this user"}</span>
            </p>
          </div>
          <Link
            to={portal === "admin" ? activeModuleMeta.adminRoute : activeModuleMeta.userRoute}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Open {activeModuleMeta.label} Workspace
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
          </Link>
        </div>

        {/* Module Tabs */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap gap-2">
          {CRM_USER_MODULES.map((mod) => {
            const count = summary[mod.key] ?? 0;
            const isSelected = activeModule === mod.key;
            return (
              <button
                key={mod.key}
                type="button"
                onClick={() => setActiveModule(mod.key)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  isSelected
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-100"
                }`}
              >
                <span>{mod.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                    isSelected ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {summaryLoading ? "…" : count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Records List */}
        <div className="p-6">
          {recordsLoading ? (
            <div className="py-12 flex justify-center items-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : records.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-gray-700">
                No {activeModuleMeta.label.toLowerCase()} found on this user&apos;s own-record scope
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Records created by or assigned to this user will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {records.map((row) => {
                const status = getRecordStatus(activeModule, row);
                const targetRoute = `${
                  portal === "admin" ? activeModuleMeta.adminRoute : activeModuleMeta.userRoute
                }?openId=${row.Id}`;

                return (
                  <div
                    key={`${activeModule}-${row.Id}`}
                    className="rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-300 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-900 truncate">
                          {getRecordTitle(activeModule, row)}
                        </p>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(status)}`}>
                          {status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {getRecordSubtitle(activeModule, row)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="text-xs text-gray-400">
                        Updated {formatDate(row.UpdatedAt || row.CreatedAt)}
                      </span>
                      <Link
                        to={targetRoute}
                        className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                );
              })}

              {recordsTotal > records.length && (
                <div className="pt-2 text-center">
                  <Link
                    to={portal === "admin" ? activeModuleMeta.adminRoute : activeModuleMeta.userRoute}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Showing {records.length} of {recordsTotal} own records — View all in {activeModuleMeta.label}
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
