import CrmWorkspace from "../components/CrmWorkspace";
import { caseService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadContactOptions,
  loadLeadOptions,
  loadOpportunityOptions,
  loadUserOptions,
} from "../services/optionsService";
import { buildCreatePresaleRowAction } from "../services/presalesQuickCreate";

const CASE_SECTIONS = [
  { key: "ticket", title: "Case Details & Optional CRM Linkage", defaultOpen: true },
  { key: "details", title: "Issue Description & Resolution", defaultOpen: true },
];

const CasesPage = () => (
  <CrmWorkspace
    title="Cases"
    description="Track optional customer support issues and escalate complex technical requests to Pre-Sales when needed."
    service={caseService}
    primaryField="Subject"
    searchPlaceholder="Search cases"
    sections={CASE_SECTIONS}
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
        options: [
          { value: "Open", label: "Open" },
          { value: "In Progress", label: "In Progress" },
          { value: "Closed", label: "Closed" },
        ],
      },
      {
        name: "priority",
        label: "Priority",
        type: "select",
        options: [
          { value: "Low", label: "Low" },
          { value: "Medium", label: "Medium" },
          { value: "High", label: "High" },
        ],
      },
      { name: "assignedTo", label: "Assigned to", type: "select", loadOptions: loadUserOptions },
      { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
    ]}
    rowActions={[
      {
        label: "Close",
        tone: "success",
        isVisible: (row) => row.Status !== "Closed",
        confirmMessage: () => "Close this case?",
        getPayload: () => ({ Status: "Closed" }),
        successMessage: "Case closed",
      },
      {
        label: "Reopen",
        tone: "info",
        isVisible: (row) => row.Status === "Closed",
        confirmMessage: () => "Reopen this case?",
        getPayload: () => ({ Status: "Open" }),
        successMessage: "Case reopened",
      },
      buildCreatePresaleRowAction("case"),
    ]}
    fields={[
      { name: "CaseNumber", label: "Case Number", section: "ticket", readOnly: true, placeholder: "Auto-generated (CS-YYYYMM-#####)" },
      { name: "Subject", label: "Subject", section: "ticket", placeholder: "Production issue", required: true },
      {
        name: "Status",
        label: "Status",
        section: "ticket",
        type: "select",
        defaultValue: "Open",
        options: [
          { value: "Open", label: "Open" },
          { value: "In Progress", label: "In Progress" },
          { value: "Closed", label: "Closed" },
        ],
      },
      {
        name: "Priority",
        label: "Priority",
        section: "ticket",
        type: "select",
        defaultValue: "Medium",
        options: [
          { value: "Low", label: "Low" },
          { value: "Medium", label: "Medium" },
          { value: "High", label: "High" },
          { value: "Urgent", label: "Urgent" },
        ],
      },
      { name: "AccountId", label: "Account", section: "ticket", type: "select", loadOptions: loadAccountOptions, displayKey: "AccountName" },
      {
        name: "ContactId",
        label: "Contact",
        section: "ticket",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      {
        name: "LeadId",
        label: "Related Lead (Optional)",
        section: "ticket",
        type: "select",
        loadOptions: loadLeadOptions,
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          ContactId: { source: "ContactId", label: "ContactName" },
        },
      },
      {
        name: "OpportunityId",
        label: "Related Opportunity (Optional)",
        section: "ticket",
        type: "select",
        loadOptions: loadOpportunityOptions,
        displayKey: "OpportunityName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      { name: "AssignedTo", label: "Assigned To", section: "ticket", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedToName" },
      { name: "AssignedFrom", label: "Assigned From", section: "ticket", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedFromName" },
      { name: "Description", label: "Issue Description", section: "details", type: "textarea", fullWidth: true },
      { name: "Resolution", label: "Resolution Notes", section: "details", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "details", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "details", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "details", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default CasesPage;
