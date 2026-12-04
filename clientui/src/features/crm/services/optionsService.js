import axiosInstance from "../../../Components/AdminSite/utils/axiosInstance";
import * as API from "../../../Components/Endpoint/Endpoint";
import { CRM_ENDPOINTS } from "../config/endpoints";
import {
  followupTypeService,
  industryService,
  leadSourceService,
  salesStageService,
  taskTypeService,
} from "./masterDataService";
import {
  accountService,
  caseService,
  contactService,
  invoiceService,
  leadService,
  opportunityService,
  quoteService,
} from "./entityServices";

const toArray = (payload) => {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data;
  }

  if (Array.isArray(payload?.users)) {
    return payload.users;
  }

  return [];
};

const sortByLabel = (rows, getLabel) =>
  [...rows].sort((left, right) => getLabel(left).localeCompare(getLabel(right)));

const mapOptions = (rows, getValue, getLabel) =>
  sortByLabel(rows, getLabel).map((row) => ({
    value: String(getValue(row)),
    label: getLabel(row),
    record: row,
  }));

const buildLeadLabel = (row) => {
  const codePrefix = row.LeadNumber ? `[${row.LeadNumber}] ` : "";
  const contactName = [row.ContactName, row.FirstName, row.LastName].filter(Boolean).join(" ").trim();
  const accountName = row.AccountName || row.ProspectAccountName || row.Name || "";
  const leadName = row.LeadName || contactName || accountName || row.Description || `Lead ${row.Id}`;

  return `${codePrefix}${row.Status ? `${leadName} (${row.Status})` : leadName}`;
};

const loadCrudOptions = async (
  service,
  getLabel,
  { search = "", limit = 200, offset = 0, signal, filters = {} } = {}
) => {
  const response = await service.list(
    {
      ...filters,
      limit,
      offset,
      ...(search.trim() ? { search: search.trim() } : {}),
    },
    { signal }
  );
  return mapOptions(toArray(response), (row) => row.Id, getLabel);
};

export const loadCompanyOptions = async ({ search = "", limit = 200, offset = 0, signal } = {}) => {
  const response = await axiosInstance.get(API.COMPANIES.GET_ACTIVE, {
    params: { search, limit, offset },
    signal,
  });
  return mapOptions(toArray(response.data), (row) => row.Id, (row) => row.CompanyName || row.Name);
};

export const loadUserOptions = async ({ search = "", limit = 200, offset = 0, signal } = {}) => {
  const response = await axiosInstance.get(API.GETALLUSERS, {
    params: {
      page: Math.floor(offset / limit) + 1,
      limit,
      scope: "company",
      isActive: "true",
      search,
    },
    signal,
  });

  return mapOptions(
    toArray(response.data),
    (row) => row.id || row.Id || row.UserId,
    (row) => row.name || row.Name || row.Email || `User ${row.id || row.Id || row.UserId}`
  );
};

export const loadCategoryOptions = async ({ search = "", limit = 200, offset = 0, signal } = {}) => {
  const response = await axiosInstance.get(API.CATEGORIES.GET_ACTIVE, {
    params: { search, limit, offset },
    signal,
  });
  return mapOptions(
    toArray(response.data),
    (row) => row.Id,
    (row) => row.CategoryName || row.Name
  );
};

export const loadTaskTypeOptions = (request) => loadCrudOptions(taskTypeService, (row) => row.Name, request);
export const loadSalesStageOptions = (request) => loadCrudOptions(salesStageService, (row) => row.Name, request);
export const loadIndustryOptions = (request) => loadCrudOptions(industryService, (row) => row.Name, request);
export const loadFollowupTypeOptions = (request) => loadCrudOptions(followupTypeService, (row) => row.Name, request);
export const loadLeadSourceOptions = (request) => loadCrudOptions(leadSourceService, (row) => row.Name, request);
export const loadAccountOptions = (request) => loadCrudOptions(accountService, (row) => row.Name, request);
export const loadContactOptions = (request) =>
  loadCrudOptions(
    contactService,
    (row) => [row.FirstName, row.LastName].filter(Boolean).join(" ") || row.Email || `Contact ${row.Id}`,
    request
  );
export const loadLeadOptions = async (request = {}) => {
  const { search = "", limit = 200, offset = 0, signal, filters = {} } = request;
  const response = await leadService.list(
    {
      ...filters,
      limit,
      offset,
      ...(search.trim() ? { search: search.trim() } : {}),
    },
    { signal }
  );
  const rows = toArray(response);

  return sortByLabel(rows, buildLeadLabel).map((row) => ({
    value: String(row.Id),
    label: buildLeadLabel(row),
    leadName: [row.ContactName, row.FirstName, row.LastName].filter(Boolean).join(" ").trim() || row.AccountName || row.Description || `Lead ${row.Id}`,
    leadStatus: row.Status || "",
    record: row,
  }));
};
export const loadOpportunityOptions = (request) =>
  loadCrudOptions(
    opportunityService,
    (row) => {
      const codePrefix = row.OpportunityNumber ? `[${row.OpportunityNumber}] ` : "";
      const name = row.OpportunityName || row.Description || `Opportunity ${row.Id}`;
      const suffix = row.AccountName ? ` - ${row.AccountName}` : "";
      return `${codePrefix}${name}${suffix}`;
    },
    request
  );
export const loadQuoteOptions = (request) =>
  loadCrudOptions(quoteService, (row) => row.QuoteNumber || `Quote ${row.Id}`, request);
export const loadInvoiceOptions = (request) =>
  loadCrudOptions(invoiceService, (row) => row.InvoiceNumber || `Invoice ${row.Id}`, request);
export const loadCaseOptions = (request) =>
  loadCrudOptions(
    caseService,
    (row) => `${row.CaseNumber ? `[${row.CaseNumber}] ` : ""}${row.Subject || `Case ${row.Id}`}`,
    request
  );

export const loadTeamOptions = async ({ search = "", signal } = {}) => {
  const response = await axiosInstance.get(CRM_ENDPOINTS.groups, { signal });
  const rows = toArray(response.data).filter((row) =>
    !search.trim() || String(row.Name || "").toLowerCase().includes(search.trim().toLowerCase())
  );
  return mapOptions(rows, (row) => row.Id, (row) => row.Name || `Team ${row.Id}`);
};

export const loadCurrencyOptions = async ({ search = "", signal } = {}) => {
  const response = await axiosInstance.get(API.FINANCE.CURRENCIES, {
    params: { isActive: true },
    signal,
  });
  const rows = toArray(response.data).filter((row) => {
    if (!search.trim()) return true;
    const text = `${row.Code || row.CurrencyCode || ""} ${row.Name || row.CurrencyName || ""}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });
  return mapOptions(
    rows,
    (row) => row.Id || row.CurrencyId,
    (row) => `${row.Code || row.CurrencyCode || ""}${row.Name || row.CurrencyName ? ` - ${row.Name || row.CurrencyName}` : ""}`.trim()
  );
};
