import React, { useEffect, useState, useCallback, useRef } from "react";
import axiosInstance from "../utils/axiosInstance";
import SmartSelect from "../utils/SmartSelect";
import { ERP } from "../../Endpoint/Endpoint";
import TitleBar from "../../TitleBar";
import toast from "react-hot-toast";
import { usePermission } from "../../../utils/permissions";
import {
  confirmDiscardChanges,
  focusFirstInvalidField,
  formatPhoneValue,
  hasUnsavedFormChanges,
  isEmptyValue,
  isValidEmail,
  isValidNumber,
  isValidPhone,
} from "../../../utils/formValidation";

const ERPModulePage = ({ moduleType = "departments", title = "ERP Module", icon }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formFields, setFormFields] = useState({});
  const [formSnapshot, setFormSnapshot] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [smartFieldValues, setSmartFieldValues] = useState({});
  const modalRef = useRef(null);
  const limit = 20;
  const { can } = usePermission();
  const erpPermMap = {
    "purchase-requisitions": "purchaseRequisitions",
    "purchase-returns": "purchaseReturns",
    "sales-quotations": "salesQuotations",
    "delivery-challans": "deliveryChallans",
    "sales-returns": "salesReturns",
    "production-orders": "productionOrders",
  };
  const erpPermKey = erpPermMap[moduleType] || moduleType || "erp";
  const canCreate = can(erpPermKey, "create");
  const canEdit = can(erpPermKey, "edit");
  const canDelete = can(erpPermKey, "delete");

  const getEndpoint = useCallback(() => {
    const endpoints = {
      departments: ERP.DEPARTMENTS,
      designations: ERP.DESIGNATIONS,
      employees: ERP.EMPLOYEES,
      "purchase-requisitions": ERP.PURCHASE_REQUISITIONS,
      "purchase-returns": ERP.PURCHASE_RETURNS,
      "sales-quotations": ERP.SALES_QUOTATIONS,
      "delivery-challans": ERP.DELIVERY_CHALLANS,
      "sales-returns": ERP.SALES_RETURNS,
      bom: ERP.BOM,
      "production-orders": ERP.PRODUCTION_ORDERS,
      expenses: ERP.EXPENSES,
      approvals: ERP.APPROVALS,
      racks: ERP.RACKS,
      bins: ERP.BINS,
    };
    return endpoints[moduleType];
  }, [moduleType]);

  const getFieldConfig = useCallback(() => {
    const configs = {
      departments: [
        { key: "Name", label: "Department Name", type: "text", required: true },
        { key: "Code", label: "Code", type: "text" },
        { key: "Description", label: "Description", type: "textarea" },
      ],
      designations: [
        { key: "Name", label: "Designation Name", type: "text", required: true },
        { key: "Code", label: "Code", type: "text" },
        { key: "Description", label: "Description", type: "textarea" },
      ],
      employees: [
        { key: "EmployeeCode", label: "Employee Code", type: "text", required: true },
        { key: "FirstName", label: "First Name", type: "text", required: true },
        { key: "LastName", label: "Last Name", type: "text", required: true },
        { key: "Email", label: "Email", type: "email" },
        { key: "Phone", label: "Phone", type: "text" },
        { key: "Gender", label: "Gender", type: "select", options: ["Male", "Female", "Other"] },
        { key: "DateOfJoining", label: "Date of Joining", type: "date" },
        { key: "BasicSalary", label: "Basic Salary", type: "number" },
      ],
      "purchase-requisitions": [
        { key: "Priority", label: "Priority", type: "select", options: ["Low", "Medium", "High", "Urgent"] },
        { key: "RequiredByDate", label: "Required By", type: "date" },
        { key: "Remarks", label: "Remarks", type: "textarea" },
      ],
      "purchase-returns": [
        { key: "ReturnDate", label: "Return Date", type: "date" },
        { key: "Reason", label: "Reason", type: "textarea" },
      ],
      "sales-quotations": [
        { key: "ValidUntil", label: "Valid Until", type: "date" },
        { key: "Terms", label: "Terms & Conditions", type: "textarea" },
        { key: "Notes", label: "Notes", type: "textarea" },
      ],
      "delivery-challans": [
        { key: "DeliveryDate", label: "Delivery Date", type: "date" },
        { key: "VehicleNumber", label: "Vehicle Number", type: "text" },
        { key: "DriverName", label: "Driver Name", type: "text" },
        { key: "DriverPhone", label: "Driver Phone", type: "text" },
        { key: "ShippingAddress", label: "Shipping Address", type: "textarea" },
        { key: "Notes", label: "Notes", type: "textarea" },
      ],
      "sales-returns": [
        { key: "ReturnDate", label: "Return Date", type: "date" },
        { key: "Reason", label: "Reason", type: "textarea" },
      ],
      bom: [
        { key: "BOMCode", label: "BOM Code", type: "text" },
        { key: "ProductName", label: "Product Name", type: "text" },
        { key: "Version", label: "Version", type: "text" },
        { key: "Quantity", label: "Quantity", type: "number" },
        { key: "Description", label: "Description", type: "textarea" },
      ],
      "production-orders": [
        { key: "OrderNumber", label: "Order Number", type: "text" },
        { key: "PlannedQuantity", label: "Planned Quantity", type: "number", required: true },
        { key: "Priority", label: "Priority", type: "select", options: ["Low", "Medium", "High"] },
        { key: "PlannedStartDate", label: "Planned Start Date", type: "date" },
        { key: "PlannedEndDate", label: "Planned End Date", type: "date" },
        { key: "Remarks", label: "Remarks", type: "textarea" },
      ],
      expenses: [
        { key: "Category", label: "Category", type: "text" },
        { key: "Description", label: "Description", type: "textarea" },
        { key: "Amount", label: "Amount", type: "number", required: true },
        { key: "TaxAmount", label: "Tax Amount", type: "number" },
        { key: "ExpenseDate", label: "Expense Date", type: "date" },
        { key: "PaymentMode", label: "Payment Mode", type: "select", options: ["Cash", "Bank Transfer", "Credit Card", "UPI", "Cheque"] },
        { key: "Notes", label: "Notes", type: "textarea" },
      ],
      approvals: [],
      racks: [
        { key: "RackNumber", label: "Rack Number", type: "text", required: true },
        { key: "Name", label: "Name", type: "text" },
        { key: "Description", label: "Description", type: "text" },
        { key: "Capacity", label: "Capacity", type: "number" },
      ],
      bins: [
        { key: "BinNumber", label: "Bin Number", type: "text", required: true },
        { key: "Name", label: "Name", type: "text" },
        { key: "ShelfNumber", label: "Shelf Number", type: "text" },
        { key: "Description", label: "Description", type: "text" },
        { key: "MaxCapacity", label: "Max Capacity", type: "number" },
      ],
    };
    return configs[moduleType] || [];
  }, [moduleType]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = getEndpoint();
      if (!endpoint) return;
      const params = { limit, offset: (page - 1) * limit, search };
      if (statusFilter) params.status = statusFilter;
      const url = endpoint.GET_ALL ? (typeof endpoint.GET_ALL === 'function' ? endpoint.GET_ALL(params) : endpoint.BASE) : endpoint.BASE;
      const response = await axiosInstance.get(url);
      setData(response.data?.data || []);
      setTotal(response.data?.total || 0);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [moduleType, page, search, statusFilter, getEndpoint]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreate = async (payload) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const endpoint = getEndpoint();
      if (editingItem?.Id) {
        const updateUrl = endpoint.UPDATE ? endpoint.UPDATE(editingItem.Id) : `${endpoint.BASE}/${editingItem.Id}`;
        await axiosInstance.put(updateUrl, payload);
        toast.success(`${title} updated successfully`);
      } else {
        await axiosInstance.post(endpoint.CREATE || endpoint.BASE, payload);
        toast.success(`${title} created successfully`);
      }
      setShowForm(false);
      setFormErrors({});
      fetchData();
    } catch (error) {
      console.error("Failed to save:", error);
      toast.error(error.response?.data?.message || `Failed to save ${title}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this item?")) return;
    try {
      const endpoint = getEndpoint();
      await axiosInstance.delete(endpoint.DELETE(id));
      fetchData();
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      const endpoint = getEndpoint();
      const url = endpoint.UPDATE_STATUS
        ? endpoint.UPDATE_STATUS(id)
        : (endpoint.PROCESS ? endpoint.PROCESS(id) : `${endpoint.BASE}/${id}/status`);
      await axiosInstance.put(url, { Status: status });
      fetchData();
    } catch (error) {
      console.error("Failed to update status:", error);
    }
  };

  const columns = {
    departments: [
      { key: "Name", label: "Name" },
      { key: "Code", label: "Code" },
      { key: "Description", label: "Description" },
      { key: "EmployeeCount", label: "Employees" },
      { key: "IsActive", label: "Status", type: "badge" },
    ],
    designations: [
      { key: "Name", label: "Name" },
      { key: "Code", label: "Code" },
      { key: "DepartmentName", label: "Department" },
      { key: "IsActive", label: "Status", type: "badge" },
    ],
    employees: [
      { key: "EmployeeCode", label: "Code" },
      { key: "FirstName", label: "First Name" },
      { key: "LastName", label: "Last Name" },
      { key: "Email", label: "Email" },
      { key: "Phone", label: "Phone" },
      { key: "DepartmentName", label: "Department" },
      { key: "DesignationName", label: "Designation" },
      { key: "IsActive", label: "Status", type: "badge" },
    ],
    "purchase-requisitions": [
      { key: "RequisitionNumber", label: "Number" },
      { key: "Priority", label: "Priority", type: "badge" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "RequiredByDate", label: "Required By" },
      { key: "CreatedAt", label: "Created", type: "date" },
    ],
    "purchase-returns": [
      { key: "ReturnNumber", label: "Number" },
      { key: "SupplierName", label: "Supplier" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "ReturnDate", label: "Return Date", type: "date" },
      { key: "GrandTotal", label: "Amount", type: "currency" },
    ],
    "sales-quotations": [
      { key: "QuotationNumber", label: "Number" },
      { key: "CustomerName", label: "Customer" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "GrandTotal", label: "Amount", type: "currency" },
      { key: "ValidUntil", label: "Valid Until", type: "date" },
    ],
    "delivery-challans": [
      { key: "ChallanNumber", label: "Number" },
      { key: "CustomerName", label: "Customer" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "DeliveryDate", label: "Delivery Date", type: "date" },
      { key: "TotalItems", label: "Items" },
    ],
    "sales-returns": [
      { key: "ReturnNumber", label: "Number" },
      { key: "CustomerName", label: "Customer" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "ReturnDate", label: "Return Date", type: "date" },
      { key: "GrandTotal", label: "Amount", type: "currency" },
    ],
    bom: [
      { key: "BOMCode", label: "Code" },
      { key: "ProductName", label: "Product" },
      { key: "Version", label: "Version" },
      { key: "Quantity", label: "Qty" },
      { key: "IsActive", label: "Status", type: "badge" },
    ],
    "production-orders": [
      { key: "OrderNumber", label: "Order #" },
      { key: "ProductName", label: "Product" },
      { key: "PlannedQuantity", label: "Planned" },
      { key: "ProducedQuantity", label: "Produced" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "Priority", label: "Priority", type: "badge" },
    ],
    expenses: [
      { key: "ExpenseNumber", label: "Number" },
      { key: "Category", label: "Category" },
      { key: "TotalAmount", label: "Amount", type: "currency" },
      { key: "PaymentMode", label: "Payment" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "ExpenseDate", label: "Date", type: "date" },
    ],
    approvals: [
      { key: "WorkflowName", label: "Workflow" },
      { key: "ModuleType", label: "Module" },
      { key: "RequestedByName", label: "Requested By" },
      { key: "Status", label: "Status", type: "badge" },
      { key: "Priority", label: "Priority", type: "badge" },
      { key: "CreatedAt", label: "Date", type: "date" },
    ],
    racks: [
      { key: "RackNumber", label: "Rack #" },
      { key: "Name", label: "Name" },
      { key: "WarehouseName", label: "Warehouse" },
      { key: "Capacity", label: "Capacity" },
    ],
    bins: [
      { key: "BinNumber", label: "Bin #" },
      { key: "ShelfNumber", label: "Shelf" },
      { key: "WarehouseName", label: "Warehouse" },
      { key: "RackNumber", label: "Rack" },
      { key: "MaxCapacity", label: "Capacity" },
    ],
  };

  const getBadgeColor = (value) => {
    const colors = {
      "Draft": "bg-gray-100 text-gray-800",
      "Pending": "bg-yellow-100 text-yellow-800",
      "Approved": "bg-green-100 text-green-800",
      "Rejected": "bg-red-100 text-red-800",
      "Active": "bg-green-100 text-green-800",
      "In Progress": "bg-blue-100 text-blue-800",
      "Completed": "bg-green-100 text-green-800",
      "Cancelled": "bg-red-100 text-red-800",
      "Delivered": "bg-green-100 text-green-800",
      "Processing": "bg-blue-100 text-blue-800",
      "Planned": "bg-purple-100 text-purple-800",
      "Low": "bg-gray-100 text-gray-800",
      "Medium": "bg-yellow-100 text-yellow-800",
      "High": "bg-orange-100 text-orange-800",
      "Urgent": "bg-red-100 text-red-800",
    };
    return colors[value] || "bg-gray-100 text-gray-800";
  };

  const cols = columns[moduleType] || [];
  const fieldConfig = getFieldConfig();
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="w-full p-3 sm:p-4">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{icon} {title}</h1>
          <p className="text-sm text-gray-500 mt-1">{total} total records</p>
        </div>
        {moduleType !== "approvals" && canCreate && (
          <button
            onClick={() => {
              setEditingItem(null);
              setFormFields({});
              setFormSnapshot({});
              setSmartFieldValues({});
              setFormErrors({});
              setShowForm(true);
            }}
            className="btn-brand-primary text-white px-4 py-2.5 rounded-lg text-xs font-semibold transition"
          >
            + Add New
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 mb-4 flex gap-4 flex-wrap">
        <input
          type="text"
          placeholder="Search..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
        />
        {moduleType !== "approvals" && (
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
          >
            <option value="">All Status</option>
            <option value="Draft">Draft</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No records found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                  {cols.map((col) => (
                    <th key={col.key} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{col.label}</th>
                  ))}
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.map((item, index) => (
                  <tr key={item.Id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-500">{(page - 1) * limit + index + 1}</td>
                    {cols.map((col) => (
                      <td key={col.key} className="px-4 py-3 text-sm">
                        {col.type === "badge" ? (
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getBadgeColor(item[col.key])}`}>
                            {item[col.key] || '-'}
                          </span>
                        ) : col.type === "date" ? (
                          <span className="text-gray-600">{item[col.key] ? new Date(item[col.key]).toLocaleDateString() : '-'}</span>
                        ) : col.type === "currency" ? (
                          <span className="font-medium">₹{Number(item[col.key] || 0).toLocaleString()}</span>
                        ) : col.key === "IsActive" ? (
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${item[col.key] ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {item[col.key] ? 'Active' : 'Inactive'}
                          </span>
                        ) : (
                          <span className="text-gray-900">{item[col.key] || '-'}</span>
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-sm text-right">
                      <div className="flex gap-1 justify-end">
                        {moduleType === "approvals" && canEdit && item.Status === "Pending" && (
                          <>
                            <button onClick={() => handleStatusUpdate(item.Id, "Approved")} className="text-green-600 hover:text-green-800 text-xs font-medium px-2 py-1 rounded bg-green-50">Approve</button>
                            <button onClick={() => handleStatusUpdate(item.Id, "Rejected")} className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1 rounded bg-red-50">Reject</button>
                          </>
                        )}
                        {moduleType !== "approvals" && canDelete && (
                          <button onClick={() => handleDelete(item.Id)} className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1 rounded bg-red-50">Delete</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center px-4 py-3 border-t">
            <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 border rounded text-sm disabled:opacity-50">Prev</button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1 border rounded text-sm disabled:opacity-50">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div
            ref={modalRef}
            className="erp-animate-modal flex w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white dark:bg-slate-900 shadow-2xl max-h-[90vh] erp-form-scope"
          >
            <TitleBar
              title={editingItem ? `Edit ${title}` : `New ${title}`}
              onClose={() => {
                if (!submitting && hasUnsavedFormChanges(formSnapshot, { ...formFields, ...smartFieldValues })) {
                  if (!confirmDiscardChanges(true)) return;
                }
                setShowForm(false);
              }}
            />
            <div className="p-5 overflow-y-auto space-y-4">
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const merged = { ...formFields, ...smartFieldValues };
                  const cleanPayload = {};
                  Object.entries(merged).forEach(([k, v]) => {
                    if (!isEmptyValue(v)) cleanPayload[k] = v;
                  });
                  const errors = {};
                  fieldConfig.forEach((field) => {
                    const val = cleanPayload[field.key];
                    if (field.required && isEmptyValue(val)) {
                      errors[field.key] = `${field.label} is required`;
                      return;
                    }
                    if (isEmptyValue(val)) return;
                    const lk = String(field.key || "").toLowerCase();
                    if ((field.type === "email" || lk.includes("email")) && !isValidEmail(val)) {
                      errors[field.key] = `Enter a valid ${field.label.toLowerCase()}`;
                    } else if ((field.type === "tel" || lk.includes("phone")) && !isValidPhone(val)) {
                      errors[field.key] = `Enter a valid ${field.label.toLowerCase()} (7–15 digits)`;
                    } else if (field.type === "number" && !isValidNumber(val, { min: 0 })) {
                      errors[field.key] = `Enter a valid ${field.label.toLowerCase()}`;
                    }
                  });
                  setFormErrors(errors);
                  if (Object.keys(errors).length > 0) {
                    focusFirstInvalidField(modalRef, errors);
                    toast.error("Please fix the highlighted validation errors");
                    return;
                  }
                  handleCreate(cleanPayload);
                }}
              >
                  <div className="erp-form-grid">
                    {fieldConfig.map((field) => {
                      const hasError = Boolean(formErrors[field.key]);
                      const lk = String(field.key || "").toLowerCase();
                      return (
                        <div
                          key={field.key}
                          data-field={field.key}
                          className={field.type === "textarea" ? "erp-form-grid-full col-span-full" : ""}
                        >
                          <label className="erp-form-label">{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
                          {field.type === "textarea" ? (
                            <textarea
                              name={field.key}
                              aria-invalid={hasError}
                              value={formFields[field.key] ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormFields((prev) => ({ ...prev, [field.key]: val }));
                                if (formErrors[field.key]) setFormErrors((prev) => ({ ...prev, [field.key]: "" }));
                              }}
                              className={`w-full border rounded-md px-2.5 py-1.5 text-[12.5px] focus:ring-2 focus:ring-indigo-400/30 ${
                                hasError ? "border-red-500 ring-2 ring-red-400/40" : "border-slate-200"
                              }`}
                              rows={2}
                            />
                          ) : field.type === "select" ? (
                            <SmartSelect
                              value={smartFieldValues[field.key] ?? ""}
                              onChange={(value) => {
                                setSmartFieldValues((previous) => ({
                                  ...previous,
                                  [field.key]: value,
                                }));
                                if (formErrors[field.key]) setFormErrors((prev) => ({ ...prev, [field.key]: "" }));
                              }}
                              options={field.options || []}
                              loadOptions={field.loadOptions}
                              label={field.label}
                              placeholder={`Select ${field.label}`}
                              required={Boolean(field.required)}
                              cacheKey={`erp:${moduleType}:${field.key}`}
                              className={hasError ? "rounded-md ring-2 ring-red-500" : ""}
                            />
                          ) : (
                            <input
                              type={field.type}
                              name={field.key}
                              aria-invalid={hasError}
                              value={formFields[field.key] ?? ""}
                              onChange={(e) => {
                                const val = lk.includes("phone") ? formatPhoneValue(e.target.value) : e.target.value;
                                setFormFields((prev) => ({ ...prev, [field.key]: val }));
                                if (formErrors[field.key]) setFormErrors((prev) => ({ ...prev, [field.key]: "" }));
                              }}
                              className={`h-[26px] min-h-[26px] w-full border rounded-md px-2.5 py-0.5 text-[12.5px] focus:ring-2 focus:ring-indigo-400/30 ${
                                hasError ? "border-red-500 ring-2 ring-red-400/40" : "border-slate-200"
                              }`}
                            />
                          )}
                          {hasError && (
                            <p className="erp-animate-error mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                              {formErrors[field.key]}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="erp-form-footer">
                    <button
                      type="button"
                      onClick={() => {
                        setFormFields(formSnapshot);
                        setSmartFieldValues({});
                        setFormErrors({});
                      }}
                      disabled={submitting}
                      className="btn-brand-soft disabled:opacity-50"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!submitting && hasUnsavedFormChanges(formSnapshot, { ...formFields, ...smartFieldValues })) {
                          if (!confirmDiscardChanges(true)) return;
                        }
                        setShowForm(false);
                      }}
                      disabled={submitting}
                      className="btn-brand-soft disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-brand-primary text-white disabled:opacity-50 flex items-center gap-2"
                    >
                      {submitting && <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                      {submitting ? "Saving..." : editingItem ? "Update" : "Save"}
                    </button>
                  </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ERPModulePage;