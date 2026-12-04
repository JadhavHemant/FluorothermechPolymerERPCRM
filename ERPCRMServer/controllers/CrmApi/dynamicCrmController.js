const { appPool } = require("../../config/db");
const { DynamicCrm } = require("../../Models/CrmModels/DynamicCrm");
const { resolveCompanyScope, toInt } = require("../../utils/companyScope");
const { isPrivilegedUser } = require("../../utils/hierarchyAccess");

let schemaReadyPromise = null;
const ensureSchemaReady = async () => {
  if (!schemaReadyPromise) {
    schemaReadyPromise = DynamicCrm().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
};

const SUPPORTED_MODULES = [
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

const DEFAULT_PICKLISTS = [
  // Leads
  { moduleKey: "leads", fieldName: "Status", optionValue: "New", optionLabel: "New Lead", color: "sky", sortOrder: 1, isDefault: true },
  { moduleKey: "leads", fieldName: "Status", optionValue: "Contacted", optionLabel: "Contacted", color: "amber", sortOrder: 2 },
  { moduleKey: "leads", fieldName: "Status", optionValue: "Qualified", optionLabel: "Qualified", color: "emerald", sortOrder: 3 },
  { moduleKey: "leads", fieldName: "Status", optionValue: "Disqualified", optionLabel: "Disqualified", color: "rose", sortOrder: 4 },
  // Opportunities
  { moduleKey: "opportunities", fieldName: "Status", optionValue: "Open", optionLabel: "Open", color: "sky", sortOrder: 1, isDefault: true },
  { moduleKey: "opportunities", fieldName: "Status", optionValue: "Won", optionLabel: "Closed Won", color: "emerald", sortOrder: 2 },
  { moduleKey: "opportunities", fieldName: "Status", optionValue: "Lost", optionLabel: "Closed Lost", color: "rose", sortOrder: 3 },
  // Activities
  { moduleKey: "activities", fieldName: "Type", optionValue: "Call", optionLabel: "Call", color: "sky", sortOrder: 1, isDefault: true },
  { moduleKey: "activities", fieldName: "Type", optionValue: "Email", optionLabel: "Email", color: "indigo", sortOrder: 2 },
  { moduleKey: "activities", fieldName: "Type", optionValue: "Meeting", optionLabel: "Meeting", color: "emerald", sortOrder: 3 },
  { moduleKey: "activities", fieldName: "Type", optionValue: "Task", optionLabel: "Task", color: "amber", sortOrder: 4 },
  { moduleKey: "activities", fieldName: "Status", optionValue: "Pending", optionLabel: "Pending", color: "amber", sortOrder: 1, isDefault: true },
  { moduleKey: "activities", fieldName: "Status", optionValue: "Completed", optionLabel: "Completed", color: "emerald", sortOrder: 2 },
  { moduleKey: "activities", fieldName: "Priority", optionValue: "Low", optionLabel: "Low", color: "slate", sortOrder: 1 },
  { moduleKey: "activities", fieldName: "Priority", optionValue: "Medium", optionLabel: "Medium", color: "amber", sortOrder: 2, isDefault: true },
  { moduleKey: "activities", fieldName: "Priority", optionValue: "High", optionLabel: "High", color: "rose", sortOrder: 3 },
  // Cases
  { moduleKey: "cases", fieldName: "Status", optionValue: "Open", optionLabel: "Open", color: "sky", sortOrder: 1, isDefault: true },
  { moduleKey: "cases", fieldName: "Status", optionValue: "In Progress", optionLabel: "In Progress", color: "amber", sortOrder: 2 },
  { moduleKey: "cases", fieldName: "Status", optionValue: "Closed", optionLabel: "Closed", color: "emerald", sortOrder: 3 },
  { moduleKey: "cases", fieldName: "Priority", optionValue: "Low", optionLabel: "Low", color: "slate", sortOrder: 1 },
  { moduleKey: "cases", fieldName: "Priority", optionValue: "Medium", optionLabel: "Medium", color: "amber", sortOrder: 2, isDefault: true },
  { moduleKey: "cases", fieldName: "Priority", optionValue: "High", optionLabel: "High", color: "rose", sortOrder: 3 },
  { moduleKey: "cases", fieldName: "Priority", optionValue: "Urgent", optionLabel: "Urgent", color: "rose", sortOrder: 4 },
  // Quotes
  { moduleKey: "quotes", fieldName: "Status", optionValue: "Draft", optionLabel: "Draft", color: "slate", sortOrder: 1, isDefault: true },
  { moduleKey: "quotes", fieldName: "Status", optionValue: "Sent", optionLabel: "Sent", color: "sky", sortOrder: 2 },
  { moduleKey: "quotes", fieldName: "Status", optionValue: "Accepted", optionLabel: "Accepted", color: "emerald", sortOrder: 3 },
  { moduleKey: "quotes", fieldName: "Status", optionValue: "Invoiced", optionLabel: "Invoiced", color: "indigo", sortOrder: 4 },
  { moduleKey: "quotes", fieldName: "Status", optionValue: "Rejected", optionLabel: "Rejected", color: "rose", sortOrder: 5 },
  // Invoices
  { moduleKey: "invoices", fieldName: "PaymentStatus", optionValue: "Pending", optionLabel: "Pending", color: "amber", sortOrder: 1, isDefault: true },
  { moduleKey: "invoices", fieldName: "PaymentStatus", optionValue: "Partial", optionLabel: "Partial", color: "sky", sortOrder: 2 },
  { moduleKey: "invoices", fieldName: "PaymentStatus", optionValue: "Paid", optionLabel: "Paid", color: "emerald", sortOrder: 3 },
  { moduleKey: "invoices", fieldName: "PaymentStatus", optionValue: "Overdue", optionLabel: "Overdue", color: "rose", sortOrder: 4 },
  // Payments
  { moduleKey: "payments", fieldName: "Status", optionValue: "Pending", optionLabel: "Pending", color: "amber", sortOrder: 1, isDefault: true },
  { moduleKey: "payments", fieldName: "Status", optionValue: "Received", optionLabel: "Received", color: "emerald", sortOrder: 2 },
  { moduleKey: "payments", fieldName: "Status", optionValue: "Failed", optionLabel: "Failed", color: "rose", sortOrder: 3 },
  // PreSales
  { moduleKey: "presales", fieldName: "Status", optionValue: "Pending", optionLabel: "Pending", color: "amber", sortOrder: 1, isDefault: true },
  { moduleKey: "presales", fieldName: "Status", optionValue: "In Progress", optionLabel: "In Progress", color: "sky", sortOrder: 2 },
  { moduleKey: "presales", fieldName: "Status", optionValue: "Completed", optionLabel: "Completed", color: "emerald", sortOrder: 3 },
  // Retentions
  { moduleKey: "retentions", fieldName: "Status", optionValue: "Planned", optionLabel: "Planned", color: "slate", sortOrder: 1, isDefault: true },
  { moduleKey: "retentions", fieldName: "Status", optionValue: "In Progress", optionLabel: "In Progress", color: "amber", sortOrder: 2 },
  { moduleKey: "retentions", fieldName: "Status", optionValue: "Completed", optionLabel: "Completed", color: "emerald", sortOrder: 3 },
];

const ALLOWED_FIELD_TYPES = new Set([
  "text",
  "number",
  "date",
  "datetime-local",
  "select",
  "checkbox",
  "textarea",
  "email",
]);

const sanitizeFieldKey = (value) =>
  String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

const normalizeOptions = (options) => {
  if (Array.isArray(options)) {
    return options
      .map((item) => {
        if (typeof item === "string" || typeof item === "number") {
          const val = String(item).trim();
          return val ? { value: val, label: val } : null;
        }
        const value = String(item?.value ?? item?.label ?? "").trim();
        const label = String(item?.label ?? item?.value ?? "").trim();
        return value ? { value, label } : null;
      })
      .filter(Boolean);
  }
  if (typeof options === "string") {
    return options
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => ({ value: item, label: item }));
  }
  return [];
};

const requireAdminAccess = (req, res) => {
  if (isPrivilegedUser(req.user)) {
    return true;
  }
  res.status(403).json({ message: "Admin privileges required to configure dynamic CRM settings" });
  return false;
};

const getEffectiveCompanyId = async (req, requestedCompanyId) => {
  const scope = resolveCompanyScope({
    req,
    requestedCompanyId,
    allowAllForSuperAdmin: true,
  });
  if (!scope.ok) {
    return scope;
  }

  if (scope.companyId != null) {
    return scope;
  }

  const fallbackResult = await appPool.query(
    `SELECT "Id" FROM "Companies" WHERE COALESCE("IsDelete", FALSE) = FALSE ORDER BY "Id" ASC LIMIT 1`
  );
  return {
    ...scope,
    companyId: fallbackResult.rows[0]?.Id ?? null,
  };
};

const getModuleSchema = async (req, res) => {
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const moduleKey = String(req.query.moduleKey || "").trim().toLowerCase();
    const fieldValues = [];
    const fieldWhere = [`COALESCE("IsDeleted", FALSE) = FALSE`, `COALESCE("IsActive", TRUE) = TRUE`];
    const picklistValues = [];
    const picklistWhere = [`COALESCE("IsDeleted", FALSE) = FALSE`, `COALESCE("IsActive", TRUE) = TRUE`];

    if (scope.companyId != null) {
      const idx = fieldValues.push(scope.companyId);
      fieldWhere.push(`("CompanyId" = $${idx} OR "CompanyId" IS NULL)`);
      const pIdx = picklistValues.push(scope.companyId);
      picklistWhere.push(`("CompanyId" = $${pIdx} OR "CompanyId" IS NULL)`);
    }

    if (moduleKey) {
      const mIdx = fieldValues.push(moduleKey);
      fieldWhere.push(`LOWER("ModuleKey") = $${mIdx}`);
      const pmIdx = picklistValues.push(moduleKey);
      picklistWhere.push(`LOWER("ModuleKey") = $${pmIdx}`);
    }

    const [customFieldsRes, picklistsRes, salesStagesRes] = await Promise.all([
      appPool.query(
        `
          SELECT *
          FROM "CrmCustomFields"
          WHERE ${fieldWhere.join(" AND ")}
          ORDER BY COALESCE("SortOrder", 0) ASC, "Id" ASC;
        `,
        fieldValues
      ),
      appPool.query(
        `
          SELECT *
          FROM "CrmPicklists"
          WHERE ${picklistWhere.join(" AND ")}
          ORDER BY COALESCE("SortOrder", 0) ASC, "Id" ASC;
        `,
        picklistValues
      ),
      appPool.query(
        `
          SELECT *
          FROM "SalesStages"
          WHERE COALESCE("IsDeleted", FALSE) = FALSE
            AND COALESCE("IsActive", TRUE) = TRUE
          ORDER BY COALESCE("SortOrder", 0) ASC, "Name" ASC;
        `
      ),
    ]);

    res.json({
      companyId: scope.companyId,
      moduleKey: moduleKey || null,
      modules: SUPPORTED_MODULES,
      customFields: customFieldsRes.rows,
      picklists: picklistsRes.rows,
      salesStages: salesStagesRes.rows,
    });
  } catch (error) {
    console.error("Error fetching dynamic CRM schema:", error);
    res.status(500).json({ message: "Failed to load dynamic CRM schema" });
  }
};

const listCustomFields = async (req, res) => {
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const moduleKey = String(req.query.moduleKey || "").trim().toLowerCase();
    const values = [];
    const conditions = [`COALESCE("IsDeleted", FALSE) = FALSE`];

    if (scope.companyId != null) {
      const idx = values.push(scope.companyId);
      conditions.push(`("CompanyId" = $${idx} OR "CompanyId" IS NULL)`);
    }
    if (moduleKey) {
      const mIdx = values.push(moduleKey);
      conditions.push(`LOWER("ModuleKey") = $${mIdx}`);
    }

    const { rows } = await appPool.query(
      `
        SELECT *
        FROM "CrmCustomFields"
        WHERE ${conditions.join(" AND ")}
        ORDER BY "ModuleKey" ASC, COALESCE("SortOrder", 0) ASC, "Id" ASC;
      `,
      values
    );

    res.json({ data: rows });
  } catch (error) {
    console.error("Error listing custom fields:", error);
    res.status(500).json({ message: "Failed to list custom fields" });
  }
};

const createCustomField = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.body.companyId || req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const moduleKey = String(req.body.moduleKey || "").trim().toLowerCase();
    const label = String(req.body.label || "").trim();
    const fieldKey = sanitizeFieldKey(req.body.fieldKey || label);
    const fieldType = String(req.body.fieldType || "text").trim().toLowerCase();

    if (!moduleKey || !SUPPORTED_MODULES.some((m) => m.key === moduleKey)) {
      return res.status(400).json({ message: "Valid moduleKey is required" });
    }
    if (!label || !fieldKey) {
      return res.status(400).json({ message: "Field label is required" });
    }
    if (!ALLOWED_FIELD_TYPES.has(fieldType)) {
      return res.status(400).json({ message: "Unsupported fieldType" });
    }

    const duplicate = await appPool.query(
      `
        SELECT "Id"
        FROM "CrmCustomFields"
        WHERE LOWER("ModuleKey") = $1
          AND LOWER("FieldKey") = $2
          AND COALESCE("IsDeleted", FALSE) = FALSE
          AND (($3::int IS NULL AND "CompanyId" IS NULL) OR "CompanyId" = $3)
        LIMIT 1;
      `,
      [moduleKey, fieldKey.toLowerCase(), scope.companyId]
    );
    if (duplicate.rows.length) {
      return res.status(409).json({ message: `Custom field "${fieldKey}" already exists in ${moduleKey}` });
    }

    const options = normalizeOptions(req.body.options);
    const { rows } = await appPool.query(
      `
        INSERT INTO "CrmCustomFields" (
          "CompanyId", "ModuleKey", "FieldKey", "Label", "FieldType", "Options",
          "Placeholder", "DefaultValue", "IsRequired", "ShowInTable", "SortOrder",
          "IsActive", "IsDeleted", "CreatedBy", "UpdatedBy"
        )
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, FALSE, $13, $13)
        RETURNING *;
      `,
      [
        scope.companyId,
        moduleKey,
        fieldKey,
        label,
        fieldType,
        JSON.stringify(options),
        req.body.placeholder ? String(req.body.placeholder).trim() : null,
        req.body.defaultValue != null ? String(req.body.defaultValue) : null,
        Boolean(req.body.isRequired),
        req.body.showInTable !== undefined ? Boolean(req.body.showInTable) : true,
        toInt(req.body.sortOrder, 0),
        req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
        req.user?.userId ?? null,
      ]
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error("Error creating custom field:", error);
    res.status(500).json({ message: "Failed to create custom field" });
  }
};

const updateCustomField = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const id = toInt(req.params.id, 0);
    if (!id) {
      return res.status(400).json({ message: "Invalid custom field id" });
    }

    const fieldType = req.body.fieldType ? String(req.body.fieldType).trim().toLowerCase() : null;
    if (fieldType && !ALLOWED_FIELD_TYPES.has(fieldType)) {
      return res.status(400).json({ message: "Unsupported fieldType" });
    }

    const optionsJson = req.body.options !== undefined ? JSON.stringify(normalizeOptions(req.body.options)) : null;

    const { rows } = await appPool.query(
      `
        UPDATE "CrmCustomFields"
        SET "Label" = COALESCE($2, "Label"),
            "FieldType" = COALESCE($3, "FieldType"),
            "Options" = COALESCE($4::jsonb, "Options"),
            "Placeholder" = COALESCE($5, "Placeholder"),
            "DefaultValue" = COALESCE($6, "DefaultValue"),
            "IsRequired" = COALESCE($7, "IsRequired"),
            "ShowInTable" = COALESCE($8, "ShowInTable"),
            "SortOrder" = COALESCE($9, "SortOrder"),
            "IsActive" = COALESCE($10, "IsActive"),
            "UpdatedBy" = $11,
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        RETURNING *;
      `,
      [
        id,
        req.body.label ? String(req.body.label).trim() : null,
        fieldType,
        optionsJson,
        req.body.placeholder !== undefined ? String(req.body.placeholder || "") : null,
        req.body.defaultValue !== undefined ? String(req.body.defaultValue || "") : null,
        req.body.isRequired !== undefined ? Boolean(req.body.isRequired) : null,
        req.body.showInTable !== undefined ? Boolean(req.body.showInTable) : null,
        req.body.sortOrder !== undefined ? toInt(req.body.sortOrder, 0) : null,
        req.body.isActive !== undefined ? Boolean(req.body.isActive) : null,
        req.user?.userId ?? null,
      ]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "Custom field not found" });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error("Error updating custom field:", error);
    res.status(500).json({ message: "Failed to update custom field" });
  }
};

const deleteCustomField = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const id = toInt(req.params.id, 0);
    if (!id) {
      return res.status(400).json({ message: "Invalid custom field id" });
    }

    const { rows } = await appPool.query(
      `
        UPDATE "CrmCustomFields"
        SET "IsDeleted" = TRUE,
            "IsActive" = FALSE,
            "UpdatedBy" = $2,
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        RETURNING "Id";
      `,
      [id, req.user?.userId ?? null]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "Custom field not found" });
    }

    res.json({ message: "Custom field removed" });
  } catch (error) {
    console.error("Error deleting custom field:", error);
    res.status(500).json({ message: "Failed to delete custom field" });
  }
};

const listPicklists = async (req, res) => {
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const values = [];
    const conditions = [`COALESCE("IsDeleted", FALSE) = FALSE`];

    if (scope.companyId != null) {
      const idx = values.push(scope.companyId);
      conditions.push(`("CompanyId" = $${idx} OR "CompanyId" IS NULL)`);
    }
    if (req.query.moduleKey) {
      const mIdx = values.push(String(req.query.moduleKey).trim().toLowerCase());
      conditions.push(`LOWER("ModuleKey") = $${mIdx}`);
    }
    if (req.query.fieldName) {
      const fIdx = values.push(String(req.query.fieldName).trim().toLowerCase());
      conditions.push(`LOWER("FieldName") = $${fIdx}`);
    }

    const { rows } = await appPool.query(
      `
        SELECT *
        FROM "CrmPicklists"
        WHERE ${conditions.join(" AND ")}
        ORDER BY "ModuleKey" ASC, "FieldName" ASC, COALESCE("SortOrder", 0) ASC, "Id" ASC;
      `,
      values
    );

    res.json({ data: rows });
  } catch (error) {
    console.error("Error listing picklists:", error);
    res.status(500).json({ message: "Failed to list picklists" });
  }
};

const createPicklist = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.body.companyId || req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const moduleKey = String(req.body.moduleKey || "").trim().toLowerCase();
    const fieldName = String(req.body.fieldName || "Status").trim();
    const optionLabel = String(req.body.optionLabel || req.body.optionValue || "").trim();
    const optionValue = String(req.body.optionValue || optionLabel).trim();

    if (!moduleKey || !fieldName || !optionValue || !optionLabel) {
      return res.status(400).json({ message: "moduleKey, fieldName, optionValue, and optionLabel are required" });
    }

    const { rows } = await appPool.query(
      `
        INSERT INTO "CrmPicklists" (
          "CompanyId", "ModuleKey", "FieldName", "OptionValue", "OptionLabel",
          "Color", "SortOrder", "IsDefault", "IsActive", "IsDeleted", "CreatedBy", "UpdatedBy"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE, $10, $10)
        RETURNING *;
      `,
      [
        scope.companyId,
        moduleKey,
        fieldName,
        optionValue,
        optionLabel,
        String(req.body.color || "slate").trim(),
        toInt(req.body.sortOrder, 0),
        Boolean(req.body.isDefault),
        req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
        req.user?.userId ?? null,
      ]
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error("Error creating picklist option:", error);
    res.status(500).json({ message: "Failed to create picklist option" });
  }
};

const updatePicklist = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const id = toInt(req.params.id, 0);
    if (!id) {
      return res.status(400).json({ message: "Invalid picklist id" });
    }

    const { rows } = await appPool.query(
      `
        UPDATE "CrmPicklists"
        SET "OptionValue" = COALESCE($2, "OptionValue"),
            "OptionLabel" = COALESCE($3, "OptionLabel"),
            "Color" = COALESCE($4, "Color"),
            "SortOrder" = COALESCE($5, "SortOrder"),
            "IsDefault" = COALESCE($6, "IsDefault"),
            "IsActive" = COALESCE($7, "IsActive"),
            "UpdatedBy" = $8,
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        RETURNING *;
      `,
      [
        id,
        req.body.optionValue ? String(req.body.optionValue).trim() : null,
        req.body.optionLabel ? String(req.body.optionLabel).trim() : null,
        req.body.color ? String(req.body.color).trim() : null,
        req.body.sortOrder !== undefined ? toInt(req.body.sortOrder, 0) : null,
        req.body.isDefault !== undefined ? Boolean(req.body.isDefault) : null,
        req.body.isActive !== undefined ? Boolean(req.body.isActive) : null,
        req.user?.userId ?? null,
      ]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "Picklist option not found" });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error("Error updating picklist option:", error);
    res.status(500).json({ message: "Failed to update picklist option" });
  }
};

const deletePicklist = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  try {
    await ensureSchemaReady();
    const id = toInt(req.params.id, 0);
    if (!id) {
      return res.status(400).json({ message: "Invalid picklist id" });
    }

    const { rows } = await appPool.query(
      `
        UPDATE "CrmPicklists"
        SET "IsDeleted" = TRUE,
            "IsActive" = FALSE,
            "UpdatedBy" = $2,
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        RETURNING "Id";
      `,
      [id, req.user?.userId ?? null]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "Picklist option not found" });
    }

    res.json({ message: "Picklist option deleted" });
  } catch (error) {
    console.error("Error deleting picklist option:", error);
    res.status(500).json({ message: "Failed to delete picklist option" });
  }
};

const seedDefaultPicklists = async (req, res) => {
  if (!requireAdminAccess(req, res)) return;
  const client = await appPool.connect();
  try {
    await ensureSchemaReady();
    const scope = await getEffectiveCompanyId(req, req.body?.companyId || req.query.companyId);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    await client.query("BEGIN");
    let inserted = 0;

    for (const item of DEFAULT_PICKLISTS) {
      const exists = await client.query(
        `
          SELECT "Id"
          FROM "CrmPicklists"
          WHERE LOWER("ModuleKey") = $1
            AND LOWER("FieldName") = $2
            AND LOWER("OptionValue") = $3
            AND COALESCE("IsDeleted", FALSE) = FALSE
            AND (($4::int IS NULL AND "CompanyId" IS NULL) OR "CompanyId" = $4)
          LIMIT 1;
        `,
        [item.moduleKey.toLowerCase(), item.fieldName.toLowerCase(), item.optionValue.toLowerCase(), scope.companyId]
      );

      if (!exists.rows.length) {
        await client.query(
          `
            INSERT INTO "CrmPicklists" (
              "CompanyId", "ModuleKey", "FieldName", "OptionValue", "OptionLabel",
              "Color", "SortOrder", "IsDefault", "IsActive", "IsDeleted", "CreatedBy", "UpdatedBy"
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, FALSE, $9, $9);
          `,
          [
            scope.companyId,
            item.moduleKey,
            item.fieldName,
            item.optionValue,
            item.optionLabel,
            item.color,
            item.sortOrder,
            Boolean(item.isDefault),
            req.user?.userId ?? null,
          ]
        );
        inserted += 1;
      }
    }

    await client.query("COMMIT");
    res.json({ message: `Seeded ${inserted} default picklist option(s)`, inserted });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error seeding default picklists:", error);
    res.status(500).json({ message: "Failed to seed default picklists" });
  } finally {
    client.release();
  }
};

module.exports = {
  getModuleSchema,
  listCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
  listPicklists,
  createPicklist,
  updatePicklist,
  deletePicklist,
  seedDefaultPicklists,
};
