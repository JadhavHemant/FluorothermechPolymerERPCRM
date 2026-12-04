import React, { useEffect, useState, useCallback, useRef } from "react";
import axiosInstance from "../utils/axiosInstance";
import SmartSelect from "../utils/SmartSelect";
import * as API from "../../Endpoint/Endpoint";
import toast from "react-hot-toast";
import FormWindow from "../../modals/FormWindow";
import { focusFirstInvalidField, isEmptyValue, isValidDateRange, isValidNumber } from "../../../utils/formValidation";

const BatchesPage = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    BatchNumber: "",
    ProductId: "",
    WarehouseId: "",
    Quantity: "",
    ManufacturingDate: "",
    ExpiryDate: "",
    PurchasePrice: "",
    SupplierId: "",
    Notes: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const modalRef = useRef(null);
  const limit = 20;

  const loadProducts = useCallback(async ({ search: q = "" } = {}) => {
    const res = await axiosInstance.get("/products/list", { params: { search: q, limit: 25, isActive: true } });
    return (res.data?.data || []).map((p) => ({ value: String(p.Id), label: `${p.ProductName}${p.SKU ? ` (${p.SKU})` : ""}` }));
  }, []);

  const loadWarehouses = useCallback(async ({ search: q = "" } = {}) => {
    const res = await axiosInstance.get("/warehouses", { params: { search: q, limit: 25, isActive: true } });
    return (res.data?.data || []).map((w) => ({ value: String(w.Id), label: w.Name || w.WarehouseName || `Warehouse #${w.Id}` }));
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const url = API.BATCHES.GET_ALL({ limit, page, search, productId: productFilter });
      const response = await axiosInstance.get(url);
      setData(response.data?.data || []);
      setTotal(response.data?.total || 0);
    } catch (error) {
      console.error("Failed to fetch batches:", error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, productFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errors = {};
    if (isEmptyValue(formData.BatchNumber)) errors.BatchNumber = "Batch number is required";
    if (isEmptyValue(formData.ProductId)) errors.ProductId = "Product is required";
    if (isEmptyValue(formData.WarehouseId)) errors.WarehouseId = "Warehouse is required";
    if (isEmptyValue(formData.Quantity) || !isValidNumber(formData.Quantity, { min: 1 })) errors.Quantity = "Quantity must be >= 1";
    if (!isEmptyValue(formData.PurchasePrice) && !isValidNumber(formData.PurchasePrice, { min: 0 })) errors.PurchasePrice = "Enter valid purchase price";
    if (formData.ManufacturingDate && formData.ExpiryDate && !isValidDateRange(formData.ManufacturingDate, formData.ExpiryDate)) {
      errors.ExpiryDate = "Expiry date must be on or after manufacturing date";
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(modalRef, errors);
      toast.error("Please fix the highlighted validation errors");
      return;
    }
    setSubmitting(true);
    try {
      await axiosInstance.post(API.BATCHES.CREATE, {
        ...formData,
        BatchNo: formData.BatchNo || formData.BatchNumber,
      });
      toast.success("Batch created");
      setShowForm(false);
      setFormErrors({});
      setFormData({ BatchNumber: "", ProductId: "", WarehouseId: "", Quantity: "", ManufacturingDate: "", ExpiryDate: "", PurchasePrice: "", SupplierId: "", Notes: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create batch");
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="w-full p-3 sm:p-4">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">🏷️ Batch Tracking</h1>
          <p className="text-sm text-gray-500 mt-1">{total} total batches</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-500 text-white font-bold uppercase text-xs px-4 py-2 rounded shadow hover:shadow-md transition"
        >
          + New Batch
        </button>
      </div>

      <div className="bg-white rounded-lg shadow p-4 mb-4 flex gap-4 flex-wrap">
        <input
          type="text"
          placeholder="Search batch number..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] border-0 px-3 py-2 placeholder-blueGray-300 text-blueGray-600 bg-white rounded text-sm shadow focus:outline-none focus:ring"
        />
        <input
          type="text"
          placeholder="Product ID filter"
          value={productFilter}
          onChange={(e) => { setProductFilter(e.target.value); setPage(1); }}
          className="border-0 px-3 py-2 placeholder-blueGray-300 text-blueGray-600 bg-white rounded text-sm shadow focus:outline-none focus:ring w-40"
        />
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No batches found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Batch No</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Warehouse</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Qty</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mfg Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expiry Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.map((item, index) => (
                  <tr key={item.Id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-500">{(page - 1) * limit + index + 1}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.BatchNumber || item.BatchNo}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{item.ProductName || '-'}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{item.WarehouseName || '-'}</td>
                    <td className="px-4 py-3 text-sm">{item.Quantity || 0}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{item.ManufacturingDate ? new Date(item.ManufacturingDate).toLocaleDateString() : '-'}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className={`${item.ExpiryDate && new Date(item.ExpiryDate) < new Date() ? 'text-red-600 font-semibold' : 'text-gray-600'}`}>
                        {item.ExpiryDate ? new Date(item.ExpiryDate).toLocaleDateString() : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">₹{Number(item.PurchasePrice || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

      <FormWindow isOpen={showForm} onClose={() => { setShowForm(false); setFormErrors({}); }} title="New Batch Entry" icon="🏷️">
        <div ref={modalRef} className="erp-form-scope space-y-4">
          <form onSubmit={handleCreate} noValidate>
            <div className="erp-form-grid">
              <div data-field="BatchNumber">
                <label className="erp-form-label">Batch Number <span className="text-red-500">*</span></label>
                <input type="text" name="BatchNumber" aria-invalid={Boolean(formErrors.BatchNumber)} value={formData.BatchNumber} onChange={(e) => { handleInputChange(e); setFormErrors((p) => ({ ...p, BatchNumber: "" })); }} />
                {formErrors.BatchNumber && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.BatchNumber}</p>}
              </div>
              <div data-field="ProductId">
                <label className="erp-form-label">Product <span className="text-red-500">*</span></label>
                <SmartSelect value={formData.ProductId} onChange={(val) => { setFormData((p) => ({ ...p, ProductId: val })); setFormErrors((p) => ({ ...p, ProductId: "" })); }} loadOptions={loadProducts} label="Product" placeholder="Search product..." required cacheKey="batches:product" className={formErrors.ProductId ? "rounded-md ring-2 ring-red-500" : ""} />
                {formErrors.ProductId && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.ProductId}</p>}
              </div>
              <div data-field="WarehouseId">
                <label className="erp-form-label">Warehouse <span className="text-red-500">*</span></label>
                <SmartSelect value={formData.WarehouseId} onChange={(val) => { setFormData((p) => ({ ...p, WarehouseId: val })); setFormErrors((p) => ({ ...p, WarehouseId: "" })); }} loadOptions={loadWarehouses} label="Warehouse" placeholder="Search warehouse..." required cacheKey="batches:warehouse" className={formErrors.WarehouseId ? "rounded-md ring-2 ring-red-500" : ""} />
                {formErrors.WarehouseId && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.WarehouseId}</p>}
              </div>
              <div data-field="Quantity">
                <label className="erp-form-label">Quantity <span className="text-red-500">*</span></label>
                <input type="number" name="Quantity" aria-invalid={Boolean(formErrors.Quantity)} value={formData.Quantity} onChange={(e) => { handleInputChange(e); setFormErrors((p) => ({ ...p, Quantity: "" })); }} min="1" />
                {formErrors.Quantity && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.Quantity}</p>}
              </div>
              <div data-field="ManufacturingDate">
                <label className="erp-form-label">Manufacturing Date</label>
                <input type="date" name="ManufacturingDate" value={formData.ManufacturingDate} onChange={handleInputChange} />
              </div>
              <div data-field="ExpiryDate">
                <label className="erp-form-label">Expiry Date</label>
                <input type="date" name="ExpiryDate" aria-invalid={Boolean(formErrors.ExpiryDate)} value={formData.ExpiryDate} onChange={(e) => { handleInputChange(e); setFormErrors((p) => ({ ...p, ExpiryDate: "" })); }} />
                {formErrors.ExpiryDate && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.ExpiryDate}</p>}
              </div>
              <div data-field="PurchasePrice">
                <label className="erp-form-label">Purchase Price</label>
                <input type="number" step="0.01" name="PurchasePrice" aria-invalid={Boolean(formErrors.PurchasePrice)} value={formData.PurchasePrice} onChange={(e) => { handleInputChange(e); setFormErrors((p) => ({ ...p, PurchasePrice: "" })); }} min="0" />
                {formErrors.PurchasePrice && <p className="erp-animate-error mt-1 text-xs font-medium text-red-600">{formErrors.PurchasePrice}</p>}
              </div>
              <div className="erp-form-grid-full col-span-full">
                <label className="erp-form-label">Notes</label>
                <textarea name="Notes" value={formData.Notes} onChange={handleInputChange} rows={2} className="w-full" />
              </div>
            </div>
            <div className="erp-form-footer">
              <button type="button" onClick={() => { setShowForm(false); setFormErrors({}); }} disabled={submitting} className="btn-brand-soft transition">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-brand-primary text-white transition">{submitting ? "Saving..." : "Create"}</button>
            </div>
          </form>
        </div>
      </FormWindow>
    </div>
  );
};

export default BatchesPage;