import React, { useEffect, useState, useCallback } from "react";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import toast, { Toaster } from "react-hot-toast";
import TitleBar from "../../../Components/TitleBar";

const RecordPermissionsPage = () => {
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [form, setForm] = useState({
    roleId: "",
    entityType: "",
    entityId: "",
    permissionType: "view",
    isActive: true,
  });

  const fetchPermissions = useCallback(async () => {
    setLoading(true);
    try {
      const [permRes, rolesRes] = await Promise.all([
        axiosInstance.get("/record-permissions"),
        axiosInstance.get("/roles").catch(() => ({ data: [] })),
      ]);
      setPermissions(permRes.data?.data || permRes.data || []);
      setRoles(Array.isArray(rolesRes.data) ? rolesRes.data : rolesRes.data?.data || []);
    } catch {
      toast.error("Failed to fetch record permissions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPermissions(); }, [fetchPermissions]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isEditMode) {
        await axiosInstance.put(`/record-permissions/${selectedItem.Id}`, form);
        toast.success("Record permission updated successfully");
      } else {
        await axiosInstance.post("/record-permissions", form);
        toast.success("Record permission created successfully");
      }
      setShowModal(false);
      setIsEditMode(false);
      setSelectedItem(null);
      setForm({ roleId: "", entityType: "", entityId: "", permissionType: "view", isActive: true });
      fetchPermissions();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save record permission");
    }
  };

  const handleEdit = (item) => {
    setIsEditMode(true);
    setSelectedItem(item);
    setForm({
      roleId: item.RoleId,
      entityType: item.EntityType,
      entityId: item.EntityId,
      permissionType: item.PermissionType,
      isActive: item.IsActive,
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this record permission?")) return;
    try {
      await axiosInstance.delete(`/record-permissions/${id}`);
      toast.success("Record permission deleted successfully");
      fetchPermissions();
    } catch {
      toast.error("Failed to delete record permission");
    }
  };

  const getPermissionTypeColor = (type) => {
    switch (type) {
      case "view":
        return "bg-blue-100 text-blue-800";
      case "edit":
        return "bg-green-100 text-green-800";
      case "delete":
        return "bg-red-100 text-red-800";
      case "admin":
        return "bg-purple-100 text-purple-800";
      case "none":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="w-full p-3 sm:p-4">
      <Toaster position="top-right" />
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Record-Level Permissions</h1>
          <p className="text-sm text-gray-500 mt-1">Control access to specific records based on user roles</p>
        </div>
        <button
          onClick={() => { setIsEditMode(false); setSelectedItem(null); setForm({ roleId: "", entityType: "", entityId: "", permissionType: "view", isActive: true }); setShowModal(true); }}
          className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          + Add Record Permission
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : permissions.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No record permissions found. Create one to get started.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Entity Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Entity ID</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Permission Type</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {permissions.map((item) => {
                    const matchedRole = roles.find((r) => Number(r.Id) === Number(item.RoleId));
                    return (
                      <tr key={item.Id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {matchedRole ? `${matchedRole.RoleName} (#${item.RoleId})` : item.RoleId}
                        </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{item.EntityType}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{item.EntityId || "All Records"}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPermissionTypeColor(item.PermissionType)}`}>
                        {item.PermissionType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        item.IsActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {item.IsActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleEdit(item)} className="text-blue-600 hover:text-blue-800 mr-2">Edit</button>
                      <button onClick={() => handleDelete(item.Id)} className="text-red-600 hover:text-red-800">Delete</button>
                    </td>
                  </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="erp-animate-modal bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-5xl erp-form-scope">
            <TitleBar title={isEditMode ? "Edit Record Permission" : "Add Record Permission"} onClose={() => { setShowModal(false); setIsEditMode(false); setSelectedItem(null); }} />
            <div className="p-6 space-y-4">
              <form onSubmit={handleSubmit}>
                <div className="erp-form-grid">
                  <div>
                    <label className="erp-form-label">Role *</label>
                    <select
                      value={form.roleId}
                      onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                      className="w-full"
                      required
                    >
                      <option value="">Select Role...</option>
                      {roles.map((r) => (
                        <option key={r.Id} value={r.Id}>{r.RoleName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="erp-form-label">Entity Type</label>
                    <input
                      type="text"
                      value={form.entityType}
                      onChange={(e) => setForm({ ...form, entityType: e.target.value })}
                      placeholder="e.g., Products, SalesOrders, Customers"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="erp-form-label">Entity ID</label>
                    <input
                      type="number"
                      value={form.entityId}
                      onChange={(e) => setForm({ ...form, entityId: e.target.value })}
                      placeholder="Leave empty for all records"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="erp-form-label">Permission Type</label>
                    <select
                      value={form.permissionType}
                      onChange={(e) => setForm({ ...form, permissionType: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500"
                    >
                      <option value="view">View</option>
                      <option value="edit">Edit</option>
                      <option value="delete">Delete</option>
                      <option value="admin">Admin</option>
                      <option value="none">None</option>
                    </select>
                  </div>
                  <div className="erp-form-grid-full col-span-full flex items-center">
                    <label htmlFor="isActive" className="erp-form-checkbox">
                      <input
                        type="checkbox"
                        id="isActive"
                        checked={form.isActive}
                        onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                        className="h-4 w-4 text-orange-500 focus:ring-orange-500 border-gray-300 rounded"
                      />
                      <span>Active</span>
                    </label>
                  </div>
                </div>
                <div className="erp-form-footer">
                  <button
                    type="button"
                    onClick={() => { setShowModal(false); setIsEditMode(false); setSelectedItem(null); }}
                    className="btn-brand-soft"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-brand-primary text-white"
                  >
                    {isEditMode ? "Update" : "Create"}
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

export default RecordPermissionsPage;
