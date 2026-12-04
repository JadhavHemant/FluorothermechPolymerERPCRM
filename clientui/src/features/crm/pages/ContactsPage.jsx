import CrmWorkspace from "../components/CrmWorkspace";
import { contactService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadUserOptions,
} from "../services/optionsService";

const CONTACT_SECTIONS = [
  { key: "identity", title: "Contact Identity & Role", defaultOpen: true },
  { key: "channels", title: "Communication Channels", defaultOpen: true },
];

const ContactsPage = () => (
  <CrmWorkspace
    title="Contacts"
    description="Store contact details linked to CRM accounts and companies."
    service={contactService}
    primaryField="FirstName"
    searchPlaceholder="Search contacts"
    sections={CONTACT_SECTIONS}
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
      { name: "accountId", label: "Account", type: "select", loadOptions: loadAccountOptions },
      { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
    ]}
    fields={[
      {
        name: "AccountId",
        label: "Account",
        section: "identity",
        type: "select",
        loadOptions: loadAccountOptions,
        displayKey: "AccountName",
      },
      { name: "FirstName", label: "First Name", section: "identity", placeholder: "Riya" },
      { name: "MiddleName", label: "Middle Name", section: "identity" },
      { name: "LastName", label: "Last Name", section: "identity", placeholder: "Sharma" },
      { name: "Title", label: "Designation / Title", section: "identity", placeholder: "Manager" },
      { name: "Email", label: "Email", section: "channels", type: "email", placeholder: "riya@example.com" },
      { name: "Phone", label: "Phone", section: "channels", placeholder: "9876543210" },
      { name: "AltPhone", label: "Alternate Phone", section: "channels" },
      { name: "LinkedinUrl", label: "LinkedIn URL", section: "channels", placeholder: "https://linkedin.com/in/name" },
      { name: "IsActive", label: "Active", section: "channels", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "channels", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "channels", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default ContactsPage;
