import { useCallback, useState } from "react";
import CrmWorkspace from "../components/CrmWorkspace";
import { presalesService } from "../services/entityServices";
import {
  loadAccountOptions,
  loadCaseOptions,
  loadContactOptions,
  loadCurrencyOptions,
  loadIndustryOptions,
  loadLeadOptions,
  loadOpportunityOptions,
  loadTaskTypeOptions,
  loadTeamOptions,
  loadUserOptions,
} from "../services/optionsService";

const PRESALES_SECTIONS = [
  { key: "source", title: "Section A: Source Information", subtitle: "Link Lead, Opportunity, or optional Case for auto-population", defaultOpen: true },
  { key: "customer", title: "Section B: Customer Information", subtitle: "Account, contact, industry, and billing/shipping addresses", defaultOpen: true },
  { key: "assignment", title: "Section C: Pre-Sales Assignment", subtitle: "Ownership, technical team, status, priority, and schedule", defaultOpen: true },
  { key: "requirement", title: "Section D: Requirement Details", subtitle: "Functional, technical, and proposed solution scope", defaultOpen: true },
  { key: "technical", title: "Section E: Technical Evaluation", subtitle: "Feasibility, complexity, required products, and risks", defaultOpen: false },
  { key: "commercial", title: "Section F: Commercial Details", subtitle: "Cost, estimated revenue, currency, timeline, and payment terms", defaultOpen: false },
  { key: "documents", title: "Section G: Documents & Activities", subtitle: "Documents, meeting notes, customer discussions, and comments", defaultOpen: false },
];

const PreSalesPage = () => {
  const [sourcePreviewState, setSourcePreviewState] = useState({
    loading: false,
    sourceType: "",
    sourceId: null,
    existingPresales: [],
    meta: null,
  });

  const handleFieldChangeSideEffect = useCallback(
    async ({ field, value, nextFormData, setFormData, setFieldOptions, setFieldSelections }) => {
      if (field.name === "CurrencyId" && value) {
        return;
      }

      let sourceType = nextFormData.SourceType;
      let sourceId = null;

      if (field.name === "SourceType") {
        sourceType = value;
        if (value === "Lead") sourceId = nextFormData.LeadId;
        else if (value === "Opportunity") sourceId = nextFormData.OpportunityId;
        else if (value === "Case") sourceId = nextFormData.CaseId;
      } else if (field.name === "LeadId" && value) {
        sourceType = "Lead";
        sourceId = value;
      } else if (field.name === "OpportunityId" && value) {
        sourceType = "Opportunity";
        sourceId = value;
      } else if (field.name === "CaseId" && value) {
        sourceType = sourceType === "Lead" || sourceType === "Opportunity" ? sourceType : "Case";
        sourceId = sourceType === "Case" ? value : null;
      } else {
        return;
      }

      if (!sourceType || !sourceId) {
        setSourcePreviewState({ loading: false, sourceType: sourceType || "", sourceId: null, existingPresales: [], meta: null });
        return;
      }

      setSourcePreviewState((prev) => ({ ...prev, loading: true, sourceType, sourceId }));
      try {
        const preview = await presalesService.previewSource({ sourceType, sourceId });
        const auto = preview?.autoFill || {};
        setSourcePreviewState({
          loading: false,
          sourceType: preview?.sourceType || sourceType,
          sourceId: preview?.sourceId || sourceId,
          existingPresales: Array.isArray(preview?.existingPresales) ? preview.existingPresales : [],
          meta: auto.meta || null,
        });

        setFormData((prev) => ({
          ...prev,
          SourceType: auto.SourceType || prev.SourceType,
          LeadId: auto.LeadId ?? prev.LeadId,
          OpportunityId: auto.OpportunityId ?? prev.OpportunityId,
          CaseId: auto.CaseId ?? prev.CaseId,
          SourceReferenceNumber: auto.SourceReferenceNumber || prev.SourceReferenceNumber || "",
          AccountId: auto.AccountId ?? prev.AccountId,
          ContactId: auto.ContactId ?? prev.ContactId,
          IndustryId: auto.IndustryId ?? prev.IndustryId,
          ClientName: auto.ClientName || prev.ClientName || "",
          RelatedTo: auto.RelatedTo || prev.RelatedTo || "",
          RequirementTitle: auto.RequirementTitle || prev.RequirementTitle || "",
          CustomerEmail: auto.CustomerEmail || prev.CustomerEmail || "",
          CustomerPhone: auto.CustomerPhone || prev.CustomerPhone || "",
          BillingAddress: auto.BillingAddress || prev.BillingAddress || "",
          ShippingAddress: auto.ShippingAddress || prev.ShippingAddress || "",
          EstimatedRevenue: auto.EstimatedRevenue ?? prev.EstimatedRevenue ?? "",
          Description: prev.Description || auto.Description || "",
          AssignedTo: prev.AssignedTo || auto.AssignedTo || "",
          AssignedFrom: prev.AssignedFrom || auto.AssignedFrom || "",
          OwnerId: prev.OwnerId || auto.OwnerId || "",
          ConversionDate: prev.ConversionDate || new Date().toISOString().slice(0, 16),
        }));

        const preloadedSelections = {};
        if (auto.AccountId && auto.meta?.accountName) {
          preloadedSelections.AccountId = { value: String(auto.AccountId), label: auto.meta.accountName };
        }
        if (auto.ContactId && auto.meta?.contactName) {
          preloadedSelections.ContactId = { value: String(auto.ContactId), label: auto.meta.contactName };
        }
        if (auto.OpportunityId && auto.meta?.opportunityName) {
          preloadedSelections.OpportunityId = {
            value: String(auto.OpportunityId),
            label: `${auto.meta.opportunityNumber ? `[${auto.meta.opportunityNumber}] ` : ""}${auto.meta.opportunityName}`,
          };
        }
        if (Object.keys(preloadedSelections).length > 0) {
          setFieldSelections((prev) => ({ ...prev, ...preloadedSelections }));
          setFieldOptions((prev) => {
            const next = { ...prev };
            Object.entries(preloadedSelections).forEach(([k, opt]) => {
              const existing = next[k] || [];
              next[k] = [opt, ...existing.filter((item) => String(item.value) !== String(opt.value))];
            });
            return next;
          });
        }
      } catch {
        setSourcePreviewState((prev) => ({ ...prev, loading: false }));
      }
    },
    []
  );

  const renderModalHeaderBanner = useCallback(
    ({ formData, selectedRow }) => {
      const effectiveSourceType =
        formData.SourceType ||
        selectedRow?.SourceType ||
        (formData.OpportunityId ? "Opportunity" : formData.LeadId ? "Lead" : formData.CaseId ? "Case" : "");
      const effectiveRef =
        formData.SourceReferenceNumber ||
        selectedRow?.SourceReferenceNumber ||
        selectedRow?.OpportunityNumber ||
        selectedRow?.LeadNumber ||
        selectedRow?.CaseNumber ||
        "";

      if (!effectiveSourceType && !sourcePreviewState.loading && !sourcePreviewState.existingPresales.length) {
        return null;
      }

      return (
        <div className="space-y-2">
          {effectiveSourceType ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/80 px-3.5 py-2 text-xs text-blue-900">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-blue-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                  Converted From: {effectiveSourceType}
                </span>
                {effectiveRef ? (
                  <span className="font-semibold">Ref: {effectiveRef}</span>
                ) : null}
                {(formData.ClientName || selectedRow?.AccountName) ? (
                  <span className="text-blue-700">| Customer: {formData.ClientName || selectedRow?.AccountName}</span>
                ) : null}
              </div>
              {sourcePreviewState.loading ? (
                <span className="font-medium text-blue-700">Loading source details...</span>
              ) : null}
            </div>
          ) : null}

          {!selectedRow?.Id && sourcePreviewState.existingPresales.length > 0 ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              <span className="font-bold">Existing Pre-Sales Found:</span>{" "}
              {sourcePreviewState.existingPresales
                .map((p) => `${p.PresaleNumber || `#${p.Id}`} (${p.Status || "Pending"})`)
                .join(", ")}
            </div>
          ) : null}
        </div>
      );
    },
    [sourcePreviewState]
  );

  return (
    <CrmWorkspace
      title="PreSales"
      description="Pre-Sales requirement gathering, technical feasibility, costing, and solution proposal handover."
      service={presalesService}
      primaryField="RequirementTitle"
      searchPlaceholder="Search by Pre-Sales #, client, requirement title, or opportunity"
      sections={PRESALES_SECTIONS}
      modalMaxWidthClass="max-w-6xl"
      onFieldChangeSideEffect={handleFieldChangeSideEffect}
      renderModalHeaderBanner={renderModalHeaderBanner}
      defaultTableFieldNames={[
        "PresaleNumber",
        "SourceType",
        "ClientName",
        "RequirementTitle",
        "Status",
        "Priority",
        "EstimatedRevenue",
        "AssignedTo",
      ]}
      filters={[
        {
          name: "isActive",
          label: "Active",
          type: "select",
          options: [
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ],
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          options: [
            { value: "Pending", label: "Pending" },
            { value: "In Progress", label: "In Progress" },
            { value: "Technical Review", label: "Technical Review" },
            { value: "Proposal Ready", label: "Proposal Ready" },
            { value: "Approved", label: "Approved" },
            { value: "Completed", label: "Completed" },
          ],
        },
        { name: "assignedTo", label: "Technical Assignee", type: "select", loadOptions: loadUserOptions },
        { name: "createdBy", label: "Created by", type: "select", loadOptions: loadUserOptions },
        { name: "taskTypeId", label: "Task type", type: "select", loadOptions: loadTaskTypeOptions },
      ]}
      rowActions={[
        {
          label: "Convert to Quotation",
          tone: "success",
          isVisible: (row) => !row.QuoteId && row.Status !== "Cancelled",
          confirmMessage: () => "Convert this Pre-Sales record into a CRM Quotation linked to the same Account & Opportunity?",
          run: async (row) => {
            const response = await presalesService.convertToQuote(row.Id, {});
            return response?.data || response;
          },
          successMessage: "Quotation created from Pre-Sales",
          getSuccessNavigation: ({ updatedRecord, isUserPortal }) => {
            const quoteId = Number(updatedRecord?.Id || 0);
            if (!quoteId) return null;
            return `${isUserPortal ? "/user/quotes" : "/Admin/Quotes"}?openId=${quoteId}`;
          },
        },
      ]}
      fields={[
        // Section A: Source Information
        {
          name: "SourceType",
          label: "Source Type",
          section: "source",
          type: "select",
          options: [
            { value: "Lead", label: "Lead" },
            { value: "Opportunity", label: "Opportunity" },
            { value: "Case", label: "Case (Optional)" },
          ],
          placeholder: "Select Source Type",
        },
        {
          name: "LeadId",
          label: "Source Lead",
          section: "source",
          type: "select",
          loadOptions: loadLeadOptions,
          displayKey: "LeadName",
        },
        {
          name: "OpportunityId",
          label: "Source Opportunity",
          section: "source",
          type: "select",
          loadOptions: loadOpportunityOptions,
          displayKey: "OpportunityName",
        },
        {
          name: "CaseId",
          label: "Related Case (Optional)",
          section: "source",
          type: "select",
          loadOptions: loadCaseOptions,
          displayKey: "CaseSubject",
        },
        {
          name: "SourceReferenceNumber",
          label: "Source Reference Number",
          section: "source",
          placeholder: "Auto-filled from selected source",
        },
        {
          name: "ConversionDate",
          label: "Conversion Date",
          section: "source",
          type: "datetime-local",
        },

        // Section B: Customer Information
        {
          name: "AccountId",
          label: "Account",
          section: "customer",
          type: "select",
          loadOptions: loadAccountOptions,
          displayKey: "AccountName",
          autoFillFields: {
            ClientName: { source: "Name" },
            CustomerEmail: { source: "Email" },
            CustomerPhone: { source: "Phone" },
            IndustryId: { source: "IndustryId", label: "IndustryName" },
            BillingAddress: { source: "BillingAddress" },
            ShippingAddress: { source: "ShippingAddress" },
          },
        },
        {
          name: "ContactId",
          label: "Contact Person",
          section: "customer",
          type: "select",
          loadOptions: loadContactOptions,
          displayKey: "ContactName",
          dependsOn: "AccountId",
          requiresParent: false,
          autoFillFields: {
            CustomerEmail: { source: "Email" },
            CustomerPhone: { source: "Phone" },
            AccountId: { source: "AccountId", label: "AccountName" },
          },
        },
        { name: "ClientName", label: "Customer / Company Name", section: "customer", placeholder: "Auto-filled from Account or Lead" },
        { name: "CustomerEmail", label: "Email", section: "customer", type: "email", placeholder: "customer@company.com" },
        { name: "CustomerPhone", label: "Phone", section: "customer", placeholder: "+91 98765 43210" },
        { name: "IndustryId", label: "Industry", section: "customer", type: "select", loadOptions: loadIndustryOptions, displayKey: "IndustryName" },
        { name: "BillingAddress", label: "Billing Address", section: "customer", type: "textarea", rows: 2, fullWidth: true, placeholder: "Auto-filled from Account" },
        { name: "ShippingAddress", label: "Shipping Address", section: "customer", type: "textarea", rows: 2, fullWidth: true, placeholder: "Auto-filled from Account" },

        // Section C: Pre-Sales Assignment
        {
          name: "PresaleNumber",
          label: "Pre-Sales Number",
          section: "assignment",
          placeholder: "Auto-generated (PS-YYYYMM-#####)",
          readOnly: true,
        },
        { name: "OwnerId", label: "Pre-Sales Owner", section: "assignment", type: "select", loadOptions: loadUserOptions, displayKey: "OwnerName" },
        { name: "AssignedTeamId", label: "Assigned Team", section: "assignment", type: "select", loadOptions: loadTeamOptions, displayKey: "AssignedTeamName" },
        { name: "AssignedTo", label: "Assigned Technical Employee", section: "assignment", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedToName" },
        {
          name: "Priority",
          label: "Priority",
          section: "assignment",
          type: "select",
          defaultValue: "Medium",
          options: [
            { value: "Low", label: "Low" },
            { value: "Medium", label: "Medium" },
            { value: "High", label: "High" },
            { value: "Critical", label: "Critical" },
          ],
        },
        {
          name: "Status",
          label: "Status",
          section: "assignment",
          type: "select",
          defaultValue: "Pending",
          options: [
            { value: "Pending", label: "Pending" },
            { value: "In Progress", label: "In Progress" },
            { value: "Technical Review", label: "Technical Review" },
            { value: "Proposal Ready", label: "Proposal Ready" },
            { value: "Approved", label: "Approved" },
            { value: "Completed", label: "Completed" },
            { value: "On Hold", label: "On Hold" },
          ],
        },
        { name: "StartDate", label: "Start Date", section: "assignment", type: "datetime-local" },
        { name: "ETA", label: "Expected Completion Date", section: "assignment", type: "datetime-local" },
        { name: "EndDate", label: "Actual End Date", section: "assignment", type: "datetime-local" },

        // Section D: Requirement Details
        { name: "RequirementTitle", label: "Requirement Title", section: "requirement", placeholder: "ERP Implementation / Cloud Architecture" },
        { name: "TaskTypeId", label: "Task Type", section: "requirement", type: "select", loadOptions: loadTaskTypeOptions, displayKey: "TaskTypeName" },
        { name: "RelatedTo", label: "Scope / Related Topic", section: "requirement", placeholder: "Solution / Module scope" },
        { name: "Hyperscaler", label: "Technology / Platform", section: "requirement", placeholder: "AWS / Azure / GCP / On-Prem" },
        { name: "Description", label: "Requirement Description", section: "requirement", type: "textarea", rows: 3, fullWidth: true },
        { name: "CustomerExpectations", label: "Customer Expectations", section: "requirement", type: "textarea", rows: 2, fullWidth: true },
        { name: "TechnicalRequirements", label: "Technical Requirements", section: "requirement", type: "textarea", rows: 2, fullWidth: true },
        { name: "BusinessRequirements", label: "Business Requirements", section: "requirement", type: "textarea", rows: 2, fullWidth: true },
        { name: "ExistingSystemDetails", label: "Existing System Details", section: "requirement", type: "textarea", rows: 2, fullWidth: true },
        { name: "ProposedSolution", label: "Proposed Solution", section: "requirement", type: "textarea", rows: 3, fullWidth: true },
        { name: "SpecialInstructions", label: "Special Instructions", section: "requirement", type: "textarea", rows: 2, fullWidth: true },

        // Section E: Technical Evaluation
        {
          name: "TechnicalFeasibility",
          label: "Technical Feasibility",
          section: "technical",
          type: "select",
          options: [
            { value: "Feasible", label: "Feasible" },
            { value: "Feasible with Conditions", label: "Feasible with Conditions" },
            { value: "Needs PoC", label: "Needs PoC / Discovery" },
            { value: "Not Feasible", label: "Not Feasible" },
          ],
        },
        {
          name: "ImplementationComplexity",
          label: "Implementation Complexity",
          section: "technical",
          type: "select",
          options: [
            { value: "Low", label: "Low" },
            { value: "Medium", label: "Medium" },
            { value: "High", label: "High" },
            { value: "Very High", label: "Very High" },
          ],
        },
        { name: "EstimatedResources", label: "Estimated Resources", section: "technical", placeholder: "2 Engineers, 1 Architect" },
        { name: "DurationMinutes", label: "Estimated Effort (Minutes)", section: "technical", type: "number", placeholder: "120" },
        { name: "RequiredProductsServices", label: "Required Products / Services / BOQ", section: "technical", type: "textarea", rows: 2, fullWidth: true },
        { name: "TechnicalNotes", label: "Technical Notes", section: "technical", type: "textarea", rows: 2, fullWidth: true },
        { name: "RisksDependencies", label: "Risks and Dependencies", section: "technical", type: "textarea", rows: 2, fullWidth: true },

        // Section F: Commercial Details
        { name: "EstimatedCost", label: "Estimated Cost", section: "commercial", type: "number", placeholder: "150000" },
        { name: "EstimatedRevenue", label: "Estimated Revenue", section: "commercial", type: "number", placeholder: "250000" },
        {
          name: "CurrencyId",
          label: "Currency",
          section: "commercial",
          type: "select",
          loadOptions: loadCurrencyOptions,
          displayKey: "CurrencyName",
          autoFillFields: {
            CurrencyCode: { source: "Code" },
          },
        },
        { name: "CurrencyCode", label: "Currency Code", section: "commercial", placeholder: "INR / USD" },
        { name: "DiscountAmount", label: "Discount Amount", section: "commercial", type: "number", placeholder: "0" },
        { name: "ExpectedDeliveryTimeline", label: "Expected Delivery Timeline", section: "commercial", placeholder: "6-8 Weeks" },
        { name: "PaymentTerms", label: "Payment Terms", section: "commercial", placeholder: "50% Advance, 50% On Delivery" },
        {
          name: "ApprovalStatus",
          label: "Approval Status",
          section: "commercial",
          type: "select",
          defaultValue: "Pending",
          options: [
            { value: "Pending", label: "Pending" },
            { value: "Approved", label: "Approved" },
            { value: "Revision Requested", label: "Revision Requested" },
            { value: "Rejected", label: "Rejected" },
          ],
        },
        { name: "CommercialNotes", label: "Commercial Notes", section: "commercial", type: "textarea", rows: 2, fullWidth: true },

        // Section G: Documents & Activities
        {
          name: "FollowUpTriggerStatus",
          label: "Follow-up Activity Status",
          section: "documents",
          type: "select",
          defaultValue: "Open",
          options: [
            { value: "Open", label: "Open" },
            { value: "Scheduled", label: "Follow-up Scheduled" },
            { value: "Awaiting Customer", label: "Awaiting Customer" },
            { value: "Closed", label: "Closed" },
          ],
        },
        { name: "AssignedFrom", label: "Handover Requested By", section: "documents", type: "select", loadOptions: loadUserOptions, displayKey: "AssignedFromName" },
        { name: "Documents", label: "Attachments / Proposal Document Links", section: "documents", type: "textarea", rows: 2, fullWidth: true, placeholder: "Links or document references" },
        { name: "MeetingNotes", label: "Meeting Notes", section: "documents", type: "textarea", rows: 2, fullWidth: true },
        { name: "CustomerDiscussions", label: "Customer Discussions", section: "documents", type: "textarea", rows: 2, fullWidth: true },
        { name: "DetailedSummary", label: "Follow-up Activities & Summary", section: "documents", type: "textarea", rows: 2, fullWidth: true },
        { name: "Comments", label: "Internal Comments", section: "documents", type: "textarea", rows: 2, fullWidth: true },

        { name: "IsActive", label: "Active", section: "documents", type: "checkbox", defaultValue: true },
        { name: "IsDeleted", label: "Deleted", section: "documents", type: "checkbox", defaultValue: false },
        { name: "Flag", label: "Flagged", section: "documents", type: "checkbox", defaultValue: false },
      ]}
    />
  );
};

export default PreSalesPage;
