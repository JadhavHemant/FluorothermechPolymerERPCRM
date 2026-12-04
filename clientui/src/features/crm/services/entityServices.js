import { CRM_ENDPOINTS } from "../config/endpoints";
import { createCrudService } from "./crmApi";
import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import { emitCrmChange } from "../utils/crmSync";

export const accountService = createCrudService(CRM_ENDPOINTS.accounts);
export const contactService = createCrudService(CRM_ENDPOINTS.contacts);
export const leadService = createCrudService(CRM_ENDPOINTS.leads);
export const opportunityService = createCrudService(CRM_ENDPOINTS.opportunities);
export const activityService = createCrudService(CRM_ENDPOINTS.activities);
const baseQuoteService = createCrudService(CRM_ENDPOINTS.quotes);
export const quoteService = {
  ...baseQuoteService,
  async convertToSalesOrder(id, payload = {}) {
    const response = await axiosInstance.post(CRM_ENDPOINTS.quoteConvertToSalesOrder(id), payload);
    emitCrmChange({ entity: "quotes", action: "convert-to-sales-order", id, record: response.data?.data });
    return response.data;
  },
};
export const invoiceService = createCrudService(CRM_ENDPOINTS.invoices);
export const paymentService = createCrudService(CRM_ENDPOINTS.payments);
export const retentionService = createCrudService(CRM_ENDPOINTS.retentions);
const basePresalesService = createCrudService(CRM_ENDPOINTS.presales);
export const presalesService = {
  ...basePresalesService,
  async previewSource({ sourceType, sourceId, signal } = {}) {
    const response = await axiosInstance.get(CRM_ENDPOINTS.presalesSourcePreview, {
      params: { sourceType, sourceId },
      signal,
    });
    return response.data;
  },
  async convertFromSource(payload) {
    const response = await axiosInstance.post(CRM_ENDPOINTS.presalesConvertFromSource, payload);
    emitCrmChange({ entity: "presales", action: "create", record: response.data?.data || response.data });
    return response.data;
  },
  async convertToQuote(id, payload = {}) {
    const response = await axiosInstance.post(CRM_ENDPOINTS.presaleConvertToQuote(id), payload);
    emitCrmChange({ entity: "presales", action: "convert-to-quote", id, record: response.data?.data });
    return response.data;
  },
  async assign(id, payload) {
    const response = await axiosInstance.patch(CRM_ENDPOINTS.presaleAssign(id), payload);
    emitCrmChange({ entity: "presales", action: "assign", id, record: response.data?.data });
    return response.data;
  },
};
export const caseService = createCrudService(CRM_ENDPOINTS.cases);
