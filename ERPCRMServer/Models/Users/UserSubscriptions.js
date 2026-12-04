const { appPool } = require("../../config/db");

const UserSubscriptions = async () => {
  await appPool.query(`
    CREATE TABLE IF NOT EXISTS "UserSubscriptions" (
      "Id" SERIAL PRIMARY KEY,
      "UserId" INT NOT NULL UNIQUE REFERENCES "Users"("UserId") ON DELETE CASCADE,
      "CompanyId" INT REFERENCES "Companies"("Id") ON DELETE SET NULL,
      "SubscriptionNumber" VARCHAR(60) NOT NULL UNIQUE,
      "PlanCode" VARCHAR(40) NOT NULL DEFAULT 'Professional',
      "PlanName" VARCHAR(120) NOT NULL DEFAULT 'Professional Plan',
      "BillingCycle" VARCHAR(30) NOT NULL DEFAULT 'Monthly',
      "Price" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "Currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
      "Modules" JSONB NOT NULL DEFAULT '{"crm":true,"erp":true}'::jsonb,
      "StartDate" DATE NOT NULL DEFAULT CURRENT_DATE,
      "EndDate" DATE,
      "Status" VARCHAR(30) NOT NULL DEFAULT 'Active',
      "Notes" TEXT,
      "LastSentToEmail" VARCHAR(255),
      "LastSentAt" TIMESTAMPTZ,
      "AssignedBy" INT REFERENCES "Users"("UserId") ON DELETE SET NULL,
      "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "UpdatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await appPool.query(
    `CREATE INDEX IF NOT EXISTS idx_user_subscriptions_company ON "UserSubscriptions"("CompanyId")`
  );
  await appPool.query(
    `CREATE INDEX IF NOT EXISTS idx_user_subscriptions_status ON "UserSubscriptions"("Status")`
  );
  console.log("✅ UserSubscriptions table ready");
};

module.exports = { UserSubscriptions };
