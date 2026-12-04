import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import { emitCrmChange } from "../utils/crmSync";

const inferEntityFromUrl = (baseUrl = "") => {
  const clean = String(baseUrl).split("?")[0].replace(/\/+$/, "");
  const parts = clean.split("/");
  return parts[parts.length - 1] || "crm";
};

export const createCrudService = (baseUrl) => {
  const entity = inferEntityFromUrl(baseUrl);

  return {
    async list(params = {}, config = {}) {
      const response = await axiosInstance.get(baseUrl, { params, signal: config.signal });
      return response.data;
    },
    async getById(id) {
      const response = await axiosInstance.get(`${baseUrl}/${id}`);
      return response.data;
    },
    async create(payload) {
      const response = await axiosInstance.post(baseUrl, payload);
      emitCrmChange({ entity, action: "create", record: response.data });
      return response.data;
    },
    async update(id, payload) {
      const response = await axiosInstance.put(`${baseUrl}/${id}`, payload);
      emitCrmChange({ entity, action: "update", id, record: response.data });
      return response.data;
    },
    async remove(id) {
      const response = await axiosInstance.delete(`${baseUrl}/${id}`);
      emitCrmChange({ entity, action: "delete", id });
      return response.data;
    },
    async listComments(id) {
      const response = await axiosInstance.get(`${baseUrl}/${id}/comments`);
      return response.data;
    },
    async addComment(id, commentText) {
      const response = await axiosInstance.post(`${baseUrl}/${id}/comments`, { commentText });
      emitCrmChange({ entity, action: "comment", id });
      return response.data;
    },
    async listHistory(id) {
      const response = await axiosInstance.get(`${baseUrl}/${id}/history`);
      return response.data;
    },
  };
};
