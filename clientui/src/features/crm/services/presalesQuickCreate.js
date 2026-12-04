import { presalesService } from "./entityServices";

const firstNonEmpty = (...values) => {
  for (const val of values) {
    if (val !== null && val !== undefined && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
};

export const createPresaleFromSource = async ({ sourceType, row, overrides = {} }) => {
  if (!row?.Id) {
    throw new Error("Source record is missing");
  }

  const normalizedType = String(sourceType || "").toLowerCase();
  const canonicalType =
    normalizedType === "lead" ? "Lead" : normalizedType === "case" ? "Case" : "Opportunity";

  const response = await presalesService.convertFromSource({
    sourceType: canonicalType,
    sourceId: row.Id,
    CompanyId: row.CompanyId ?? null,
    Status: overrides.Status || "Pending",
    Priority: overrides.Priority || row.Priority || "Medium",
    FollowUpTriggerStatus: "Open",
    AssignedTo: overrides.AssignedTo ?? row.AssignedTo ?? null,
    AssignedFrom: overrides.AssignedFrom ?? row.AssignedFrom ?? null,
    Description: firstNonEmpty(overrides.Description, row.Description, row.DetailedSummary) || null,
    Comments: firstNonEmpty(overrides.Comments, row.Comments, row.QualificationComments) || null,
    ...overrides,
  });

  return response?.data || response;
};

export const buildCreatePresaleRowAction = (sourceType) => ({
  label: "Create PreSales",
  tone: "info",
  run: (row) => createPresaleFromSource({ sourceType, row }),
  successMessage: "PreSales record created from source",
  getSuccessNavigation: ({ updatedRecord, isUserPortal }) => {
    const presaleId = Number(updatedRecord?.Id || 0);
    const base = isUserPortal ? "/user/presales" : "/Admin/PreSales";
    return presaleId ? `${base}?openId=${presaleId}` : base;
  },
});
