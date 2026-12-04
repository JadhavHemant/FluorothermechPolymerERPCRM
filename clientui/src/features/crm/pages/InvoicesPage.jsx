import CrmWorkspace from "../components/CrmWorkspace";
import { invoiceService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadOpportunityOptions,
  loadQuoteOptions,
} from "../services/optionsService";

const INVOICE_SECTIONS = [
  { key: "billing", title: "Invoice Reference & Account", defaultOpen: true },
  { key: "amounts", title: "Billing Amounts & Dates", defaultOpen: true },
  { key: "notes", title: "Notes & Flags", defaultOpen: false },
];

const InvoicesPage = () => (
  <CrmWorkspace
    title="Invoices"
    description="Generate invoices from accepted quotes and follow billing and payment status."
    service={invoiceService}
    primaryField="InvoiceNumber"
    searchPlaceholder="Search invoices"
    sections={INVOICE_SECTIONS}
    filters={[
      { name: "paymentStatus", label: "Payment status", type: "select", options: [
        { value: "Pending", label: "Pending" },
        { value: "Paid", label: "Paid" },
        { value: "Partial", label: "Partial" },
        { value: "Overdue", label: "Overdue" },
      ]},
    ]}
    fields={[
      { name: "InvoiceNumber", label: "Invoice Number", section: "billing", required: true, placeholder: "INV-2026-0001" },
      { name: "AccountId", label: "Account", section: "billing", type: "select", loadOptions: loadAccountOptions, displayKey: "AccountName" },
      {
        name: "OpportunityId",
        label: "Opportunity",
        section: "billing",
        type: "select",
        loadOptions: loadOpportunityOptions,
        displayKey: "OpportunityName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: { AccountId: { source: "AccountId", label: "AccountName" } },
      },
      {
        name: "QuoteId",
        label: "Quote",
        section: "billing",
        type: "select",
        loadOptions: loadQuoteOptions,
        displayKey: "QuoteNumber",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          OpportunityId: { source: "OpportunityId", label: "OpportunityName" },
        },
      },
      { name: "Subtotal", label: "Subtotal", section: "amounts", type: "number" },
      { name: "TaxAmount", label: "Tax", section: "amounts", type: "number" },
      { name: "TotalAmount", label: "Total Amount", section: "amounts", type: "number" },
      { name: "PaymentStatus", label: "Payment Status", section: "amounts", type: "select", options: [
        { value: "Pending", label: "Pending" },
        { value: "Paid", label: "Paid" },
        { value: "Partial", label: "Partial" },
        { value: "Overdue", label: "Overdue" },
      ]},
      { name: "PaymentMethod", label: "Payment Method", section: "amounts", placeholder: "UPI / Bank / Card" },
      { name: "DueDate", label: "Due Date", section: "amounts", type: "date" },
      { name: "GeneratedDate", label: "Generated Date", section: "amounts", type: "date" },
      { name: "Notes", label: "Notes", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default InvoicesPage;
