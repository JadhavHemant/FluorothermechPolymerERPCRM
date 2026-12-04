import InventoryWorkspace from "../../components/InventoryWorkspace";
import axiosInstance from "../../../../Components/AdminSite/utils/axiosInstance";
import { ERP, PRODUCTS } from "../../../../Components/Endpoint/Endpoint";
import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline";

const loadProducts = async () => {
  const res = await axiosInstance.get(PRODUCTS.GET_ALL(100, 0));
  return (res.data?.data || []).map((p) => ({
    value: p.Id,
    label: p.ProductName || p.Name || `Product #${p.Id}`,
  }));
};

const columns = [
  { key: "ProductionOrderNumber", label: "Order #" },
  { key: "ProductId", label: "Product ID" },
  { key: "Quantity", label: "Quantity" },
  { key: "StartDate", label: "Start Date", type: "date" },
  { key: "EndDate", label: "End Date", type: "date" },
  { key: "Status", label: "Status", type: "badge" },
];

const fieldConfig = [
  { key: "ProductionOrderNumber", label: "Order Number", type: "text" },
  { key: "ProductId", label: "Product", type: "select", required: true, loadOptions: loadProducts },
  { key: "Quantity", label: "Quantity", type: "number", required: true },
  { key: "StartDate", label: "Start Date", type: "date" },
  { key: "EndDate", label: "End Date", type: "date" },
  { key: "Status", label: "Status", type: "select", options: ["Pending", "Planned", "In Progress", "Completed", "On Hold", "Cancelled"] },
  { key: "Remarks", label: "Remarks", type: "textarea" },
];

const statusOptions = ["Pending", "Planned", "In Progress", "Completed", "On Hold", "Cancelled"];

export default function ProductionOrdersPage() {
  return (
    <InventoryWorkspace
      title="Production Orders"
      description="Manage production orders and track manufacturing progress"
      icon={WrenchScrewdriverIcon}
      endpoint={ERP.PRODUCTION_ORDERS}
      columns={columns}
      fieldConfig={fieldConfig}
      statusOptions={statusOptions}
    />
  );
}
