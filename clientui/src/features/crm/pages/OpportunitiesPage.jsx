import CrmWorkspace from "../components/CrmWorkspace";
import { opportunityService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadCategoryOptions,
  loadContactOptions,
  loadIndustryOptions,
  loadLeadSourceOptions,
  loadSalesStageOptions,
  loadUserOptions,
} from "../services/optionsService";
import { buildCreatePresaleRowAction } from "../services/presalesQuickCreate";

const OPPORTUNITY_STATUS_OPTIONS = [
  { value: "Open", label: "Open" },
  { value: "Won", label: "Closed Won" },
  { value: "Lost", label: "Closed Lost" },
];

const renderProgressBar = (value, row) => {
  const rawValue = value ?? row?.Probability ?? 0;
  const progress = Math.max(0, Math.min(100, Number(rawValue || 0)));

  return (
    <div className="min-w-[150px]">
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-blueGray-500">
        <span>Progress</span>
        <span>{progress}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-blueGray-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

const OPPORTUNITY_SECTIONS = [
  { key: "core", title: "Opportunity & Pipeline Details", defaultOpen: true },
  { key: "customer", title: "Account & Contact Information", defaultOpen: true },
  { key: "notes", title: "Qualification & Requirement Notes", defaultOpen: false },
];

const OpportunitiesPage = () => (
  <CrmWorkspace
    title="Opportunities"
    description="Manage qualified deals, estimated revenue, sales stages, and initiate Pre-Sales handover."
    service={opportunityService}
    primaryField="OpportunityName"
    searchPlaceholder="Search opportunities"
    sections={OPPORTUNITY_SECTIONS}
    defaultQueryParams={{ lifecycleScope: "active" }}
    filters={[
      {
        name: "isActive",
        label: "Active",
        type: "select",
        options: [
          { value: "true", label: "Active" },
          { value: "false", label: "Inactive" },
        ],
      },
      { name: "assignedTo", label: "Assigned to", type: "select", loadOptions: loadUserOptions },
      { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
      { name: "status", label: "Status", type: "select", options: OPPORTUNITY_STATUS_OPTIONS },
      { name: "salesStageId", label: "Sales stage", type: "select", loadOptions: loadSalesStageOptions },
      { name: "leadSourceId", label: "Lead source", type: "select", loadOptions: loadLeadSourceOptions },
    ]}
    rowActions={[
      {
        label: "Close Won",
        tone: "success",
        isVisible: (row) => row.Status !== "Won",
        confirmMessage: () => "Close this opportunity as won?",
        getPayload: () => ({ Status: "Won" }),
        successMessage: "Opportunity closed as won",
      },
      {
        label: "Close Lost",
        tone: "danger",
        isVisible: (row) => row.Status !== "Lost",
        confirmMessage: () => "Close this opportunity as lost?",
        getPayload: () => ({ Status: "Lost" }),
        successMessage: "Opportunity closed as lost",
      },
      buildCreatePresaleRowAction("opportunity"),
    ]}
    fields={[
      { name: "OpportunityNumber", label: "Opportunity Number", section: "core", readOnly: true, placeholder: "Auto-generated (OPP-YYYYMM-#####)" },
      { name: "OpportunityName", label: "Opportunity Name", section: "core", placeholder: "Q3 Enterprise Renewal", required: true },
      {
        name: "SalesStageId",
        label: "Sales Stage",
        section: "core",
        type: "select",
        loadOptions: loadSalesStageOptions,
        displayKey: "SalesStageName",
      },
      {
        name: "Status",
        label: "Opportunity Status",
        bulkLabel: "Opportunity status",
        section: "core",
        type: "select",
        options: OPPORTUNITY_STATUS_OPTIONS,
        defaultValue: "Open",
        required: true,
      },
      { name: "BudgetAmount", label: "Expected Revenue", section: "core", type: "number", placeholder: "250000" },
      { name: "Probability", label: "Probability %", section: "core", type: "number", placeholder: "60", min: 0, max: 100, step: 1 },
      { name: "EstCloseDate", label: "Expected Closing Date", section: "core", type: "date" },
      {
        name: "ProgressPercentage",
        label: "Opportunity Progress %",
        section: "core",
        type: "number",
        placeholder: "60",
        min: 0,
        max: 100,
        step: 1,
        renderCell: renderProgressBar,
      },
      {
        name: "LeadSourceId",
        label: "Lead Source",
        section: "core",
        type: "select",
        loadOptions: loadLeadSourceOptions,
        displayKey: "LeadSourceName",
      },
      { name: "ProductCategoryId", label: "Product Category", section: "core", type: "select", loadOptions: loadCategoryOptions },
      { name: "IndustryId", label: "Industry", section: "core", type: "select", loadOptions: loadIndustryOptions, displayKey: "IndustryName" },
      { name: "AssignedTo", label: "Assigned Salesperson", section: "core", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedToName" },
      { name: "AssignedFrom", label: "Assigned From", section: "core", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedFromName" },

      {
        name: "AccountId",
        label: "Account",
        section: "customer",
        type: "select",
        loadOptions: loadAccountOptions,
        displayKey: "AccountName",
        autoFillFields: { IndustryId: { source: "IndustryId", label: "IndustryName" } },
      },
      {
        name: "ContactId",
        label: "Contact",
        section: "customer",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: { AccountId: { source: "AccountId", label: "AccountName" } },
      },
      { name: "AutoAccountName", label: "New Account Name (if new)", section: "customer", placeholder: "Create account if none selected", createOnly: true, tableHidden: true },
      { name: "AutoContactFirstName", label: "New Contact First Name", section: "customer", placeholder: "First name", createOnly: true, tableHidden: true },
      { name: "AutoContactLastName", label: "New Contact Last Name", section: "customer", placeholder: "Last name", createOnly: true, tableHidden: true },
      { name: "AutoContactEmail", label: "New Contact Email", section: "customer", type: "email", placeholder: "contact@company.com", createOnly: true, tableHidden: true },
      { name: "AutoContactPhone", label: "New Contact Phone", section: "customer", placeholder: "+91 98765 01010", createOnly: true, tableHidden: true },

      { name: "Description", label: "Description", section: "notes", type: "textarea", fullWidth: true },
      { name: "QualificationComments", label: "Qualification Comments", section: "notes", type: "textarea", fullWidth: true },
      { name: "DetailedSummary", label: "Detailed Summary", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true, userVisible: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default OpportunitiesPage;
