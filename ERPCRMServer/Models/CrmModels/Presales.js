const { appPool } = require("../../config/db")

const  Presales= async () => {
    const query = `
    CREATE TABLE IF NOT EXISTS "Presales" (
    "Id" SERIAL PRIMARY KEY,
    "CompanyId" INT REFERENCES "Companies"("Id") ON DELETE CASCADE,
    "LeadId" INT REFERENCES "Leads"("Id") ON DELETE SET NULL,
    "OpportunityId" INT REFERENCES "Opportunities"("Id") ON DELETE SET NULL,
    "CaseId" INT REFERENCES "Cases"("Id") ON DELETE SET NULL,
    "ClientName" VARCHAR(255),
    "RelatedTo" VARCHAR(255),
    "StartDate" TIMESTAMP,
    "EndDate" TIMESTAMP,
    "ETA" TIMESTAMP,
    "DurationMinutes" INT,
    "Status" VARCHAR(50) DEFAULT 'Pending',
    "Hyperscaler" VARCHAR(100),
    "FollowUpTriggerStatus" VARCHAR(50),
    "TaskTypeId" INT REFERENCES "TaskTypes"("Id"),
    "Documents" TEXT[],
    "DetailedSummary" TEXT,
    "Description" TEXT,
    "Comments" TEXT,
    "AssignedTo" INT REFERENCES "Users"("UserId"),
    "AssignedFrom" INT REFERENCES "Users"("UserId"),
    "CreatedBy" INT REFERENCES "Users"("UserId"),
    "CreatedAt" TIMESTAMP DEFAULT NOW(),
    "UpdatedAt" TIMESTAMP DEFAULT NOW(),
    "IsActive" BOOLEAN DEFAULT TRUE,
    "IsDeleted" BOOLEAN DEFAULT FALSE,
    "Flag" BOOLEAN DEFAULT FALSE
);
    `
    await appPool.query(query);
    const alterStatements = [
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "PresaleNumber" VARCHAR(64);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "SourceType" VARCHAR(32);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "SourceReferenceNumber" VARCHAR(100);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ConversionDate" TIMESTAMP;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CaseId" INT REFERENCES "Cases"("Id") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "AccountId" INT REFERENCES "Accounts"("Id") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ContactId" INT REFERENCES "Contacts"("Id") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "IndustryId" INT REFERENCES "Industries"("Id") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CustomerEmail" VARCHAR(255);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CustomerPhone" VARCHAR(50);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "BillingAddress" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ShippingAddress" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "OwnerId" INT REFERENCES "Users"("UserId") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "AssignedTeamId" INT REFERENCES "Groups"("Id") ON DELETE SET NULL;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "Priority" VARCHAR(32) DEFAULT \'Medium\';',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "RequirementTitle" VARCHAR(255);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CustomerExpectations" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "TechnicalRequirements" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "BusinessRequirements" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ExistingSystemDetails" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ProposedSolution" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "SpecialInstructions" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "TechnicalFeasibility" VARCHAR(50);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "RequiredProductsServices" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "EstimatedResources" VARCHAR(255);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ImplementationComplexity" VARCHAR(50);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "TechnicalNotes" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "RisksDependencies" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "EstimatedCost" NUMERIC(15,2);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "EstimatedRevenue" NUMERIC(15,2);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CurrencyId" INT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CurrencyCode" VARCHAR(10) DEFAULT \'INR\';',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "DiscountAmount" NUMERIC(15,2) DEFAULT 0;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ExpectedDeliveryTimeline" VARCHAR(150);',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "PaymentTerms" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CommercialNotes" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "MeetingNotes" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "CustomerDiscussions" TEXT;',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "ApprovalStatus" VARCHAR(50) DEFAULT \'Pending\';',
      'ALTER TABLE "Presales" ADD COLUMN IF NOT EXISTS "UpdatedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL;',
    ];
    for (const stmt of alterStatements) {
      await appPool.query(stmt);
    }
    await appPool.query('ALTER TABLE "Presales" ALTER COLUMN "Flag" SET DEFAULT FALSE;');
    await appPool.query('CREATE INDEX IF NOT EXISTS idx_presales_company_number ON "Presales" ("CompanyId", "PresaleNumber");');
    await appPool.query('CREATE INDEX IF NOT EXISTS idx_presales_lead ON "Presales" ("LeadId");');
    await appPool.query('CREATE INDEX IF NOT EXISTS idx_presales_opportunity ON "Presales" ("OpportunityId");');
    await appPool.query('CREATE INDEX IF NOT EXISTS idx_presales_case ON "Presales" ("CaseId");');
    await appPool.query('CREATE INDEX IF NOT EXISTS idx_presales_account ON "Presales" ("AccountId");');
    console.log("✅ Presales table ready")
}

module.exports = { Presales };
