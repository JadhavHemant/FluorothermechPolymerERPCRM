import CrmWorkspace from "../components/CrmWorkspace";
import { quoteService } from "../services/entityServices";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import { CRM_ENDPOINTS } from "../config/endpoints";
import { emitCrmChange } from "../utils/crmSync";
import {
  loadAccountOptions,
  loadContactOptions,
  loadCurrencyOptions,
  loadOpportunityOptions,
} from "../services/optionsService";

const QUOTE_SECTIONS = [
  { key: "reference", title: "Quotation & Customer Reference", defaultOpen: true },
  { key: "pricing", title: "Pricing & Commercial Terms", defaultOpen: true },
  { key: "notes", title: "Terms & Notes", defaultOpen: false },
];

const QuotesPage = () => (
  <CrmWorkspace
    title="Quotes"
    description="Prepare commercial quotations from Opportunities / Pre-Sales and convert accepted offers into Sales Orders or Invoices."
    service={quoteService}
    primaryField="QuoteNumber"
    searchPlaceholder="Search quotes"
    sections={QUOTE_SECTIONS}
    filters={[
      {
        name: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "Draft", label: "Draft" },
          { value: "Sent", label: "Sent" },
          { value: "Accepted", label: "Accepted" },
          { value: "Converted to Order", label: "Converted to Order" },
          { value: "Invoiced", label: "Invoiced" },
          { value: "Rejected", label: "Rejected" },
        ],
      },
    ]}
    rowActions={[
      {
        label: "Accept",
        tone: "success",
        isVisible: (row) => !["Accepted", "Invoiced", "Converted to Order"].includes(row.Status),
        confirmMessage: () => "Mark this quote as accepted?",
        getPayload: () => ({ Status: "Accepted" }),
        successMessage: "Quote marked as accepted",
      },
      {
        label: "Convert to Sales Order",
        tone: "info",
        isVisible: (row) => !row.SalesOrderId && ["Accepted", "Draft", "Sent"].includes(row.Status),
        confirmMessage: () => "Convert this Quotation into a Sales Order and handover for execution?",
        run: async (row) => {
          const response = await quoteService.convertToSalesOrder(row.Id, {});
          return response?.data || response;
        },
        successMessage: "Sales Order created from quotation",
        getSuccessNavigation: ({ isUserPortal }) =>
          isUserPortal ? "/Admin/sales-orders" : "/Admin/sales-orders",
      },
      {
        label: "Convert to Invoice",
        tone: "info",
        isVisible: (row) => row.Status === "Accepted" || row.Status === "Converted to Order",
        confirmMessage: () => "Convert this quote into an invoice?",
        run: async (row) => {
          const response = await axiosInstance.post(
            `${CRM_ENDPOINTS.quotes}/${row.Id}/convert-to-invoice`,
            {}
          );
          emitCrmChange({ entity: "quotes", action: "update", id: row.Id });
          emitCrmChange({ entity: "invoices", action: "create", record: response.data?.data?.invoice });
          return response.data?.data;
        },
        successMessage: "Invoice created from quote",
        getSuccessNavigation: ({ updatedRecord, isUserPortal }) => {
          const invoiceId = Number(updatedRecord?.invoice?.Id || 0);
          if (!invoiceId) {
            return null;
          }
          return `${isUserPortal ? "/user/invoices" : "/Admin/Invoices"}?openId=${invoiceId}`;
        },
      },
    ]}
    fields={[
      { name: "QuoteNumber", label: "Quote Number", section: "reference", placeholder: "Auto-generated (Q-YYYYMM-#####)" },
      { name: "AccountId", label: "Account", section: "reference", type: "select", loadOptions: loadAccountOptions, displayKey: "AccountName" },
      {
        name: "ContactId",
        label: "Contact",
        section: "reference",
        type: "select",
        loadOptions: loadContactOptions,
        displayKey: "ContactName",
        dependsOn: "AccountId",
        requiresParent: false,
      },
      {
        name: "OpportunityId",
        label: "Opportunity",
        section: "reference",
        type: "select",
        loadOptions: loadOpportunityOptions,
        displayKey: "OpportunityName",
        dependsOn: "AccountId",
        requiresParent: false,
        autoFillFields: {
          AccountId: { source: "AccountId", label: "AccountName" },
          ContactId: { source: "ContactId", label: "ContactName" },
          Subtotal: { source: "BudgetAmount" },
          TotalAmount: { source: "BudgetAmount" },
        },
      },
      { name: "PresaleNumber", label: "Linked Pre-Sales #", section: "reference", readOnly: true, submit: false },
      { name: "ValidTillDate", label: "Valid Till", section: "reference", type: "date" },
      {
        name: "Status",
        label: "Status",
        section: "reference",
        type: "select",
        defaultValue: "Draft",
        options: [
          { value: "Draft", label: "Draft" },
          { value: "Sent", label: "Sent" },
          { value: "Accepted", label: "Accepted" },
          { value: "Converted to Order", label: "Converted to Order" },
          { value: "Invoiced", label: "Invoiced" },
          { value: "Rejected", label: "Rejected" },
        ],
      },
      {
        name: "CurrencyId",
        label: "Currency",
        section: "pricing",
        type: "select",
        loadOptions: loadCurrencyOptions,
        displayKey: "CurrencyName",
        autoFillFields: { CurrencyCode: { source: "Code" } },
      },
      { name: "CurrencyCode", label: "Currency Code", section: "pricing", placeholder: "INR / USD" },
      { name: "Subtotal", label: "Subtotal", section: "pricing", type: "number", placeholder: "100000" },
      { name: "DiscountAmount", label: "Discount", section: "pricing", type: "number", placeholder: "5000" },
      { name: "TaxAmount", label: "Tax", section: "pricing", type: "number", placeholder: "18000" },
      { name: "TotalAmount", label: "Total Amount", section: "pricing", type: "number", placeholder: "113000" },
      { name: "DeliveryTimeline", label: "Delivery Timeline", section: "pricing", placeholder: "4-6 Weeks" },
      { name: "PaymentTerms", label: "Payment Terms", section: "pricing", placeholder: "Net 30" },
      { name: "TermsAndConditions", label: "Terms & Conditions", section: "notes", type: "textarea", fullWidth: true },
      { name: "Notes", label: "Commercial Notes", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default QuotesPage;
