import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  BoltIcon,
  ListBulletIcon,
  PlusIcon,
  SparklesIcon,
  Squares2X2Icon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { dynamicCrmService } from "../services/dynamicCrmService";
import { salesStageService } from "../services/masterDataService";
import { emitCrmChange, subscribeCrmChanges } from "../utils/crmSync";

const CRM_MODULES = [
  { key: "leads", label: "Leads", picklistFields: ["Status"] },
  { key: "opportunities", label: "Opportunities", picklistFields: ["Status"] },
  { key: "accounts", label: "Accounts", picklistFields: [] },
  { key: "contacts", label: "Contacts", picklistFields: [] },
  { key: "activities", label: "Activities", picklistFields: ["Type", "Status", "Priority"] },
  { key: "cases", label: "Cases", picklistFields: ["Status", "Priority"] },
  { key: "quotes", label: "Quotes", picklistFields: ["Status"] },
  { key: "invoices", label: "Invoices", picklistFields: ["PaymentStatus"] },
  { key: "payments", label: "Payments", picklistFields: ["Status"] },
  { key: "presales", label: "PreSales", picklistFields: ["Status"] },
  { key: "retentions", label: "Retentions", picklistFields: ["Status"] },
];

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "select", label: "Dropdown (Select)" },
  { value: "date", label: "Date" },
  { value: "datetime-local", label: "Date & Time" },
  { value: "textarea", label: "Long Text (Textarea)" },
  { value: "email", label: "Email" },
  { value: "checkbox", label: "Checkbox (Yes/No)" },
];

const PICKLIST_COLORS = ["slate", "sky", "emerald", "amber", "rose", "indigo"];

const EMPTY_FIELD_FORM = {
  label: "",
  fieldKey: "",
  fieldType: "text",
  optionsText: "",
  placeholder: "",
  defaultValue: "",
  isRequired: false,
  showInTable: true,
  sortOrder: 0,
};

const EMPTY_PICKLIST_FORM = {
  fieldName: "Status",
  optionLabel: "",
  optionValue: "",
  color: "sky",
  sortOrder: 0,
  isDefault: false,
};

const EMPTY_STAGE_FORM = {
  Name: "",
  SortOrder: 0,
  IsWon: false,
  IsLost: false,
};

export default function DynamicCrmStudioPage() {
  const [activeTab, setActiveTab] = useState("fields");
  const [selectedModule, setSelectedModule] = useState("leads");
  const [loading, setLoading] = useState(true);

  const [customFields, setCustomFields] = useState([]);
  const [picklists, setPicklists] = useState([]);
  const [salesStages, setSalesStages] = useState([]);
  const [automationConfig, setAutomationConfig] = useState(null);
  const [savingAutomation, setSavingAutomation] = useState(false);

  const [fieldForm, setFieldForm] = useState(EMPTY_FIELD_FORM);
  const [editingFieldId, setEditingFieldId] = useState(null);

  const [picklistForm, setPicklistForm] = useState(EMPTY_PICKLIST_FORM);
  const [stageForm, setStageForm] = useState(EMPTY_STAGE_FORM);
  const [editingStageId, setEditingStageId] = useState(null);

  const currentModuleMeta = useMemo(
    () => CRM_MODULES.find((m) => m.key === selectedModule) || CRM_MODULES[0],
    [selectedModule]
  );

  useEffect(() => {
    const defaultPicklistField = currentModuleMeta.picklistFields[0] || "Status";
    setPicklistForm((prev) => ({ ...prev, fieldName: defaultPicklistField }));
  }, [currentModuleMeta]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [schema, autoCfg] = await Promise.all([
        dynamicCrmService.getSchema(),
        dynamicCrmService.getAutomationConfig().catch(() => null),
      ]);
      setCustomFields(schema?.customFields || []);
      setPicklists(schema?.picklists || []);
      setSalesStages(schema?.salesStages || []);
      if (autoCfg) {
        setAutomationConfig(autoCfg);
      }
    } catch (error) {
      console.error("Failed to load dynamic CRM config:", error);
      toast.error(error.response?.data?.message || "Failed to load dynamic CRM settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    return subscribeCrmChanges(loadAll);
  }, [loadAll]);

  const moduleFields = useMemo(
    () => customFields.filter((f) => String(f.ModuleKey).toLowerCase() === selectedModule),
    [customFields, selectedModule]
  );

  const modulePicklists = useMemo(
    () => picklists.filter((p) => String(p.ModuleKey).toLowerCase() === selectedModule),
    [picklists, selectedModule]
  );

  const handleSaveField = async (e) => {
    e.preventDefault();
    if (!fieldForm.label.trim()) {
      toast.error("Field label is required");
      return;
    }

    const payload = {
      moduleKey: selectedModule,
      label: fieldForm.label.trim(),
      fieldKey: fieldForm.fieldKey.trim() || undefined,
      fieldType: fieldForm.fieldType,
      options:
        fieldForm.fieldType === "select"
          ? fieldForm.optionsText
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean)
          : [],
      placeholder: fieldForm.placeholder.trim(),
      defaultValue: fieldForm.defaultValue,
      isRequired: fieldForm.isRequired,
      showInTable: fieldForm.showInTable,
      sortOrder: Number(fieldForm.sortOrder || 0),
    };

    try {
      if (editingFieldId) {
        await dynamicCrmService.updateField(editingFieldId, payload);
        toast.success("Custom field updated");
      } else {
        await dynamicCrmService.createField(payload);
        toast.success(`Custom field added to ${currentModuleMeta.label}`);
      }
      setFieldForm(EMPTY_FIELD_FORM);
      setEditingFieldId(null);
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save custom field");
    }
  };

  const handleEditField = (field) => {
    setEditingFieldId(field.Id);
    setSelectedModule(String(field.ModuleKey).toLowerCase());
    setFieldForm({
      label: field.Label || "",
      fieldKey: field.FieldKey || "",
      fieldType: field.FieldType || "text",
      optionsText: Array.isArray(field.Options)
        ? field.Options.map((o) => o.label || o.value || o).join(", ")
        : "",
      placeholder: field.Placeholder || "",
      defaultValue: field.DefaultValue || "",
      isRequired: Boolean(field.IsRequired),
      showInTable: Boolean(field.ShowInTable),
      sortOrder: Number(field.SortOrder || 0),
    });
  };

  const handleDeleteField = async (id) => {
    if (!window.confirm("Remove this custom field from forms and tables?")) return;
    try {
      await dynamicCrmService.deleteField(id);
      toast.success("Custom field removed");
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete field");
    }
  };

  const handleCreatePicklist = async (e) => {
    e.preventDefault();
    const label = picklistForm.optionLabel.trim();
    const value = (picklistForm.optionValue || label).trim();
    if (!label || !value) {
      toast.error("Option label is required");
      return;
    }

    try {
      await dynamicCrmService.createPicklist({
        moduleKey: selectedModule,
        fieldName: picklistForm.fieldName,
        optionLabel: label,
        optionValue: value,
        color: picklistForm.color,
        sortOrder: Number(picklistForm.sortOrder || 0),
        isDefault: picklistForm.isDefault,
      });
      toast.success("Picklist option added");
      setPicklistForm((prev) => ({ ...EMPTY_PICKLIST_FORM, fieldName: prev.fieldName }));
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add picklist option");
    }
  };

  const handleDeletePicklist = async (id) => {
    if (!window.confirm("Delete this picklist option?")) return;
    try {
      await dynamicCrmService.deletePicklist(id);
      toast.success("Picklist option removed");
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete picklist option");
    }
  };

  const handleSeedDefaults = async () => {
    try {
      const result = await dynamicCrmService.seedDefaultPicklists();
      toast.success(result?.message || "Default picklists seeded");
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to seed defaults");
    }
  };

  const handleSaveStage = async (e) => {
    e.preventDefault();
    if (!stageForm.Name.trim()) {
      toast.error("Stage name is required");
      return;
    }
    if (stageForm.IsWon && stageForm.IsLost) {
      toast.error("A stage cannot be both Won and Lost");
      return;
    }

    try {
      const payload = {
        Name: stageForm.Name.trim(),
        SortOrder: Number(stageForm.SortOrder || 0),
        IsWon: Boolean(stageForm.IsWon),
        IsLost: Boolean(stageForm.IsLost),
      };
      if (editingStageId) {
        await salesStageService.update(editingStageId, payload);
        toast.success("Sales stage updated");
      } else {
        await salesStageService.create(payload);
        toast.success("Sales stage added");
      }
      emitCrmChange({ entity: "sales-stages", action: "save" });
      setStageForm(EMPTY_STAGE_FORM);
      setEditingStageId(null);
      await loadAll();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save sales stage");
    }
  };

  const handleSaveAutomation = async (e) => {
    e.preventDefault();
    if (!automationConfig) return;
    setSavingAutomation(true);
    try {
      const updated = await dynamicCrmService.updateAutomationConfig(automationConfig);
      setAutomationConfig(updated);
      toast.success("Automation rules updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update automation rules");
    } finally {
      setSavingAutomation(false);
    }
  };

  const toggleAutoRule = (key, subKey = "enabled", value) => {
    setAutomationConfig((prev) => ({
      ...(prev || {}),
      [key]: {
        ...(prev?.[key] || {}),
        [subKey]: value,
      },
    }));
  };

  return (
    <div className="w-full p-3 sm:p-4 space-y-4">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">CRM Builder</p>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Dynamic CRM Studio</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure custom fields, dynamic statuses/picklists, pipeline stages, and automation rules live
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium bg-white text-gray-700 hover:bg-gray-50"
          >
            <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/Admin/Opportunities"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            Open Pipeline
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-2 flex flex-wrap gap-2">
        {[
          { key: "fields", label: "Custom Fields Builder", icon: Squares2X2Icon },
          { key: "picklists", label: "Picklists & Pipeline Stages", icon: ListBulletIcon },
          { key: "automation", label: "Automation Rules", icon: BoltIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Module Selector (for Fields & Picklists tabs) */}
      {activeTab !== "automation" && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">
            Select Target CRM Module
          </p>
          <div className="flex flex-wrap gap-2">
            {CRM_MODULES.map((mod) => {
              const selected = selectedModule === mod.key;
              const fieldCount = customFields.filter(
                (f) => String(f.ModuleKey).toLowerCase() === mod.key
              ).length;
              return (
                <button
                  key={mod.key}
                  type="button"
                  onClick={() => {
                    setSelectedModule(mod.key);
                    setEditingFieldId(null);
                    setFieldForm(EMPTY_FIELD_FORM);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    selected
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <span>{mod.label}</span>
                  {fieldCount > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${selected ? "bg-white/20" : "bg-blue-100 text-blue-700"}`}>
                      {fieldCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 1: CUSTOM FIELDS BUILDER */}
      {activeTab === "fields" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveField}
            className="erp-form-scope bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3 lg:col-span-1"
          >
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <PlusIcon className="h-5 w-5 text-blue-600" />
              {editingFieldId ? "Edit Custom Field" : `Add Field to ${currentModuleMeta.label}`}
            </h2>

            <div>
              <label className="erp-form-label">Field Label *</label>
              <input
                type="text"
                required
                value={fieldForm.label}
                onChange={(e) => setFieldForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="e.g., GST Number, Decision Timeline"
                className="w-full"
              />
            </div>

            {!editingFieldId && (
              <div>
                <label className="erp-form-label">
                  Field Key (auto-generated if blank)
                </label>
                <input
                  type="text"
                  value={fieldForm.fieldKey}
                  onChange={(e) => setFieldForm((p) => ({ ...p, fieldKey: e.target.value }))}
                  placeholder="e.g., gst_number"
                  className="w-full font-mono"
                />
              </div>
            )}

            <div>
              <label className="erp-form-label">Field Type</label>
              <select
                value={fieldForm.fieldType}
                onChange={(e) => setFieldForm((p) => ({ ...p, fieldType: e.target.value }))}
                className="w-full"
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {fieldForm.fieldType === "select" && (
              <div>
                <label className="erp-form-label">
                  Dropdown Options (comma-separated)
                </label>
                <input
                  type="text"
                  value={fieldForm.optionsText}
                  onChange={(e) => setFieldForm((p) => ({ ...p, optionsText: e.target.value }))}
                  placeholder="Immediate, This Quarter, Next Quarter"
                  className="w-full"
                />
              </div>
            )}

            <div className="erp-form-grid">
              <div className="lg:col-span-2">
                <label className="erp-form-label">Placeholder</label>
                <input
                  type="text"
                  value={fieldForm.placeholder}
                  onChange={(e) => setFieldForm((p) => ({ ...p, placeholder: e.target.value }))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="erp-form-label">Sort Order</label>
                <input
                  type="number"
                  value={fieldForm.sortOrder}
                  onChange={(e) => setFieldForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="erp-form-checkbox">
                <input
                  type="checkbox"
                  checked={fieldForm.isRequired}
                  onChange={(e) => setFieldForm((p) => ({ ...p, isRequired: e.target.checked }))}
                />
                <span>Required on forms</span>
              </label>
              <label className="erp-form-checkbox">
                <input
                  type="checkbox"
                  checked={fieldForm.showInTable}
                  onChange={(e) => setFieldForm((p) => ({ ...p, showInTable: e.target.checked }))}
                />
                <span>Show column in table view by default</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              {editingFieldId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFieldId(null);
                    setFieldForm(EMPTY_FIELD_FORM);
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700"
              >
                {editingFieldId ? "Update Field" : "Add Field"}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 lg:col-span-2">
            <h2 className="text-base font-bold text-gray-900 mb-4">
              Active Custom Fields in {currentModuleMeta.label} ({moduleFields.length})
            </h2>

            {moduleFields.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
                No custom fields configured for {currentModuleMeta.label} yet. Add one on the left to automatically inject it into {currentModuleMeta.label} forms and tables.
              </div>
            ) : (
              <div className="space-y-3">
                {moduleFields.map((field) => (
                  <div
                    key={field.Id}
                    className="rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-900">{field.Label}</span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                          {field.FieldKey}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                          {field.FieldType}
                        </span>
                        {field.IsRequired && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-medium">
                            Required
                          </span>
                        )}
                      </div>
                      {field.FieldType === "select" && Array.isArray(field.Options) && field.Options.length > 0 && (
                        <p className="text-xs text-gray-500 mt-1">
                          Options: {field.Options.map((o) => o.label || o.value).join(", ")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditField(field)}
                        className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteField(field.Id)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        title="Delete field"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PICKLISTS & PIPELINE STAGES */}
      {activeTab === "picklists" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreatePicklist}
              className="erp-form-scope bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900">
                  Add Picklist Option ({currentModuleMeta.label})
                </h2>
              </div>

              <div>
                <label className="erp-form-label">Target Field</label>
                <input
                  type="text"
                  value={picklistForm.fieldName}
                  onChange={(e) => setPicklistForm((p) => ({ ...p, fieldName: e.target.value }))}
                  placeholder="Status / Priority / Type"
                  className="w-full"
                />
                {currentModuleMeta.picklistFields.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {currentModuleMeta.picklistFields.map((pf) => (
                      <button
                        key={pf}
                        type="button"
                        onClick={() => setPicklistForm((p) => ({ ...p, fieldName: pf }))}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          picklistForm.fieldName === pf
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {pf}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="erp-form-label">Display Label *</label>
                <input
                  type="text"
                  required
                  value={picklistForm.optionLabel}
                  onChange={(e) => setPicklistForm((p) => ({ ...p, optionLabel: e.target.value }))}
                  placeholder="e.g., Proposal Sent, Escalated"
                  className="w-full"
                />
              </div>

              <div className="erp-form-grid">
                <div>
                  <label className="erp-form-label">Stored Value</label>
                  <input
                    type="text"
                    value={picklistForm.optionValue}
                    onChange={(e) => setPicklistForm((p) => ({ ...p, optionValue: e.target.value }))}
                    placeholder="Auto from label"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="erp-form-label">Sort Order</label>
                  <input
                    type="number"
                    value={picklistForm.sortOrder}
                    onChange={(e) => setPicklistForm((p) => ({ ...p, sortOrder: e.target.value }))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="erp-form-label">Badge Tone</label>
                  <select
                    value={picklistForm.color}
                    onChange={(e) => setPicklistForm((p) => ({ ...p, color: e.target.value }))}
                    className="w-full"
                  >
                    {PICKLIST_COLORS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="btn-brand-primary w-full px-4 py-2 text-white rounded-lg text-xs font-semibold"
              >
                Add Picklist Option
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    Dynamic Picklists for {currentModuleMeta.label} ({modulePicklists.length})
                  </h2>
                  <p className="text-xs text-gray-500">
                    When present, these replace hardcoded status/priority/type dropdowns across CRM forms, filters, and Kanban boards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSeedDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <SparklesIcon className="h-4 w-4 text-amber-500" />
                  Seed All Defaults
                </button>
              </div>

              {modulePicklists.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
                  No custom picklist options stored for {currentModuleMeta.label} yet (using built-in defaults). Click &ldquo;Seed All Defaults&rdquo; to customize them.
                </div>
              ) : (
                <div className="space-y-2">
                  {modulePicklists.map((item) => (
                    <div
                      key={item.Id}
                      className="rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {item.FieldName}
                        </span>
                        <span className="font-semibold text-sm text-gray-900">{item.OptionLabel}</span>
                        <span className="text-xs font-mono text-gray-500">({item.OptionValue})</span>
                        <span className="text-xs text-gray-400">#{item.SortOrder ?? 0}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePicklist(item.Id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pipeline Sales Stages Manager */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Opportunity Pipeline Sales Stages ({salesStages.length})
                </h2>
                <p className="text-xs text-gray-500">
                  Stages dynamically power the Opportunities Kanban board columns, sort order, and Won/Lost transitions.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveStage} className="erp-form-scope erp-form-grid items-end mb-5 bg-slate-50/70 dark:bg-slate-800/50 p-4 rounded-xl border border-gray-200 dark:border-slate-700">
              <div>
                <label className="erp-form-label">Stage Name *</label>
                <input
                  type="text"
                  required
                  value={stageForm.Name}
                  onChange={(e) => setStageForm((p) => ({ ...p, Name: e.target.value }))}
                  placeholder="e.g., Discovery, Proposal, Negotiation"
                  className="w-full"
                />
              </div>
              <div>
                <label className="erp-form-label">Order</label>
                <input
                  type="number"
                  value={stageForm.SortOrder}
                  onChange={(e) => setStageForm((p) => ({ ...p, SortOrder: e.target.value }))}
                  className="w-full"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <label className="erp-form-checkbox text-emerald-700">
                    <input
                      type="checkbox"
                      checked={stageForm.IsWon}
                      onChange={(e) => setStageForm((p) => ({ ...p, IsWon: e.target.checked, IsLost: false }))}
                    />
                    <span>Won</span>
                  </label>
                  <label className="erp-form-checkbox text-rose-700">
                    <input
                      type="checkbox"
                      checked={stageForm.IsLost}
                      onChange={(e) => setStageForm((p) => ({ ...p, IsLost: e.target.checked, IsWon: false }))}
                    />
                    <span>Lost</span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="btn-brand-primary px-4 py-1.5 text-white rounded-md text-xs font-semibold"
                >
                  {editingStageId ? "Update Stage" : "Add Stage"}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {salesStages.map((stage) => (
                <div
                  key={stage.Id}
                  className="rounded-xl border border-gray-200 p-4 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{stage.Name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Order: {stage.SortOrder ?? 0}
                      {stage.IsWon ? " · Marks Won" : stage.IsLost ? " · Marks Lost" : " · Open Pipeline"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStageId(stage.Id);
                      setStageForm({
                        Name: stage.Name || "",
                        SortOrder: stage.SortOrder ?? 0,
                        IsWon: Boolean(stage.IsWon),
                        IsLost: Boolean(stage.IsLost),
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATION RULES UI */}
      {activeTab === "automation" && (
        <form onSubmit={handleSaveAutomation} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
            <div className="flex items-center gap-2">
              <AdjustmentsHorizontalIcon className="h-5 w-5 text-blue-600" />
              <div>
                <h2 className="text-base font-bold text-gray-900">CRM Automation Rules</h2>
                <p className="text-xs text-gray-500">
                  Enable, tune, or disable automated assignment, scoring, SLAs, and reminder jobs per company
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingAutomation || !automationConfig}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {savingAutomation ? "Saving..." : "Save Automation Config"}
            </button>
          </div>

          {!automationConfig ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              Automation configuration unavailable for the current account/company.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: "leadAutoAssign", title: "Lead Auto-Assignment", desc: "Automatically route incoming unassigned leads to active reps." },
                { key: "leadScoring", title: "Dynamic Lead Scoring", desc: "Score leads automatically based on completeness, source, and progress." },
                { key: "wonOpportunityAutoQuote", title: "Won Opportunity Notification / Quote Flow", desc: "Trigger commercial follow-up when opportunities close Won." },
                { key: "quoteExpiry", title: "Quote Expiry Monitoring", desc: "Mark expired quotations automatically past ValidTillDate." },
                { key: "retentionReminder", title: "Retention Reminders", desc: "Send reminders for upcoming renewal/upsell action dates." },
                { key: "activityReminder", title: "Activity Reminders", desc: "Notify owners before scheduled calls, emails, and meetings." },
              ].map((rule) => (
                <label
                  key={rule.key}
                  className="rounded-xl border border-gray-200 p-4 flex items-start justify-between gap-4 cursor-pointer hover:border-blue-300"
                >
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{rule.title}</p>
                    <p className="text-xs text-gray-500 mt-1">{rule.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4 mt-1"
                    checked={Boolean(automationConfig?.[rule.key]?.enabled)}
                    onChange={(e) => toggleAutoRule(rule.key, "enabled", e.target.checked)}
                  />
                </label>
              ))}

              <div className="rounded-xl border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-gray-900">Stale Lead Check</p>
                    <p className="text-xs text-gray-500">Remind owners when leads remain untouched.</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={Boolean(automationConfig?.staleLeadCheck?.enabled)}
                    onChange={(e) => toggleAutoRule("staleLeadCheck", "enabled", e.target.checked)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Stale Days Threshold</label>
                  <input
                    type="number"
                    min="1"
                    value={automationConfig?.staleLeadCheck?.staleDays ?? 5}
                    onChange={(e) => toggleAutoRule("staleLeadCheck", "staleDays", Number(e.target.value))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-gray-900">Stale Opportunity Check</p>
                    <p className="text-xs text-gray-500">Flag deals stalled in pipeline.</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={Boolean(automationConfig?.opportunityStaleCheck?.enabled)}
                    onChange={(e) => toggleAutoRule("opportunityStaleCheck", "enabled", e.target.checked)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Stale Days Threshold</label>
                  <input
                    type="number"
                    min="1"
                    value={automationConfig?.opportunityStaleCheck?.staleDays ?? 10}
                    onChange={(e) => toggleAutoRule("opportunityStaleCheck", "staleDays", Number(e.target.value))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-gray-900">Pre-Sales Reminder</p>
                    <p className="text-xs text-gray-500">Notify presales assignee ahead of ETA.</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={Boolean(automationConfig?.presalesReminder?.enabled)}
                    onChange={(e) => toggleAutoRule("presalesReminder", "enabled", e.target.checked)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Hours Before ETA</label>
                  <input
                    type="number"
                    min="1"
                    value={automationConfig?.presalesReminder?.hoursBefore ?? 24}
                    onChange={(e) => toggleAutoRule("presalesReminder", "hoursBefore", Number(e.target.value))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-gray-900">Case SLA & Escalation</p>
                    <p className="text-xs text-gray-500">Escalate unresolved cases after SLA hours.</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={Boolean(automationConfig?.caseSla?.enabled)}
                    onChange={(e) => toggleAutoRule("caseSla", "enabled", e.target.checked)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Escalation After (Hours)</label>
                  <input
                    type="number"
                    min="1"
                    value={automationConfig?.caseSla?.escalationAfterHours ?? 24}
                    onChange={(e) => toggleAutoRule("caseSla", "escalationAfterHours", Number(e.target.value))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
