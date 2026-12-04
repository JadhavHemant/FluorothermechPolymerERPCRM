import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronRight, AlertCircle } from "lucide-react";

const CRM_STAGES = [
  { key: "Lead", label: "Lead", adminPath: "/Admin/Leads", userPath: "/user/leads", idKey: "LeadId", numKey: "LeadNumber" },
  { key: "Opportunity", label: "Opportunity", adminPath: "/Admin/Opportunities", userPath: "/user/opportunities", idKey: "OpportunityId", numKey: "OpportunityNumber" },
  { key: "Pre-Sales", label: "Pre-Sales", adminPath: "/Admin/PreSales", userPath: "/user/presales", idKey: "PresaleId", numKey: "PresaleNumber" },
  { key: "Quotation", label: "Quotation", adminPath: "/Admin/Quotes", userPath: "/user/quotes", idKey: "QuoteId", numKey: "QuoteNumber" },
  { key: "Sales Order", label: "Sales Order", adminPath: "/Admin/sales-orders", userPath: "/Admin/sales-orders", idKey: "SalesOrderId", numKey: "SONumber" },
];

const PIPELINE_PRESETS = {
  crm: CRM_STAGES,
  procurement: [
    { key: "Supplier", label: "Supplier", adminPath: "/Admin/suppliers" },
    { key: "Purchase Order", label: "Purchase Order", adminPath: "/Admin/purchase-orders" },
    { key: "GRN", label: "GRN Receipt", adminPath: "/Admin/grn" },
    { key: "Product Stock", label: "Stock Inventory", adminPath: "/Admin/product-stock" },
    { key: "Purchase Return", label: "Purchase Return", adminPath: "/Admin/purchase-returns" },
  ],
  inventory: [
    { key: "Product", label: "Product Master", adminPath: "/Admin/Products" },
    { key: "Warehouse", label: "Warehouse / Bin", adminPath: "/Admin/warehouse" },
    { key: "Batches", label: "Batches / Serials", adminPath: "/Admin/batches" },
    { key: "Stock Transfer", label: "Stock Transfer", adminPath: "/Admin/stock-transfers" },
    { key: "Adjustment", label: "Stock Adjustment", adminPath: "/Admin/stock-adjustments" },
  ],
  order: [
    { key: "Sales Quotation", label: "Sales Quotation", adminPath: "/Admin/sales-quotations" },
    { key: "Sales Order", label: "Sales Order", adminPath: "/Admin/sales-orders" },
    { key: "Delivery Challan", label: "Delivery Challan", adminPath: "/Admin/delivery-challans" },
    { key: "Sales Return", label: "Sales Return", adminPath: "/Admin/sales-returns" },
  ],
  master: [
    { key: "Company", label: "Company", adminPath: "/Admin/company" },
    { key: "Department", label: "Departments", adminPath: "/Admin/departments" },
    { key: "Designation", label: "Designations", adminPath: "/Admin/designations" },
    { key: "Employees", label: "Employees", adminPath: "/Admin/employees" },
    { key: "Users", label: "Users & RBAC", adminPath: "/Admin/users" },
  ],
  finance: [
    { key: "Chart of Accounts", label: "Chart of Accounts", adminPath: "/Admin/chart-of-accounts" },
    { key: "Journal Entry", label: "Journal Entries", adminPath: "/Admin/journal-entries" },
    { key: "Invoices", label: "Invoices", adminPath: "/Admin/Invoices" },
    { key: "Payments", label: "Payments", adminPath: "/Admin/Payments" },
    { key: "Retention", label: "Retention", adminPath: "/Admin/Retention" },
  ],
  support: [
    { key: "Account", label: "Account", adminPath: "/Admin/Accounts", userPath: "/user/accounts" },
    { key: "Contact", label: "Contact", adminPath: "/Admin/Contacts", userPath: "/user/contacts" },
    { key: "Case", label: "Case (Optional)", adminPath: "/Admin/Cases", userPath: "/user/cases" },
    { key: "Pre-Sales", label: "Pre-Sales (If Escalated)", adminPath: "/Admin/PreSales", userPath: "/user/presales" },
  ],
};

const normalizeKey = (value = "") => String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

const resolveCrmStageCode = (stage, record = {}) => {
  if (!record) return "";
  if (stage.key === "Lead") return record.LeadNumber || (record.LeadId ? `#${record.LeadId}` : "");
  if (stage.key === "Opportunity") return record.OpportunityNumber || record.ConvertedOpportunityNumber || (record.OpportunityId || record.ConvertedOpportunityId ? `#${record.OpportunityId || record.ConvertedOpportunityId}` : "");
  if (stage.key === "Pre-Sales") return record.PresaleNumber || (record.PresaleId ? `#${record.PresaleId}` : "");
  if (stage.key === "Quotation") return record.QuoteNumber || (record.QuoteId ? `#${record.QuoteId}` : "");
  if (stage.key === "Sales Order") return record.SONumber || (record.SalesOrderId ? `#${record.SalesOrderId}` : "");
  return "";
};

const resolveCrmStageHasData = (stage, record = {}, activeStage = "") => {
  if (!record) return false;
  if (normalizeKey(stage.key) === normalizeKey(activeStage) && (record.Id || record.SalesOrderId)) {
    return true;
  }
  if (stage.key === "Lead") return Boolean(record.LeadId || record.LeadNumber);
  if (stage.key === "Opportunity") return Boolean(record.OpportunityId || record.ConvertedOpportunityId || record.OpportunityNumber || record.ConvertedOpportunityNumber);
  if (stage.key === "Pre-Sales") return Boolean(record.PresaleId || record.PresaleNumber);
  if (stage.key === "Quotation") return Boolean(record.QuoteId || record.QuoteNumber);
  if (stage.key === "Sales Order") return Boolean(record.SalesOrderId || record.SONumber);
  return false;
};

const WorkflowPipelineBar = ({
  pipeline = "crm",
  activeStage = "",
  record = null,
  steps = null,
  title = "",
  compact = false,
  className = "",
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isUserPortal = location.pathname.startsWith("/user");

  const resolvedSteps = Array.isArray(steps) && steps.length > 0
    ? steps
    : PIPELINE_PRESETS[pipeline] || PIPELINE_PRESETS.crm;

  const activeNormalized = normalizeKey(activeStage);
  const activeIndex = resolvedSteps.findIndex((step) => normalizeKey(step.key) === activeNormalized);

  const hasLinkedCase = Boolean(record?.CaseId || record?.CaseNumber || activeNormalized === "case");

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-slate-50/90 px-3 ${compact ? "py-2" : "py-2.5"} dark:border-slate-700 dark:bg-slate-900/60 ${className}`}
      aria-label="Workflow Pipeline"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {title ? (
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </span>
        ) : null}
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          {resolvedSteps.map((step, idx) => {
            const isActive = normalizeKey(step.key) === activeNormalized;
            const stageHasLinkedRecord = pipeline === "crm" && resolveCrmStageHasData(step, record, activeStage);
            const isPast = activeIndex > -1 ? idx < activeIndex : false;
            const isCompleted = !isActive && (isPast || stageHasLinkedRecord);
            const code = pipeline === "crm" ? resolveCrmStageCode(step, record) : "";
            const targetPath = isUserPortal && step.userPath ? step.userPath : step.adminPath;

            const badgeClasses = isActive
              ? "border-blue-600 bg-blue-600 text-white shadow-sm"
              : isCompleted
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400";

            return (
              <React.Fragment key={step.key}>
                <button
                  type="button"
                  onClick={() => {
                    if (targetPath && targetPath !== location.pathname) {
                      navigate(targetPath);
                    }
                  }}
                  title={code ? `${step.label}: ${code}` : `Open ${step.label}`}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${badgeClasses}`}
                >
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold">
                    {isCompleted ? <Check size={12} /> : idx + 1}
                  </span>
                  <span>{step.label}</span>
                  {code ? (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive ? "bg-blue-500 text-white" : "bg-black/5 text-current dark:bg-white/10"
                      }`}
                    >
                      {code}
                    </span>
                  ) : null}
                </button>
                {idx < resolvedSteps.length - 1 ? (
                  <ChevronRight size={14} className="shrink-0 text-slate-400" />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>

        {hasLinkedCase ? (
          <button
            type="button"
            onClick={() => navigate(isUserPortal ? "/user/cases" : "/Admin/Cases")}
            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
          >
            <AlertCircle size={12} />
            <span>
              Related Case{record?.CaseNumber ? `: ${record.CaseNumber}` : record?.CaseId ? `: #${record.CaseId}` : " (Optional)"}
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
};

export default WorkflowPipelineBar;
