import CrmWorkspace from "../components/CrmWorkspace";
import { paymentService } from "../services/entityServices";
import { loadInvoiceOptions } from "../services/optionsService";

const PAYMENT_SECTIONS = [
  { key: "payment", title: "Payment Collection Details", defaultOpen: true },
  { key: "notes", title: "Notes & Flags", defaultOpen: false },
];

const PaymentsPage = () => (
  <CrmWorkspace
    title="Payments"
    description="Track payment collections and their status against invoices."
    service={paymentService}
    primaryField="ReferenceNumber"
    searchPlaceholder="Search payments"
    sections={PAYMENT_SECTIONS}
    filters={[
      { name: "status", label: "Status", type: "select", options: [
        { value: "Pending", label: "Pending" },
        { value: "Received", label: "Received" },
        { value: "Failed", label: "Failed" },
      ]},
    ]}
    fields={[
      { name: "InvoiceId", label: "Invoice", section: "payment", type: "select", loadOptions: loadInvoiceOptions },
      { name: "Amount", label: "Amount", section: "payment", type: "number", required: true },
      { name: "PaymentDate", label: "Payment Date", section: "payment", type: "date" },
      { name: "PaymentMethod", label: "Payment Method", section: "payment", placeholder: "Razorpay / Bank / UPI" },
      { name: "ReferenceNumber", label: "Reference Number", section: "payment", placeholder: "TXN12345" },
      { name: "Status", label: "Status", section: "payment", type: "select", options: [
        { value: "Pending", label: "Pending" },
        { value: "Received", label: "Received" },
        { value: "Failed", label: "Failed" },
      ]},
      { name: "Notes", label: "Notes", section: "notes", type: "textarea", fullWidth: true },
      { name: "IsActive", label: "Active", section: "notes", type: "checkbox", defaultValue: true },
      { name: "IsDeleted", label: "Deleted", section: "notes", type: "checkbox", defaultValue: false },
      { name: "Flag", label: "Flagged", section: "notes", type: "checkbox", defaultValue: false },
    ]}
  />
);

export default PaymentsPage;
