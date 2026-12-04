const { appPool } = require("../../config/db");

const CRM_ENTITY_TABLES = [
  "Accounts",
  "Contacts",
  "Leads",
  "Opportunities",
  "Activities",
  "Quotes",
  "Invoices",
  "Payments",
  "Retentions",
  "Presales",
  "Cases",
];

const DynamicCrm = async () => {
  await appPool.query(`
    CREATE TABLE IF NOT EXISTS "CrmCustomFields" (
      "Id" SERIAL PRIMARY KEY,
      "CompanyId" INT REFERENCES "Companies"("Id") ON DELETE CASCADE,
      "ModuleKey" VARCHAR(64) NOT NULL,
      "FieldKey" VARCHAR(100) NOT NULL,
      "Label" VARCHAR(150) NOT NULL,
      "FieldType" VARCHAR(32) NOT NULL DEFAULT 'text',
      "Options" JSONB DEFAULT '[]'::jsonb,
      "Placeholder" VARCHAR(255),
      "DefaultValue" TEXT,
      "IsRequired" BOOLEAN DEFAULT FALSE,
      "ShowInTable" BOOLEAN DEFAULT TRUE,
      "SortOrder" INT DEFAULT 0,
      "IsActive" BOOLEAN DEFAULT TRUE,
      "IsDeleted" BOOLEAN DEFAULT FALSE,
      "CreatedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL,
      "UpdatedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL,
      "CreatedAt" TIMESTAMP DEFAULT NOW(),
      "UpdatedAt" TIMESTAMP DEFAULT NOW()
    );
  `);

  await appPool.query(`
    CREATE INDEX IF NOT EXISTS idx_crm_custom_fields_lookup
    ON "CrmCustomFields" ("CompanyId", "ModuleKey", "IsDeleted", "IsActive");
  `);

  await appPool.query(`
    CREATE TABLE IF NOT EXISTS "CrmPicklists" (
      "Id" SERIAL PRIMARY KEY,
      "CompanyId" INT REFERENCES "Companies"("Id") ON DELETE CASCADE,
      "ModuleKey" VARCHAR(64) NOT NULL,
      "FieldName" VARCHAR(64) NOT NULL,
      "OptionValue" VARCHAR(120) NOT NULL,
      "OptionLabel" VARCHAR(150) NOT NULL,
      "Color" VARCHAR(32) DEFAULT 'slate',
      "SortOrder" INT DEFAULT 0,
      "IsDefault" BOOLEAN DEFAULT FALSE,
      "IsActive" BOOLEAN DEFAULT TRUE,
      "IsDeleted" BOOLEAN DEFAULT FALSE,
      "CreatedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL,
      "UpdatedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL,
      "CreatedAt" TIMESTAMP DEFAULT NOW(),
      "UpdatedAt" TIMESTAMP DEFAULT NOW()
    );
  `);

  await appPool.query(`
    CREATE INDEX IF NOT EXISTS idx_crm_picklists_lookup
    ON "CrmPicklists" ("CompanyId", "ModuleKey", "FieldName", "IsDeleted", "IsActive");
  `);

  for (const tableName of CRM_ENTITY_TABLES) {
    await appPool.query(
      `ALTER TABLE "${tableName}" ADD COLUMN IF NOT EXISTS "CustomData" JSONB DEFAULT '{}'::jsonb;`
    );
  }

  console.log("✅ Dynamic CRM schema (CrmCustomFields, CrmPicklists, CustomData) ready");
};

module.exports = {
  DynamicCrm,
  CRM_ENTITY_TABLES,
};
