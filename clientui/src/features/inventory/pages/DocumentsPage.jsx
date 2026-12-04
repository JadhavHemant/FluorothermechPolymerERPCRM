import React, { useEffect, useState, useCallback } from "react";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import toast, { Toaster } from "react-hot-toast";
import TitleBar from "../../../Components/TitleBar";

const DocumentsPage = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [versions, setVersions] = useState([]);
  const [showVersions, setShowVersions] = useState(false);
  const [uploadForm, setUploadForm] = useState({ category: "General", description: "" });
  const [shareForm, setShareForm] = useState({ userIds: "", accessType: "View" });
  const [file, setFile] = useState(null);

  const fetchDocuments = useCallback(async () => {
    if (!entityType || !entityId) return;
    setLoading(true);
    try {
      const response = await axiosInstance.get(`/documents/entity/${entityType}/${entityId}`);
      setDocuments(response.data || []);
    } catch {
      toast.error("Failed to fetch documents");
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    if (entityType && entityId) fetchDocuments();
  }, [fetchDocuments, entityType, entityId]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please select a file");
    if (!entityType || !entityId) return toast.error("Entity type and ID are required");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("entityType", entityType);
    formData.append("entityId", entityId);
    formData.append("category", uploadForm.category);
    formData.append("description", uploadForm.description);

    try {
      await axiosInstance.post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Document uploaded successfully");
      setShowUploadModal(false);
      setFile(null);
      setUploadForm({ category: "General", description: "" });
      fetchDocuments();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to upload document");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    try {
      await axiosInstance.delete(`/documents/${id}`);
      toast.success("Document deleted");
      fetchDocuments();
    } catch {
      toast.error("Failed to delete document");
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    if (!selectedDoc) return;
    const userIds = shareForm.userIds
      .split(",")
      .map((id) => parseInt(id.trim()))
      .filter((id) => !isNaN(id));
    if (userIds.length === 0) return toast.error("Enter at least one user ID");

    try {
      await axiosInstance.post(`/documents/${selectedDoc.Id}/share`, {
        userIds,
        accessType: shareForm.accessType,
      });
      toast.success("Document shared successfully");
      setShowShareModal(false);
      setShareForm({ userIds: "", accessType: "View" });
    } catch {
      toast.error("Failed to share document");
    }
  };

  const handleDownload = async (id, originalName) => {
    try {
      const response = await axiosInstance.get(`/documents/${id}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", originalName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download document");
    }
  };

  const fetchVersions = async (doc) => {
    try {
      const response = await axiosInstance.get(`/documents/${doc.Id}/versions`);
      setVersions(response.data || []);
      setSelectedDoc(doc);
      setShowVersions(true);
    } catch {
      toast.error("Failed to fetch versions");
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 B";
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
  };

  return (
    <div className="w-full p-3 sm:p-4">
      <Toaster position="top-right" />
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Document Management</h1>
          <p className="text-sm text-gray-500 mt-1">Upload, share, and version documents linked to ERP & CRM records</p>
        </div>
      </div>

      {/* Entity Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-4 mb-4 erp-form-scope">
        <div className="erp-form-grid items-end">
          <div>
            <label className="erp-form-label">Entity Type</label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full"
            >
              <option value="">Select Entity Type</option>
              <option value="Lead">Lead</option>
              <option value="Opportunity">Opportunity</option>
              <option value="Account">Account</option>
              <option value="Contact">Contact</option>
              <option value="Case">Case</option>
              <option value="Quote">Quote</option>
              <option value="Invoice">Invoice</option>
              <option value="Product">Product</option>
              <option value="PurchaseOrder">Purchase Order</option>
              <option value="SalesOrder">Sales Order</option>
            </select>
          </div>
          <div>
            <label className="erp-form-label">Entity ID</label>
            <input
              type="number"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder="Enter entity ID"
              className="w-full"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => {
                if (entityType && entityId) setShowUploadModal(true);
                else toast.error("Select entity type and ID first");
              }}
              className="btn-brand-primary text-white px-4 py-1.5 rounded-md text-xs font-semibold"
            >
              + Upload Document
            </button>
          </div>
        </div>
      </div>

      {/* Documents List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            {entityType && entityId
              ? `Documents for ${entityType} #${entityId}`
              : "Select an entity to view documents"}
          </h2>
        </div>
        {!entityType || !entityId ? (
          <div className="p-8 text-center text-gray-500">
            Select an entity type and ID above to view documents
          </div>
        ) : loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No documents found for this entity</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Size</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Shared</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {documents.map((doc) => (
                  <tr key={doc.Id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900">{doc.OriginalName}</div>
                      {doc.Description && (
                        <div className="text-xs text-gray-500">{doc.Description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                        {doc.Category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{doc.MimeType}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {formatFileSize(doc.FileSize)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {doc.IsShared ? (
                        <span className="text-green-600 text-sm">Yes</span>
                      ) : (
                        <span className="text-gray-400 text-sm">No</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleDownload(doc.Id, doc.OriginalName)}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          Download
                        </button>
                        <button
                          onClick={() => { setSelectedDoc(doc); setShowShareModal(true); }}
                          className="text-green-600 hover:text-green-800 text-sm"
                        >
                          Share
                        </button>
                        <button
                          onClick={() => fetchVersions(doc)}
                          className="text-purple-600 hover:text-purple-800 text-sm"
                        >
                          Versions
                        </button>
                        <button
                          onClick={() => handleDelete(doc.Id)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="erp-animate-modal bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-4xl mx-4 erp-form-scope">
            <TitleBar
              title="Upload Document"
              onClose={() => { setShowUploadModal(false); setFile(null); }}
            />
            <form onSubmit={handleUpload} className="p-5">
              <div className="erp-form-grid">
                <div>
                  <label className="erp-form-label">File <span className="text-red-500">*</span></label>
                  <input
                    type="file"
                    onChange={(e) => setFile(e.target.files[0])}
                    className="w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-indigo-700"
                    required
                  />
                </div>
                <div>
                  <label className="erp-form-label">Category</label>
                  <select
                    value={uploadForm.category}
                    onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                    className="w-full"
                  >
                    <option>General</option>
                    <option>Contract</option>
                    <option>Invoice</option>
                    <option>Report</option>
                    <option>Image</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="erp-form-label">Entity Reference</label>
                  <input type="text" value={`${entityType} #${entityId}`} disabled className="w-full bg-slate-100" />
                </div>
                <div className="erp-form-grid-full col-span-full">
                  <label className="erp-form-label">Description</label>
                  <textarea
                    value={uploadForm.description}
                    onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                    rows={2}
                    className="w-full"
                  />
                </div>
              </div>
              <div className="erp-form-footer">
                <button
                  type="button"
                  onClick={() => { setShowUploadModal(false); setFile(null); }}
                  className="btn-brand-soft"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-brand-primary text-white"
                >
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && selectedDoc && (
        <div className="erp-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="erp-animate-modal bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-3xl mx-4 erp-form-scope">
            <TitleBar
              title={`Share: ${selectedDoc.OriginalName}`}
              onClose={() => { setShowShareModal(false); setSelectedDoc(null); }}
            />
            <form onSubmit={handleShare} className="p-5">
              <div className="erp-form-grid">
                <div className="md:col-span-2">
                  <label className="erp-form-label">
                    User IDs (comma-separated) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={shareForm.userIds}
                    onChange={(e) => setShareForm({ ...shareForm, userIds: e.target.value })}
                    placeholder="e.g., 1, 2, 3"
                    className="w-full"
                    required
                  />
                </div>
                <div>
                  <label className="erp-form-label">Access Type</label>
                  <select
                    value={shareForm.accessType}
                    onChange={(e) => setShareForm({ ...shareForm, accessType: e.target.value })}
                    className="w-full"
                  >
                    <option value="View">View Only</option>
                    <option value="Download">View &amp; Download</option>
                    <option value="Edit">Edit</option>
                  </select>
                </div>
              </div>
              <div className="erp-form-footer">
                <button
                  type="button"
                  onClick={() => { setShowShareModal(false); setSelectedDoc(null); }}
                  className="btn-brand-soft"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-brand-primary text-white"
                >
                  Share
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Versions Modal */}
      {showVersions && selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
            <TitleBar
              title={`Versions: ${selectedDoc.OriginalName}`}
              onClose={() => { setShowVersions(false); setVersions([]); }}
            />
            <div className="p-6">
              {versions.length === 0 ? (
                <p className="text-gray-500 text-center">No version history available</p>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Version</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Date</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">By</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {versions.map((v) => (
                      <tr key={v.Id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm font-medium">v{v.VersionNumber}</td>
                        <td className="px-4 py-2 text-sm text-gray-600">
                          {new Date(v.CreatedAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-600">{v.CreatedByName || "N/A"}</td>
                        <td className="px-4 py-2 text-sm text-gray-500">{v.ChangeNotes || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentsPage;
