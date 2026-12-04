import React, { useEffect, useState, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import SmartSelect from "../../../Components/AdminSite/utils/SmartSelect";
import toast, { Toaster } from "react-hot-toast";
import TitleBar from "../../../Components/TitleBar";
import { usePermission } from "../../../utils/permissions";
import { AcademicCapIcon } from "@heroicons/react/24/outline";
import { useTrainingTour } from "../../../context/TrainingTourContext";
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

/**
 * Generic Inventory Workspace component for ERP sub-modules
 * (Finance, Sales, Production, Approvals, etc.)
 */
const InventoryWorkspace = ({
  title,
  description,
  icon: Icon,
  endpoint,
  columns,
  fieldConfig,
  statusOptions,
  enableCreate = true,
  enableStatusUpdate = true,
  enableDelete = true,
  enableApproveReject = false,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [smartFieldValues, setSmartFieldValues] = useState({});
  const [formValues, setFormValues] = useState({});
  const [formSnapshot, setFormSnapshot] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [selectedItems, setSelectedItems] = useState([]);
  const modalRef = useRef(null);
  const limit = 20;
  const location = useLocation();
  const { can } = usePermission();
  const { startCurrentPageGuide } = useTrainingTour();

  const resolveInventoryPermKey = () => {
    const p = location.pathname.toLowerCase();
    if (p.includes("purchase-returns") || p.includes("purchasereturns")) return "purchaseReturns";
    if (p.includes("purchase-requisitions") || p.includes("purchaserequisitions")) return "purchaseRequisitions";
    if (p.includes("sales-quotations") || p.includes("salesquotations")) return "salesQuotations";
    if (p.includes("delivery-challans") || p.includes("deliverychallans")) return "deliveryChallans";
    if (p.includes("sales-returns") || p.includes("salesreturns")) return "salesReturns";
    if (p.includes("productionorders") || p.includes("production-orders")) return "productionOrders";
    if (p.includes("/bom")) return "bom";
    if (p.includes("expenses")) return "expenses";
    if (p.includes("approvals")) return "approvals";
    if (p.includes("journal")) return "accounting";
    if (p.includes("wms") || p.includes("cycle") || p.includes("picking") || p.includes("putaway")) return "wms";
    return "erp";
  };
  const invPermKey = resolveInventoryPermKey();
  const canCreate = enableCreate && can(invPermKey, "create");
  const canEdit = can(invPermKey, "edit");
  const canDelete = enableDelete && can(invPermKey, "delete");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (!endpoint?.BASE) {
        setData([]);
        return;
      }
      const params = { limit, offset: (page - 1) * limit, search };
      if (statusFilter) params.status = statusFilter;
      const url = endpoint.GET_ALL
        ? (typeof endpoint.GET_ALL === 'function' ? endpoint.GET_ALL(params) : endpoint.BASE)
        : endpoint.BASE;
      const response = await axiosInstance.get(url);
      setData(response.data?.data || []);
      setTotal(response.data?.total || response.data?.pagination?.total || 0);
    } catch (error) {
      console.error(`Failed to fetch ${title}:`, error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [title, page, search, statusFilter, endpoint]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openCreateForm = () => {
    const initial = (fieldConfig || []).reduce((acc, field) => {
      acc[field.key] = field.defaultValue ?? "";
      return acc;
    }, {});
    setEditingItem(null);
    setFormValues(initial);
    setFormSnapshot(initial);
    setSmartFieldValues({});
    setFormErrors({});
    setShowForm(true);
  };

  const requestCloseForm = () => {
    const combinedCurrent = { ...formValues, ...smartFieldValues };
    if (!submitting && hasUnsavedFormChanges(formSnapshot, combinedCurrent)) {
      if (!confirmDiscardChanges(true)) return;
    }
    setShowForm(false);
    setFormErrors({});
  };

  const validateInventoryForm = (payload) => {
    const errors = {};
    (fieldConfig || []).forEach((field) => {
      const val = payload[field.key];
      if (field.required && isEmptyValue(val)) {
        errors[field.key] = `${field.label} is required`;
        return;
      }
      if (isEmptyValue(val)) return;
      const lowerKey = String(field.key || "").toLowerCase();
      if ((field.type === "email" || lowerKey.includes("email")) && !isValidEmail(val)) {
        errors[field.key] = `Enter a valid ${field.label.toLowerCase()}`;
      } else if ((field.type === "tel" || lowerKey.includes("phone")) && !isValidPhone(val)) {
        errors[field.key] = `Enter a valid ${field.label.toLowerCase()} (7–15 digits)`;
      } else if (field.type === "number" && !isValidNumber(val, { min: field.min ?? 0, max: field.max ?? null })) {
        errors[field.key] = `Enter a valid ${field.label.toLowerCase()}`;
      }
    });
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(modalRef, errors);
      return false;
    }
    return true;
  };

  const handleSaveRecord = async (payload) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (editingItem?.Id && endpoint?.UPDATE) {
        await axiosInstance.put(endpoint.UPDATE(editingItem.Id), payload);
        toast.success(`${title} updated successfully`);
      } else {
        if (!endpoint?.CREATE && !endpoint?.BASE) return;
        await axiosInstance.post(endpoint.CREATE || endpoint.BASE, payload);
        toast.success(`${title} created successfully`);
      }
      setShowForm(false);
      setFormErrors({});
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to save ${title}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this item?")) return;
    try {
      if (!endpoint?.DELETE) return;
      await axiosInstance.delete(endpoint.DELETE(id));
      toast.success(`${title} deleted`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedItems.length === 0) {
      toast.error("Please select items to delete");
      return;
    }
    if (!window.confirm(`Are you sure you want to delete ${selectedItems.length} selected item(s)?`)) return;
    
    try {
      if (!endpoint?.DELETE) return;
      const deletePromises = selectedItems.map(id => 
        axiosInstance.delete(endpoint.DELETE(id))
      );
      await Promise.all(deletePromises);
      toast.success(`${selectedItems.length} item(s) deleted successfully`);
      setSelectedItems([]);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete some items");
    }
  };

  const toggleSelectAll = () => {
    if (selectedItems.length === data.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(data.map(item => item.Id));
    }
  };

  const toggleSelectItem = (id) => {
    setSelectedItems(prev => 
      prev.includes(id) 
        ? prev.filter(itemId => itemId !== id)
        : [...prev, id]
    );
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      const url = endpoint.UPDATE_STATUS
        ? endpoint.UPDATE_STATUS(id)
        : `${endpoint.BASE}/${id}/status`;
      await axiosInstance.put(url, { Status: status });
      toast.success(`Status updated to ${status}`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const handleApproveReject = async (id, action) => {
    try {
      const url = endpoint.PROCESS
        ? endpoint.PROCESS(id)
        : `${endpoint.BASE}/${id}/process`;
      const statusValue = action === "approve" ? "Approved" : action === "reject" ? "Rejected" : action;
      await axiosInstance.put(url, { Status: statusValue });
      toast.success(`Request ${statusValue.toLowerCase()}`);
      fetchData();
    } catch {
      toast.error(`Failed to ${action}`);
    }
  };

  const getBadgeColor = (value) => {
    const colors = {
      Draft: "bg-gray-100 text-gray-800",
      Pending: "bg-yellow-100 text-yellow-800",
      Approved: "bg-green-100 text-green-800",
      Rejected: "bg-red-100 text-red-800",
      Active: "bg-green-100 text-green-800",
      "In Progress": "bg-blue-100 text-blue-800",
      Completed: "bg-green-100 text-green-800",
      Cancelled: "bg-red-100 text-red-800",
      Delivered: "bg-green-100 text-green-800",
      Processing: "bg-blue-100 text-blue-800",
      Planned: "bg-purple-100 text-purple-800",
      Low: "bg-gray-100 text-gray-800",
      Medium: "bg-yellow-100 text-yellow-800",
      High: "bg-orange-100 text-orange-800",
      Urgent: "bg-red-100 text-red-800",
    };
    return colors[value] || "bg-gray-100 text-gray-800";
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="w-full p-3 sm:p-4">
      <Toaster position="top-right" />
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div data-tour="workspace-header">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            {Icon && <Icon className="h-6 w-6 text-orange-500" />}
            {title}
          </h1>
          {description && <p className="text-sm text-gray-500 mt-1">{description}</p>}
          <p className="text-xs text-blueGray-400 mt-1">{total} total records</p>
          {selectedItems.length > 0 && (
            <p className="text-xs text-blue-600 mt-1 font-medium">
              {selectedItems.length} item(s) selected
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            data-tour="workspace-guide-btn"
            onClick={() =>
              startCurrentPageGuide({
                title,
                description,
                noteKey: invPermKey,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-500 hover:bg-blue-500/20 transition cursor-pointer"
            title={`Interactive guide for ${title}`}
          >
            <AcademicCapIcon className="h-4 w-4" />
            Guide
          </button>
          {selectedItems.length > 0 && canDelete && (
            <button
              onClick={handleBulkDelete}
              className="btn-brand-danger text-white font-semibold text-xs px-4 py-2.5 rounded-lg transition"
            >
              Delete Selected ({selectedItems.length})
            </button>
          )}
          {canCreate && (
            <button
              data-tour="workspace-add"
              onClick={openCreateForm}
              className="btn-brand-primary text-white font-semibold text-xs px-4 py-2.5 rounded-lg transition"
            >
              + Add New
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 mb-4 flex gap-4 flex-wrap" data-tour="workspace-filters">
        <input
          data-tour="workspace-search"
          type="text"
          placeholder="Search..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] border-0 px-3 py-2 placeholder-blueGray-300 text-blueGray-600 bg-white rounded text-sm shadow focus:outline-none focus:ring"
        />
        {statusOptions && (
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="border-0 px-3 py-2 text-blueGray-600 bg-white rounded text-sm shadow focus:outline-none focus:ring"
          >
            <option value="">All Status</option>
            {statusOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden" data-tour="workspace-table">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No records found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {canDelete && (
                    <th className="px-4 py-3 text-left">
                      <input
                        type="checkbox"
                        checked={selectedItems.length === data.length && data.length > 0}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                  {columns.map((col) => (
                    <th key={col.key} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{col.label}</th>
                  ))}
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.map((item, index) => (
                  <tr key={item.Id} className="hover:bg-gray-50">
                    {canDelete && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(item.Id)}
                          onChange={() => toggleSelectItem(item.Id)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 text-sm text-gray-500">{(page - 1) * limit + index + 1}</td>
                    {columns.map((col) => (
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
                        {enableApproveReject && canEdit && item.Status === "Pending" && (
                          <>
                            <button
                              onClick={() => handleApproveReject(item.Id, "Approved")}
                              className="text-green-600 hover:text-green-800 text-xs font-medium px-2 py-1 rounded bg-green-50"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleApproveReject(item.Id, "Rejected")}
                              className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1 rounded bg-red-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {enableStatusUpdate && canEdit && !enableApproveReject && (
                          <select
                            value={item.Status || ""}
                            onChange={(e) => handleStatusUpdate(item.Id, e.target.value)}
                            className="text-xs border border-gray-300 rounded px-1 py-1"
                          >
                            <option value="">Status</option>
                            {statusOptions?.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(item.Id)}
                            className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1 rounded bg-red-50"
                          >
                            Delete
                          </button>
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
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 border rounded text-sm disabled:opacity-50"
              >
                Prev
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 border rounded text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showForm && fieldConfig && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div
            ref={modalRef}
            className="erp-animate-modal bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto flex flex-col erp-form-scope"
          >
            <TitleBar title={editingItem ? `Edit ${title}` : `New ${title}`} onClose={requestCloseForm} />
            <div className="p-5 space-y-4">
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const combinedPayload = { ...formValues, ...smartFieldValues };
                  const cleanPayload = {};
                  Object.entries(combinedPayload).forEach(([key, value]) => {
                    if (!isEmptyValue(value)) {
                      cleanPayload[key] = value;
                    }
                  });
                  if (!validateInventoryForm(cleanPayload)) {
                    toast.error("Please fix the highlighted validation errors");
                    return;
                  }
                  handleSaveRecord(cleanPayload);
                }}
              >
                <div className="erp-form-grid">
                  {fieldConfig.map((field) => {
                    const hasError = Boolean(formErrors[field.key]);
                    const lowerKey = String(field.key || "").toLowerCase();
                    return (
                      <div
                        key={field.key}
                        data-field={field.key}
                        className={field.type === "textarea" || field.fullWidth ? "erp-form-grid-full col-span-full" : ""}
                      >
                        <label className="erp-form-label">
                          {field.label}{field.required && <span className="text-red-500 ml-1">*</span>}
                        </label>
                        {field.type === "textarea" ? (
                          <textarea
                            name={field.key}
                            aria-invalid={hasError}
                            value={formValues[field.key] ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormValues((prev) => ({ ...prev, [field.key]: val }));
                              if (formErrors[field.key]) setFormErrors((prev) => ({ ...prev, [field.key]: "" }));
                            }}
                            className={`w-full rounded-md border bg-white px-2.5 py-1.5 text-[12.5px] text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-400/30 ${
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
                            cacheKey={`inventory:${title}:${field.key}`}
                            className={hasError ? "rounded-md ring-2 ring-red-500" : ""}
                          />
                        ) : (
                          <input
                            type={field.type}
                            name={field.key}
                            aria-invalid={hasError}
                            value={formValues[field.key] ?? ""}
                            onChange={(e) => {
                              const val = lowerKey.includes("phone") ? formatPhoneValue(e.target.value) : e.target.value;
                              setFormValues((prev) => ({ ...prev, [field.key]: val }));
                              if (formErrors[field.key]) setFormErrors((prev) => ({ ...prev, [field.key]: "" }));
                            }}
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            className={`h-[26px] min-h-[26px] w-full rounded-md border bg-white px-2.5 py-0.5 text-[12.5px] text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-400/30 ${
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
                      setFormValues(formSnapshot);
                      setSmartFieldValues({});
                      setFormErrors({});
                    }}
                    disabled={submitting}
                    className="btn-brand-soft transition disabled:opacity-50"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={requestCloseForm}
                    disabled={submitting}
                    className="btn-brand-soft transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-brand-primary text-white transition disabled:opacity-50 flex items-center gap-2"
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

export default InventoryWorkspace;