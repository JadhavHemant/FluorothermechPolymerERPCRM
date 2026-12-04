const { appPool } = require("../../config/db");
const { resolveCompanyScope, toInt } = require("../../utils/companyScope");
const { logAuditEvent } = require("../../utils/auditEvents");
const { getAccessibleUserIds, isPrivilegedUser } = require("../../utils/hierarchyAccess");
const {
  fetchSourceContext,
  generateEntityCode,
} = require("./crmAutoCreate");

const assertSourceAccess = async ({ req, sourceRow, ownerColumns = ["CreatedBy", "AssignedTo", "AssignedFrom"] }) => {
  if (!sourceRow) return false;
  if (isPrivilegedUser(req.user)) return true;

  const accessibleIds = await getAccessibleUserIds({
    userId: req.user.userId,
    companyId: req.user.companyId ?? null,
  });
  const allowed = new Set(accessibleIds.map(Number));
  return ownerColumns.some((col) => sourceRow[col] != null && allowed.has(Number(sourceRow[col])));
};

const getSourcePreview = async (req, res) => {
  try {
    const sourceType = String(req.query.sourceType || "").trim();
    const sourceId = toInt(req.query.sourceId);

    if (!sourceType || !sourceId) {
      return res.status(400).json({ message: "sourceType and sourceId are required" });
    }

    const scope = resolveCompanyScope({
      req,
      requestedCompanyId: req.query.companyId,
      allowAllForSuperAdmin: true,
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    const context = await fetchSourceContext({
      client: appPool,
      sourceType,
      sourceId,
      companyId: scope.companyId ?? null,
    });

    if (!context) {
      return res.status(404).json({ message: `${sourceType} record not found` });
    }

    const canAccess = await assertSourceAccess({ req, sourceRow: context.source });
    if (!canAccess) {
      return res.status(403).json({ message: "Forbidden for requested source record" });
    }

    const activePresales = (context.existingPresales || []).filter(
      (ps) => !["completed", "cancelled", "closed"].includes(String(ps.Status || "").toLowerCase())
    );

    return res.json({
      sourceType: context.sourceType,
      sourceId: context.sourceId,
      autoFill: context.autoFill,
      existingPresales: context.existingPresales,
      hasActivePresale: activePresales.length > 0,
    });
  } catch (error) {
    console.error("Error loading Pre-Sales source preview:", error);
    return res.status(500).json({ message: "Failed to load source preview" });
  }
};

const convertFromSource = async (req, res) => {
  const client = await appPool.connect();
  try {
    const sourceType = String(req.body.sourceType || req.body.SourceType || "").trim();
    const sourceId = toInt(
      req.body.sourceId ??
        (sourceType.toLowerCase() === "lead"
          ? req.body.LeadId
          : sourceType.toLowerCase() === "opportunity"
            ? req.body.OpportunityId
            : req.body.CaseId)
    );

    if (!sourceType || !sourceId) {
      return res.status(400).json({ message: "sourceType and sourceId are required" });
    }

    const scope = resolveCompanyScope({
      req,
      requestedCompanyId: req.body.companyId || req.query.companyId,
      allowAllForSuperAdmin: true,
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }

    await client.query("BEGIN");

    const context = await fetchSourceContext({
      client,
      sourceType,
      sourceId,
      companyId: scope.companyId ?? null,
    });

    if (!context) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: `${sourceType} record not found` });
    }

    const canAccess = await assertSourceAccess({ req, sourceRow: context.source });
    if (!canAccess) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Forbidden for requested source record" });
    }

    // Prevent duplicate active Pre-Sales conversion for Leads & Opportunities unless explicitly allowed
    const allowMultiple = Boolean(req.body.allowMultiple);
    const activeExisting = (context.existingPresales || []).find(
      (ps) => !["completed", "cancelled", "closed"].includes(String(ps.Status || "").toLowerCase())
    );
    if (activeExisting && !allowMultiple && context.sourceType !== "Case") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: `An active Pre-Sales record (${activeExisting.PresaleNumber || `#${activeExisting.Id}`}) already exists for this ${context.sourceType}.`,
        existingPresale: activeExisting,
      });
    }

    const effectiveCompanyId = context.source.CompanyId ?? scope.companyId ?? null;
    const presaleNumber = await generateEntityCode({
      client,
      tableName: "Presales",
      columnName: "PresaleNumber",
      prefix: "PS",
      companyId: effectiveCompanyId,
    });

    const auto = context.autoFill;
    const body = req.body || {};

    const insertResult = await client.query(
      `
        INSERT INTO "Presales" (
          "CompanyId", "PresaleNumber", "SourceType", "SourceReferenceNumber", "ConversionDate",
          "LeadId", "OpportunityId", "CaseId",
          "AccountId", "ContactId", "IndustryId",
          "ClientName", "RelatedTo", "CustomerEmail", "CustomerPhone", "BillingAddress", "ShippingAddress",
          "RequirementTitle", "Description", "EstimatedRevenue", "CurrencyCode",
          "Priority", "Status", "FollowUpTriggerStatus",
          "OwnerId", "AssignedTo", "AssignedFrom", "CreatedBy", "UpdatedBy",
          "IsActive", "IsDeleted", "Flag"
        )
        VALUES (
          $1, $2, $3, $4, NOW(),
          $5, $6, $7,
          $8, $9, $10,
          $11, $12, $13, $14, $15, $16,
          $17, $18, $19, $20,
          $21, 'Pending', 'Open',
          $22, $23, $24, $25, $25,
          TRUE, FALSE, FALSE
        )
        RETURNING *;
      `,
      [
        effectiveCompanyId,
        presaleNumber,
        context.sourceType,
        auto.SourceReferenceNumber,
        auto.LeadId,
        auto.OpportunityId,
        auto.CaseId,
        body.AccountId ?? auto.AccountId,
        body.ContactId ?? auto.ContactId,
        body.IndustryId ?? auto.IndustryId,
        body.ClientName || auto.ClientName,
        body.RelatedTo || auto.RelatedTo,
        body.CustomerEmail ?? auto.CustomerEmail,
        body.CustomerPhone ?? auto.CustomerPhone,
        body.BillingAddress ?? auto.BillingAddress,
        body.ShippingAddress ?? auto.ShippingAddress,
        body.RequirementTitle || auto.RequirementTitle,
        body.Description ?? auto.Description,
        body.EstimatedRevenue ?? auto.EstimatedRevenue,
        body.CurrencyCode || "INR",
        body.Priority || auto.Priority || "Medium",
        body.OwnerId ?? auto.OwnerId ?? req.user.userId,
        body.AssignedTo ?? auto.AssignedTo ?? req.user.userId,
        body.AssignedFrom ?? auto.AssignedFrom ?? req.user.userId,
        req.user.userId,
      ]
    );

    const created = insertResult.rows[0];

    await logAuditEvent({
      client,
      companyId: effectiveCompanyId,
      userId: req.user.userId,
      eventType: "presale.converted_from_source",
      action: "convert",
      entityType: "Presale",
      entityId: created.Id,
      afterData: created,
      metadata: { sourceType: context.sourceType, sourceId: context.sourceId },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    return res.status(201).json({
      message: `Pre-Sales ${presaleNumber} created from ${context.sourceType}`,
      data: created,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error converting source to Pre-Sales:", error);
    return res.status(500).json({ message: "Failed to convert source to Pre-Sales" });
  } finally {
    client.release();
  }
};

const convertPresaleToQuote = async (req, res) => {
  const client = await appPool.connect();
  const presaleId = toInt(req.params.id);
  if (!presaleId) {
    return res.status(400).json({ message: "Invalid presale id" });
  }

  try {
    await client.query("BEGIN");

    const scope = resolveCompanyScope({
      req,
      requestedCompanyId: req.body?.companyId || req.query.companyId,
      allowAllForSuperAdmin: true,
    });
    if (!scope.ok) {
      await client.query("ROLLBACK");
      return res.status(scope.status).json({ message: scope.message });
    }

    const companyClause = scope.companyId != null ? `AND p."CompanyId" = $2` : "";
    const params = scope.companyId != null ? [presaleId, scope.companyId] : [presaleId];

    const presaleResult = await client.query(
      `
        SELECT p.*, o."AccountId" AS "OppAccountId", o."ContactId" AS "OppContactId",
               l."AccountId" AS "LeadAccountId", l."ContactId" AS "LeadContactId"
        FROM "Presales" p
        LEFT JOIN "Opportunities" o ON o."Id" = p."OpportunityId"
        LEFT JOIN "Leads" l ON l."Id" = p."LeadId"
        WHERE p."Id" = $1
          AND COALESCE(p."IsDeleted", FALSE) = FALSE
          ${companyClause}
        LIMIT 1;
      `,
      params
    );

    const presale = presaleResult.rows[0];
    if (!presale) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Pre-Sales record not found" });
    }

    const canAccess = await assertSourceAccess({ req, sourceRow: presale });
    if (!canAccess) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Forbidden for requested Pre-Sales record" });
    }

    if (!req.body?.allowMultiple) {
      const existingQuote = await client.query(
        `
          SELECT "Id", "QuoteNumber", "Status"
          FROM "Quotes"
          WHERE "PresaleId" = $1
            AND COALESCE("IsDeleted", FALSE) = FALSE
          ORDER BY "Id" DESC
          LIMIT 1;
        `,
        [presaleId]
      );

      if (existingQuote.rows.length) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          message: `Quotation ${existingQuote.rows[0].QuoteNumber} already exists for this Pre-Sales record.`,
          existingQuote: existingQuote.rows[0],
        });
      }
    }

    const effectiveCompanyId = presale.CompanyId ?? scope.companyId ?? null;
    const quoteNumber = await generateEntityCode({
      client,
      tableName: "Quotes",
      columnName: "QuoteNumber",
      prefix: "Q",
      companyId: effectiveCompanyId,
    });

    const subtotal = Number(req.body?.subtotal ?? presale.EstimatedRevenue ?? 0);
    const discountAmount = Number(req.body?.discountAmount ?? presale.DiscountAmount ?? 0);
    const taxAmount = Number(req.body?.taxAmount ?? 0);
    const totalAmount = Math.max(0, subtotal - discountAmount + taxAmount);

    const quoteInsert = await client.query(
      `
        INSERT INTO "Quotes" (
          "CompanyId", "QuoteNumber", "AccountId", "ContactId", "OpportunityId", "PresaleId",
          "ValidTillDate", "Status", "Subtotal", "DiscountAmount", "TaxAmount", "TotalAmount",
          "CurrencyId", "CurrencyCode", "DeliveryTimeline", "PaymentTerms", "Notes",
          "CreatedBy", "UpdatedBy", "IsActive", "IsDeleted", "Flag"
        )
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, 'Draft', $8, $9, $10, $11,
          $12, $13, $14, $15, $16,
          $17, $17, TRUE, FALSE, FALSE
        )
        RETURNING *;
      `,
      [
        effectiveCompanyId,
        quoteNumber,
        presale.AccountId ?? presale.OppAccountId ?? presale.LeadAccountId ?? null,
        presale.ContactId ?? presale.OppContactId ?? presale.LeadContactId ?? null,
        presale.OpportunityId ?? null,
        presaleId,
        req.body?.validTillDate || null,
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
        presale.CurrencyId ?? null,
        presale.CurrencyCode || "INR",
        presale.ExpectedDeliveryTimeline || null,
        presale.PaymentTerms || null,
        presale.CommercialNotes || presale.ProposedSolution || presale.Description || null,
        req.user.userId,
      ]
    );

    const quote = quoteInsert.rows[0];

    await client.query(
      `
        UPDATE "Presales"
        SET "Status" = CASE
              WHEN COALESCE("Status", 'Pending') IN ('Pending', 'In Progress') THEN 'Completed'
              ELSE "Status"
            END,
            "UpdatedBy" = $2,
            "UpdatedAt" = NOW()
        WHERE "Id" = $1;
      `,
      [presaleId, req.user.userId]
    );

    await logAuditEvent({
      client,
      companyId: effectiveCompanyId,
      userId: req.user.userId,
      eventType: "presale.converted_to_quote",
      action: "convert",
      entityType: "Presale",
      entityId: presaleId,
      afterData: { presaleId, quoteId: quote.Id, quoteNumber },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    return res.status(201).json({
      message: `Quotation ${quoteNumber} created from Pre-Sales`,
      data: quote,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error converting Pre-Sales to Quote:", error);
    return res.status(500).json({ message: "Failed to convert Pre-Sales to Quote" });
  } finally {
    client.release();
  }
};

const reassignPresale = async (req, res) => {
  const client = await appPool.connect();
  const presaleId = toInt(req.params.id);
  if (!presaleId) {
    return res.status(400).json({ message: "Invalid presale id" });
  }

  try {
    await client.query("BEGIN");

    const scope = resolveCompanyScope({
      req,
      requestedCompanyId: req.query.companyId,
      allowAllForSuperAdmin: true,
    });
    if (!scope.ok) {
      await client.query("ROLLBACK");
      return res.status(scope.status).json({ message: scope.message });
    }

    const assignedTo = toInt(req.body.assignedTo);
    if (!assignedTo) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "assignedTo is required" });
    }

    const existingResult = await client.query(
      `
      SELECT *
      FROM "Presales"
      WHERE "Id" = $1
        AND "CompanyId" = $2
        AND COALESCE("IsDeleted", FALSE) = FALSE
      LIMIT 1;
      `,
      [presaleId, scope.companyId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Presale not found" });
    }

    const updatedResult = await client.query(
      `
      UPDATE "Presales"
      SET "AssignedFrom" = COALESCE("AssignedTo", "AssignedFrom"),
          "AssignedTo" = $2,
          "UpdatedBy" = $3,
          "UpdatedAt" = NOW()
      WHERE "Id" = $1
        AND "CompanyId" = $4
        AND COALESCE("IsDeleted", FALSE) = FALSE
      RETURNING *;
      `,
      [presaleId, assignedTo, req.user.userId, scope.companyId]
    );

    const updated = updatedResult.rows[0];

    await client.query(
      `
      INSERT INTO "PresalesAssignments" ("PresaleId", "AssignedFrom", "AssignedTo", "AssignedBy", "CompanyId")
      VALUES ($1, $2, $3, $4, $5);
      `,
      [presaleId, existing.AssignedTo, assignedTo, req.user.userId, scope.companyId]
    );

    await logAuditEvent({
      client,
      companyId: scope.companyId,
      userId: req.user.userId,
      eventType: "presale.reassigned",
      action: "update",
      entityType: "Presale",
      entityId: presaleId,
      beforeData: existing,
      afterData: updated,
      metadata: { assignedFrom: existing.AssignedTo, assignedTo },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    return res.json(updated);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error reassigning presale:", error);
    return res.status(500).json({ message: "Failed to reassign presale" });
  } finally {
    client.release();
  }
};

module.exports = {
  getSourcePreview,
  convertFromSource,
  convertPresaleToQuote,
  reassignPresale,
};
