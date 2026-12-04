import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import { CRM_ENDPOINTS } from "../config/endpoints";
import { emitCrmChange } from "../utils/crmSync";

export const dynamicCrmService = {
  async getSchema(moduleKey = "") {
    const response = await axiosInstance.get(CRM_ENDPOINTS.dynamicSchema, {
      params: moduleKey ? { moduleKey } : {},
    });
    return response.data;
  },

  async listFields(moduleKey = "") {
    const response = await axiosInstance.get(CRM_ENDPOINTS.dynamicFields, {
      params: moduleKey ? { moduleKey } : {},
    });
    return response.data?.data || [];
  },

  async createField(payload) {
    const response = await axiosInstance.post(CRM_ENDPOINTS.dynamicFields, payload);
    emitCrmChange({ entity: "dynamic-schema", action: "create", record: response.data });
    return response.data;
  },

  async updateField(id, payload) {
    const response = await axiosInstance.put(`${CRM_ENDPOINTS.dynamicFields}/${id}`, payload);
    emitCrmChange({ entity: "dynamic-schema", action: "update", id, record: response.data });
    return response.data;
  },

  async deleteField(id) {
    const response = await axiosInstance.delete(`${CRM_ENDPOINTS.dynamicFields}/${id}`);
    emitCrmChange({ entity: "dynamic-schema", action: "delete", id });
    return response.data;
  },

  async listPicklists(params = {}) {
    const response = await axiosInstance.get(CRM_ENDPOINTS.dynamicPicklists, { params });
    return response.data?.data || [];
  },

  async createPicklist(payload) {
    const response = await axiosInstance.post(CRM_ENDPOINTS.dynamicPicklists, payload);
    emitCrmChange({ entity: "dynamic-schema", action: "create", record: response.data });
    return response.data;
  },

  async updatePicklist(id, payload) {
    const response = await axiosInstance.put(`${CRM_ENDPOINTS.dynamicPicklists}/${id}`, payload);
    emitCrmChange({ entity: "dynamic-schema", action: "update", id, record: response.data });
    return response.data;
  },

  async deletePicklist(id) {
    const response = await axiosInstance.delete(`${CRM_ENDPOINTS.dynamicPicklists}/${id}`);
    emitCrmChange({ entity: "dynamic-schema", action: "delete", id });
    return response.data;
  },

  async seedDefaultPicklists() {
    const response = await axiosInstance.post(CRM_ENDPOINTS.dynamicPicklistsSeed, {});
    emitCrmChange({ entity: "dynamic-schema", action: "seed" });
    return response.data;
  },

  async getAutomationConfig() {
    const response = await axiosInstance.get(CRM_ENDPOINTS.automationSettings);
    return response.data?.config || {};
  },

  async updateAutomationConfig(partialConfig) {
    const response = await axiosInstance.patch(CRM_ENDPOINTS.automationSettings, partialConfig);
    emitCrmChange({ entity: "automation-settings", action: "update" });
    return response.data?.config || {};
  },
};
