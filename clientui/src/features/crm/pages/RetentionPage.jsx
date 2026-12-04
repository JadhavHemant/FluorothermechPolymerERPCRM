import CrmWorkspace from "../components/CrmWorkspace";
import { retentionService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadContactOptions,
  loadOpportunityOptions,
  loadUserOptions,
} from "../services/optionsService";

const RETENTION_SECTIONS = [
  { key: "retention", title: "Account & Retention Plan", defaultOpen: true },
  { key: "notes", title: "Notes & Status Flags", defaultOpen: false },
];

const RetentionPage = () => (
  <CrmWorkspace
    title="Retentions"
    description="Manage renewals, upsell opportunities, and customer retention follow-ups."
    service={retentionService}
    primaryField="Type"
    searchPlaceholder="Search retention records"
    sections={RETENTION_SECTIONS}
    filters={[
      { name: "status", label: "Status", type: "select", options: [
        { value: "Planned", label: "Planned" },
        { value: "In Progress", label: "In Progress" },
        { value: "Completed", label: "Completed" },
      ]},
      { name: "assignedTo", label: "Assigned to", type: "select", loadOptions: loadUserOptions },
    ]}
    fields={[
      { name: "AccountId", label: "Account", section: "retention", type: "select", loadOptions: loadAccountOptions, displayKey: "AccountName" },
      {
        name: "ContactId",
        label: "Contact",
        section: "retention",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      {
        name: "OpportunityId",
        label: "Opportunity",
        section: "retention",
        type: "select",
        loadOptions: loadOpportunityOptions,
        displayKey: "OpportunityName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      { name: "Type", label: "Retention Type", section: "retention", required: true, placeholder: "Renewal / Upsell / Cross-sell" },
      { name: "Status", label: "Status", section: "retention", type: "select", options: [
        { value: "Planned", label: "Planned" },
        { value: "In Progress", label: "In Progress" },
        { value: "Completed", label: "Completed" },
      ]},
      { name: "AssignedTo", label: "Assigned To", section: "retention", type: "select", loadOptions: loadUserOptions },
      { name: "NextActionDate", label: "Next Action Date", section: "retention", type: "date" },
      { name: "ReminderDate", label: "Reminder Date", section: "retention", type: "date" },
      { name: "Notes", label: "Notes", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default RetentionPage;
