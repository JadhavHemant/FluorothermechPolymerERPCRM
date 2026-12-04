import CrmWorkspace from "../components/CrmWorkspace";
import { activityService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadContactOptions,
  loadLeadOptions,
  loadOpportunityOptions,
  loadUserOptions,
} from "../services/optionsService";

const ACTIVITY_SECTIONS = [
  { key: "activity", title: "Activity Schedule & Ownership", defaultOpen: true },
  { key: "context", title: "Linked CRM Context", defaultOpen: true },
  { key: "notes", title: "Description & Notes", defaultOpen: false },
];

const ActivitiesPage = () => (
  <CrmWorkspace
    title="Activities"
    description="Track calls, meetings, emails, and follow-up tasks across the sales cycle."
    service={activityService}
    primaryField="Subject"
    searchPlaceholder="Search activities"
    sections={ACTIVITY_SECTIONS}
    filters={[
      { name: "status", label: "Status", type: "select", options: [
        { value: "Pending", label: "Pending" },
        { value: "Completed", label: "Completed" },
      ]},
      { name: "priority", label: "Priority", type: "select", options: [
        { value: "Low", label: "Low" },
        { value: "Medium", label: "Medium" },
        { value: "High", label: "High" },
      ]},
      { name: "assignedTo", label: "Assigned to", type: "select", loadOptions: loadUserOptions },
    ]}
    fields={[
      {
        name: "Type",
        label: "Activity Type",
        section: "activity",
        type: "select",
        required: true,
        options: [
          { value: "Call", label: "Call" },
          { value: "Email", label: "Email" },
          { value: "Meeting", label: "Meeting" },
          { value: "Task", label: "Task" },
        ],
      },
      { name: "Subject", label: "Subject", section: "activity", required: true, placeholder: "Discovery call with client" },
      {
        name: "Status",
        label: "Status",
        section: "activity",
        type: "select",
        defaultValue: "Pending",
        options: [
          { value: "Pending", label: "Pending" },
          { value: "Completed", label: "Completed" },
        ],
      },
      {
        name: "Priority",
        label: "Priority",
        section: "activity",
        type: "select",
        defaultValue: "Medium",
        options: [
          { value: "Low", label: "Low" },
          { value: "Medium", label: "Medium" },
          { value: "High", label: "High" },
        ],
      },
      { name: "DueDate", label: "Due Date", section: "activity", type: "datetime-local" },
      { name: "ReminderAt", label: "Reminder At", section: "activity", type: "datetime-local" },
      { name: "AssignedTo", label: "Assigned To", section: "activity", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedToName" },

      {
        name: "LeadId",
        label: "Lead",
        section: "context",
        type: "select",
        loadOptions: loadLeadOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          ContactId: { source: "ContactId", label: "ContactName" },
        },
      },
      {
        name: "LeadNamePreview",
        label: "Lead Name",
        section: "context",
        placeholder: "Select a lead to view its name",
        readOnly: true,
        submit: false,
        tableHidden: true,
        deriveValue: ({ formData, fieldOptions }) => {
          const selectedLead = (fieldOptions.LeadId || []).find(
            (option) => String(option.value) === String(formData.LeadId || "")
          );
          return selectedLead?.leadName || "";
        },
      },
      {
        name: "LeadStatusPreview",
        label: "Lead Status",
        section: "context",
        placeholder: "Select a lead to view its current status",
        readOnly: true,
        submit: false,
        tableHidden: true,
        deriveValue: ({ formData, fieldOptions }) => {
          const selectedLead = (fieldOptions.LeadId || []).find(
            (option) => String(option.value) === String(formData.LeadId || "")
          );
          return selectedLead?.leadStatus || "";
        },
      },
      { name: "AccountId", label: "Account", section: "context", type: "select", loadOptions: loadAccountOptions, displayKey: "AccountName" },
      {
        name: "ContactId",
        label: "Contact",
        section: "context",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      {
        name: "OpportunityId",
        label: "Opportunity",
        section: "context",
        type: "select",
        loadOptions: loadOpportunityOptions,
        displayKey: "OpportunityName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          ContactId: { source: "ContactId", label: "ContactName" },
        },
      },
      { name: "Description", label: "Description", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true, userVisible: false },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false, userVisible: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false, userVisible: false },
    ]}
  />
);

export default ActivitiesPage;
