import CrmWorkspace from "../components/CrmWorkspace";
import { leadService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadCategoryOptions,
  loadContactOptions,
  loadFollowupTypeOptions,
  loadIndustryOptions,
  loadLeadSourceOptions,
  loadUserOptions,
} from "../services/optionsService";
import { buildCreatePresaleRowAction } from "../services/presalesQuickCreate";

const LEAD_STATUS_OPTIONS = [
  { value: "New", label: "New Lead" },
  { value: "Contacted", label: "Contacted" },
  { value: "Qualified", label: "Qualified" },
  { value: "Disqualified", label: "Disqualified" },
];

const renderProgressBar = (value) => {
  const progress = Math.max(0, Math.min(100, Number(value || 0)));

  return (
    <div className="min-w-[150px]">
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-blueGray-500">
        <span>Progress</span>
        <span>{progress}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-blueGray-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

const LEAD_SECTIONS = [
  { key: "overview", title: "Lead & Qualification Details", defaultOpen: true },
  { key: "prospect", title: "Customer / Prospect Contact Information", defaultOpen: true },
  { key: "notes", title: "Requirements, Follow-Up & Notes", defaultOpen: false },
];

const LeadsPage = () => (
  <CrmWorkspace
    title="Leads"
    description="Capture incoming customer enquiries, track qualification progress, or convert directly into Pre-Sales or Opportunity."
    service={leadService}
    primaryField="LeadName"
    searchPlaceholder="Search leads by number, name, or description"
    sections={LEAD_SECTIONS}
    defaultQueryParams={{ lifecycleScope: "active" }}
    defaultSortBy="CreatedAt"
    defaultSortOrder="DESC"
    defaultTableFieldNames={[
      "LeadNumber",
      "LeadName",
      "LeadSourceId",
      "AssignedTo",
      "ProgressPercentage",
      "Status",
    ]}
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
      {
        name: "status",
        label: "Status",
        type: "select",
        options: LEAD_STATUS_OPTIONS,
      },
      { name: "assignedTo", label: "Assigned to", type: "select", loadOptions: loadUserOptions },
      { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
      { name: "leadSourceId", label: "Lead source", type: "select", loadOptions: loadLeadSourceOptions },
    ]}
    rowActions={[
      {
        label: "Qualify",
        tone: "success",
        isVisible: (row) => row.Status !== "Qualified",
        confirmMessage: () => "Mark this lead as qualified? This will create the linked account, contact, and opportunity if they do not exist yet.",
        getPayload: () => ({ Status: "Qualified" }),
        successMessage: "Lead qualified",
        getSuccessNavigation: ({ updatedRecord, isUserPortal }) => {
          const opportunityId = Number(updatedRecord?.ConvertedOpportunityId || 0);
          if (!opportunityId) {
            return null;
          }

          return `${isUserPortal ? "/user/opportunities" : "/Admin/Opportunities"}?openId=${opportunityId}`;
        },
      },
      {
        label: "Disqualify",
        tone: "danger",
        isVisible: (row) => row.Status !== "Disqualified",
        confirmMessage: () => "Mark this lead as disqualified?",
        getPayload: () => ({ Status: "Disqualified" }),
        successMessage: "Lead disqualified",
      },
      buildCreatePresaleRowAction("lead"),
    ]}
    fields={[
      { name: "LeadNumber", label: "Lead Number", section: "overview", readOnly: true, placeholder: "Auto-generated (LD-YYYYMM-#####)" },
      { name: "LeadName", label: "Lead / Enquiry Title", section: "overview", placeholder: "Enterprise ERP Enquiry" },
      {
        name: "LeadSourceId",
        label: "Lead Source",
        section: "overview",
        type: "select",
        loadOptions: loadLeadSourceOptions,
        displayKey: "LeadSourceName",
      },
      {
        name: "ProductCategoryId",
        label: "Product Category",
        section: "overview",
        type: "select",
        loadOptions: loadCategoryOptions,
      },
      {
        name: "FollowupTypeId",
        label: "Follow-up Type",
        section: "overview",
        type: "select",
        loadOptions: loadFollowupTypeOptions,
        displayKey: "FollowupTypeName",
      },
      { name: "IndustryId", label: "Industry", section: "overview", type: "select", loadOptions: loadIndustryOptions, displayKey: "IndustryName" },
      {
        name: "Status",
        label: "Lead Status",
        bulkLabel: "Lead status",
        section: "overview",
        type: "select",
        options: LEAD_STATUS_OPTIONS,
        defaultValue: "New",
        required: true,
      },
      { name: "ExpectedValue", label: "Expected Deal Value", section: "overview", type: "number", placeholder: "150000" },
      { name: "Rating", label: "Rating (1-5)", section: "overview", type: "number", placeholder: "4", min: 1, max: 5 },
      {
        name: "ProgressPercentage",
        label: "Lead Progress %",
        section: "overview",
        type: "number",
        placeholder: "40",
        min: 0,
        max: 100,
        step: 1,
        renderCell: renderProgressBar,
      },
      { name: "AssignedTo", label: "Assigned Employee", section: "overview", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedToName" },
      { name: "AssignedFrom", label: "Assigned From", section: "overview", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedFromName" },
      { name: "FollowUpDate", label: "Next Follow-up Date", section: "overview", type: "datetime-local" },

      {
        name: "AccountId",
        label: "Existing Account (Auto-fill)",
        section: "prospect",
        type: "select",
        loadOptions: loadAccountOptions,
        displayKey: "AccountName",
        autoFillFields: {
          ProspectAccountName: { source: "Name" },
          ProspectAccountWebsite: { source: "Website" },
          IndustryId: { source: "IndustryId", label: "IndustryName" },
          BillingAddress: { source: "BillingAddress" },
        },
      },
      {
        name: "ContactId",
        label: "Existing Contact (Auto-fill)",
        section: "prospect",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          ProspectContactFirstName: { source: "FirstName" },
          ProspectContactLastName: { source: "LastName" },
          ProspectContactEmail: { source: "Email" },
          ProspectContactPhone: { source: "Phone" },
          ProspectContactTitle: { source: "Title" },
        },
      },
      { name: "ProspectAccountName", label: "Company Name", section: "prospect", placeholder: "Prospect or Account Company" },
      { name: "ProspectAccountWebsite", label: "Company Website", section: "prospect", placeholder: "https://company.com" },
      { name: "ProspectContactFirstName", label: "Contact First Name", section: "prospect", placeholder: "First name" },
      { name: "ProspectContactLastName", label: "Contact Last Name", section: "prospect", placeholder: "Last name" },
      { name: "ProspectContactEmail", label: "Contact Email", section: "prospect", type: "email", placeholder: "contact@company.com" },
      { name: "ProspectContactPhone", label: "Contact Phone", section: "prospect", placeholder: "+91 98765 01010" },
      { name: "ProspectContactTitle", label: "Designation / Title", section: "prospect", placeholder: "Operations Head" },
      { name: "BillingAddress", label: "Address", section: "prospect", type: "textarea", rows: 2, fullWidth: true },

      { name: "Description", label: "Enquiry Description", section: "notes", type: "textarea", fullWidth: true },
      { name: "Comments", label: "Internal Comments", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true, userVisible: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default LeadsPage;
