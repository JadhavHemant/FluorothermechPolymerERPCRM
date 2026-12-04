"use strict";

const { appPool } = require("../../config/db");
const { ROLE_IDS, normalizeRoleKey } = require("../../config/roleConfig");
const { generateSubscriptionPDF } = require("../../services/subscriptionPdfService");
const { sendEmail } = require("../../services/emailService");
const { logAuditEvent } = require("../../utils/auditEvents");

const PLAN_PRESETS = {
  Basic: { planName: "Basic Starter Plan", price: 999, modules: { crm: true, erp: false } },
  Professional: { planName: "Professional CRM + ERP", price: 2499, modules: { crm: true, erp: true } },
  Enterprise: { planName: "Enterprise Full Suite", price: 4999, modules: { crm: true, erp: true } },
  Custom: { planName: "Custom Client Plan", price: 0, modules: { crm: true, erp: true } },
};

const ensureSubscriptionsTable = async () => {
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
};

const isTargetSuperAdmin = (userRow) => {
  if (!userRow) return false;
  if (Number(userRow.RoleId) === Number(ROLE_IDS.SUPERADMIN || 1)) return true;
  if (normalizeRoleKey(userRow.RoleName) === "superadmin") return true;
  return false;
};

const loadTargetUserContext = async (userId) => {
  const res = await appPool.query(
    `SELECT u."UserId", u."Name", u."Email", u."MobileNumber", u."RoleId", u."CompanyId",
            u."ModuleAccess", u."IsActive", u."IsDeleted",
            r."RoleName",
            c."CompanyName", c."Email" AS "CompanyEmail"
     FROM "Users" u
     LEFT JOIN "Roles" r ON r."Id" = u."RoleId"
     LEFT JOIN "Companies" c ON c."Id" = u."CompanyId"
     WHERE u."UserId" = $1 AND COALESCE(u."IsDeleted", FALSE) = FALSE`,
    [Number(userId)]
  );
  return res.rows[0] || null;
};

const listSubscriptions = async (req, res) => {
  try {
    await ensureSubscriptionsTable();
    const { companyId } = req.query;
    const params = [];
    let where = `WHERE COALESCE(u."IsDeleted", FALSE) = FALSE
                 AND u."RoleId" <> $1
                 AND LOWER(REPLACE(COALESCE(r."RoleName", ''), ' ', '')) <> 'superadmin'`;
    params.push(Number(ROLE_IDS.SUPERADMIN || 1));

    if (companyId) {
      params.push(Number(companyId));
      where += ` AND u."CompanyId" = $${params.length}`;
    }

    const result = await appPool.query(
      `SELECT u."UserId", u."Name", u."Email", u."RoleId", u."CompanyId", u."ModuleAccess",
              r."RoleName", c."CompanyName",
              s."Id" AS "SubscriptionId", s."SubscriptionNumber", s."PlanCode", s."PlanName",
              s."BillingCycle", s."Price", s."Currency", s."Modules", s."StartDate",
              s."EndDate", s."Status", s."Notes", s."LastSentToEmail", s."LastSentAt", s."UpdatedAt"
       FROM "Users" u
       LEFT JOIN "Roles" r ON r."Id" = u."RoleId"
       LEFT JOIN "Companies" c ON c."Id" = u."CompanyId"
       LEFT JOIN "UserSubscriptions" s ON s."UserId" = u."UserId"
       ${where}
       ORDER BY u."UserId" DESC`,
      params
    );

    res.json({
      success: true,
      presets: PLAN_PRESETS,
      data: result.rows,
    });
  } catch (err) {
    console.error("listSubscriptions error:", err);
    res.status(500).json({ message: "Failed to load subscriptions", error: err.message });
  }
};

const getUserSubscription = async (req, res) => {
  try {
    await ensureSubscriptionsTable();
    const userId = Number(req.params.userId);
    const user = await loadTargetUserContext(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (isTargetSuperAdmin(user)) {
      return res.status(400).json({
        message: "Subscriptions apply only to client and non-SuperAdmin users, not Super Admin accounts.",
        superAdminExempt: true,
      });
    }

    const subRes = await appPool.query(
      `SELECT * FROM "UserSubscriptions" WHERE "UserId" = $1`,
      [userId]
    );

    res.json({
      success: true,
      presets: PLAN_PRESETS,
      user: {
        userId: user.UserId,
        name: user.Name,
        email: user.Email,
        roleId: user.RoleId,
        roleName: user.RoleName,
        companyId: user.CompanyId,
        companyName: user.CompanyName,
        moduleAccess: user.ModuleAccess,
      },
      data: subRes.rows[0] || null,
    });
  } catch (err) {
    console.error("getUserSubscription error:", err);
    res.status(500).json({ message: "Failed to fetch subscription", error: err.message });
  }
};

const applySubscription = async (req, res) => {
  const client = await appPool.connect();
  try {
    await ensureSubscriptionsTable();
    const {
      userId,
      planCode = "Professional",
      planName,
      billingCycle = "Monthly",
      price,
      currency = "INR",
      modules,
      startDate,
      endDate,
      status = "Active",
      notes = "",
    } = req.body;

    const targetUserId = Number(userId || req.params.userId);
    if (!targetUserId) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    const user = await loadTargetUserContext(targetUserId);
    if (!user) {
      return res.status(404).json({ message: "Target user not found" });
    }
    if (isTargetSuperAdmin(user)) {
      return res.status(400).json({
        message: "Subscriptions cannot be applied to Super Admin users. Select a client or non-SuperAdmin user.",
      });
    }

    const preset = PLAN_PRESETS[planCode] || PLAN_PRESETS.Custom;
    const resolvedPlanName = (planName && String(planName).trim()) || preset.planName;
    const resolvedPrice =
      price !== undefined && price !== null && price !== ""
        ? Math.max(0, Number(price) || 0)
        : preset.price;
    const resolvedModules = {
      crm: modules?.crm !== undefined ? Boolean(modules.crm) : preset.modules.crm,
      erp: modules?.erp !== undefined ? Boolean(modules.erp) : preset.modules.erp,
    };
    const resolvedStart = startDate || new Date().toISOString().split("T")[0];
    const resolvedEnd =
      endDate ||
      (() => {
        const d = new Date(resolvedStart);
        if (billingCycle === "Yearly") {
          d.setFullYear(d.getFullYear() + 1);
        } else {
          d.setMonth(d.getMonth() + 1);
        }
        return d.toISOString().split("T")[0];
      })();

    const actorId = req.user?.UserId || req.user?.userId || null;

    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT "SubscriptionNumber" FROM "UserSubscriptions" WHERE "UserId" = $1 FOR UPDATE`,
      [targetUserId]
    );
    const subNumber =
      existing.rows[0]?.SubscriptionNumber ||
      `SUB-${new Date().getFullYear()}-${String(targetUserId).padStart(4, "0")}`;

    const upsertRes = await client.query(
      `INSERT INTO "UserSubscriptions" (
         "UserId", "CompanyId", "SubscriptionNumber", "PlanCode", "PlanName",
         "BillingCycle", "Price", "Currency", "Modules", "StartDate", "EndDate",
         "Status", "Notes", "AssignedBy", "UpdatedAt"
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,NOW())
       ON CONFLICT ("UserId") DO UPDATE SET
         "CompanyId" = EXCLUDED."CompanyId",
         "PlanCode" = EXCLUDED."PlanCode",
         "PlanName" = EXCLUDED."PlanName",
         "BillingCycle" = EXCLUDED."BillingCycle",
         "Price" = EXCLUDED."Price",
         "Currency" = EXCLUDED."Currency",
         "Modules" = EXCLUDED."Modules",
         "StartDate" = EXCLUDED."StartDate",
         "EndDate" = EXCLUDED."EndDate",
         "Status" = EXCLUDED."Status",
         "Notes" = EXCLUDED."Notes",
         "AssignedBy" = EXCLUDED."AssignedBy",
         "UpdatedAt" = NOW()
       RETURNING *`,
      [
        targetUserId,
        user.CompanyId || null,
        subNumber,
        planCode,
        resolvedPlanName,
        billingCycle,
        resolvedPrice,
        currency,
        JSON.stringify(resolvedModules),
        resolvedStart,
        resolvedEnd,
        status,
        notes || null,
        actorId,
      ]
    );

    // Sync Users.ModuleAccess so subscribed modules immediately reflect in sidebar & guards
    const effectiveModuleAccess =
      status === "Active" ? resolvedModules : { crm: false, erp: false };

    await client.query(
      `UPDATE "Users" SET "ModuleAccess" = $1::jsonb, "UpdatedAt" = NOW() WHERE "UserId" = $2`,
      [JSON.stringify(effectiveModuleAccess), targetUserId]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId: actorId,
      companyId: user.CompanyId || null,
      entityType: "UserSubscription",
      entityId: upsertRes.rows[0].Id,
      action: "APPLY_SUBSCRIPTION",
      details: {
        targetUserId,
        subscriptionNumber: subNumber,
        planCode,
        billingCycle,
        price: resolvedPrice,
        currency,
        modules: effectiveModuleAccess,
        status,
      },
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Subscription applied to ${user.Name} and module access synced`,
      data: upsertRes.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("applySubscription error:", err);
    res.status(500).json({ message: "Failed to apply subscription", error: err.message });
  } finally {
    client.release();
  }
};

const downloadSubscriptionPdf = async (req, res) => {
  try {
    await ensureSubscriptionsTable();
    const userId = Number(req.params.userId);
    const user = await loadTargetUserContext(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (isTargetSuperAdmin(user)) {
      return res.status(400).json({
        message: "PDF subscription certificate is not applicable to Super Admin accounts.",
      });
    }

    const subRes = await appPool.query(
      `SELECT * FROM "UserSubscriptions" WHERE "UserId" = $1`,
      [userId]
    );
    const subscription = subRes.rows[0];
    if (!subscription) {
      return res.status(404).json({
        message: "No subscription applied for this user yet. Apply a subscription first.",
      });
    }

    const pdfBuffer = await generateSubscriptionPDF({
      subscription,
      user,
      company: { CompanyName: user.CompanyName, Email: user.CompanyEmail },
    });

    const filename = `${subscription.SubscriptionNumber || `subscription-${userId}`}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error("downloadSubscriptionPdf error:", err);
    res.status(500).json({ message: "Failed to generate subscription PDF", error: err.message });
  }
};

const sendSubscriptionPdfToClient = async (req, res) => {
  try {
    await ensureSubscriptionsTable();
    const userId = Number(req.params.userId);
    const { recipientEmail, customMessage } = req.body || {};

    const user = await loadTargetUserContext(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (isTargetSuperAdmin(user)) {
      return res.status(400).json({
        message: "Cannot send client subscription PDF for a Super Admin account.",
      });
    }

    const subRes = await appPool.query(
      `SELECT * FROM "UserSubscriptions" WHERE "UserId" = $1`,
      [userId]
    );
    const subscription = subRes.rows[0];
    if (!subscription) {
      return res.status(404).json({
        message: "Apply a subscription for this user before sending the PDF.",
      });
    }

    const targetEmail = (recipientEmail && String(recipientEmail).trim()) || user.Email;
    if (!targetEmail) {
      return res.status(400).json({ message: "Recipient email address is required" });
    }

    const pdfBuffer = await generateSubscriptionPDF({
      subscription,
      user,
      company: { CompanyName: user.CompanyName, Email: user.CompanyEmail },
    });

    const filename = `${subscription.SubscriptionNumber || `subscription-${userId}`}.pdf`;
    const subject = `Your Subscription Details (${subscription.SubscriptionNumber}) - ${subscription.PlanName}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 620px; margin: auto; padding: 20px;">
        <h2 style="color: #1d4ed8;">Subscription Confirmation</h2>
        <p>Hello ${user.Name || "Client"},</p>
        <p>${
          customMessage ||
          `Please find attached your subscription PDF for <strong>${subscription.PlanName}</strong> (${subscription.BillingCycle}).`
        }</p>
        <ul>
          <li><strong>Subscription #:</strong> ${subscription.SubscriptionNumber}</li>
          <li><strong>Plan:</strong> ${subscription.PlanName} (${subscription.PlanCode})</li>
          <li><strong>Status:</strong> ${subscription.Status}</li>
          <li><strong>Fee:</strong> ${subscription.Currency} ${Number(subscription.Price || 0).toFixed(2)}</li>
          <li><strong>Validity:</strong> ${new Date(subscription.StartDate).toISOString().split("T")[0]} to ${
      subscription.EndDate ? new Date(subscription.EndDate).toISOString().split("T")[0] : "N/A"
    }</li>
        </ul>
        <p style="color: #64748b; font-size: 12px;">Sent via ${user.CompanyName || "Enterprise CRM + ERP"}.</p>
      </div>
    `;

    const mailResult = await sendEmail({
      to: targetEmail,
      subject,
      html,
      attachments: [
        {
          filename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    const actorId = req.user?.UserId || req.user?.userId || null;

    // Log into EmailLogs if table exists
    await appPool
      .query(
        `INSERT INTO "EmailLogs" ("Recipient", "Subject", "Template", "Status", "Provider", "SentBy", "CreatedBy")
         VALUES ($1, $2, 'subscription_pdf', $3, $4, $5, $6)`,
        [
          targetEmail,
          subject,
          mailResult.success ? "Sent" : "Failed",
          mailResult.provider || "console",
          actorId,
          actorId,
        ]
      )
      .catch(() => {});

    if (!mailResult.success) {
      return res.status(500).json({
        message: "Failed to send subscription PDF email",
        error: mailResult.error,
      });
    }

    const updatedSub = await appPool.query(
      `UPDATE "UserSubscriptions"
       SET "LastSentToEmail" = $1, "LastSentAt" = NOW(), "UpdatedAt" = NOW()
       WHERE "UserId" = $2
       RETURNING *`,
      [targetEmail, userId]
    );

    res.json({
      success: true,
      message: `Subscription PDF sent to ${targetEmail} (${mailResult.provider})`,
      provider: mailResult.provider,
      data: updatedSub.rows[0],
    });
  } catch (err) {
    console.error("sendSubscriptionPdfToClient error:", err);
    res.status(500).json({ message: "Failed to send subscription PDF", error: err.message });
  }
};

module.exports = {
  listSubscriptions,
  getUserSubscription,
  applySubscription,
  downloadSubscriptionPdf,
  sendSubscriptionPdfToClient,
};
