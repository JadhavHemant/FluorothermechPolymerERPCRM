import CrmWorkspace from "../components/CrmWorkspace";
import { accountService } from "../services/entityServices";
import {
  loadIndustryOptions,
  loadUserOptions,
} from "../services/optionsService";

const ACCOUNT_SECTIONS = [
  { key: "profile", title: "Account Profile", defaultOpen: true },
  { key: "addresses", title: "Billing, Shipping & Notes", defaultOpen: true },
];

const AccountsPage = () => (
  <CrmWorkspace
    title="Accounts"
    description="Maintain customer and partner accounts with complete billing, shipping, and contact information."
    service={accountService}
    primaryField="Name"
    searchPlaceholder="Search accounts"
    sections={ACCOUNT_SECTIONS}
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
      { name: "industryId", label: "Industry", type: "select", loadOptions: loadIndustryOptions },
      { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
    ]}
    fields={[
      { name: "Name", label: "Account Name", section: "profile", placeholder: "Acme Corp", required: true },
      {
        name: "AccountType",
        label: "Account Type",
        section: "profile",
        type: "select",
        options: [
          { value: "Customer", label: "Customer" },
          { value: "Prospect", label: "Prospect" },
          { value: "Partner", label: "Partner" },
          { value: "Vendor", label: "Vendor" },
        ],
      },
      {
        name: "IndustryId",
        label: "Industry",
        section: "profile",
        type: "select",
        loadOptions: loadIndustryOptions,
        displayKey: "IndustryName",
      },
      { name: "Website", label: "Website", section: "profile", placeholder: "https://acme.com" },
      { name: "Email", label: "Email", section: "profile", type: "email", placeholder: "info@acme.com" },
      { name: "Phone", label: "Phone", section: "profile", placeholder: "+91 98765 00000" },
      { name: "AnnualRevenue", label: "Annual Revenue", section: "profile", type: "number", placeholder: "1000000" },
      { name: "EmployeeCount", label: "Employee Count", section: "profile", type: "number", placeholder: "50" },
      { name: "AccountOwnerId", label: "Account Owner", section: "profile", type: "select", loadOptions: loadUserOptions },
      { name: "BillingAddress", label: "Billing Address", section: "addresses", type: "textarea", rows: 2, fullWidth: true },
      { name: "ShippingAddress", label: "Shipping Address", section: "addresses", type: "textarea", rows: 2, fullWidth: true },
      { name: "Description", label: "Description", section: "addresses", type: "textarea", rows: 2, fullWidth: true },
      { name: "IsActive", label: "Active", section: "addresses", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "addresses", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "addresses", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default AccountsPage;
