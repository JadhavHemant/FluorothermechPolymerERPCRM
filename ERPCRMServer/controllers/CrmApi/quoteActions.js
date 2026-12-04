const { appPool } = require("../../config/db");
const { resolveCompanyScope, toInt } = require("../../utils/companyScope");
const { logAuditEvent } = require("../../utils/auditEvents");

const nonEmpty = (value) => {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const generateInvoiceNumber = async ({ client, companyId }) => {
  const now = new Date();
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;

  const existing = await client.query(
    `
    SELECT "InvoiceNumber"
    FROM "Invoices"
    WHERE "CompanyId" = $1
      AND "InvoiceNumber" LIKE $2
    ORDER BY "InvoiceNumber" DESC
    LIMIT 1;
    `,
    [companyId, `INV-${yearMonth}-%`]
  );

  const lastNumber = existing.rows[0]?.InvoiceNumber || null;
  let nextSeq = 1;

  if (lastNumber) {
    const parts = lastNumber.split('-');
    const lastSeq = parseInt(parts[2], 10);
    if (!Number.isNaN(lastSeq)) {
      nextSeq = lastSeq + 1;
    }
  }

  return `INV-${yearMonth}-${String(nextSeq).padStart(5, '0')}`;
};

const generateQuoteNumber = async ({ client, companyId }) => {
  const now = new Date();
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const existing = await client.query(
    `
    SELECT "QuoteNumber"
    FROM "Quotes"
    WHERE "CompanyId" = $1
      AND "QuoteNumber" LIKE $2
    ORDER BY "QuoteNumber" DESC
    LIMIT 1;
    `,
    [companyId, `Q-${yearMonth}-%`]
  );

  const lastNumber = existing.rows[0]?.QuoteNumber || null;
  let nextSeq = 1;
  
  if (lastNumber) {
    const parts = lastNumber.split('-');
    if (parts.length === 3) {
      nextSeq = parseInt(parts[2], 10) + 1;
    }
  }

  return `Q-${yearMonth}-${String(nextSeq).padStart(5, '0')}`;
};

const convertQuoteToInvoice = async (req, res) => {
  const client = await appPool.connect();
  const quoteId = toInt(req.params.id);
  if (!quoteId) {
    return res.status(400).json({ message: "Invalid quote id" });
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

    const quoteResult = await client.query(
      `
      SELECT q.*, a."Name" AS "AccountName"
      FROM "Quotes" q
      LEFT JOIN "Accounts" a ON a."Id" = q."AccountId"
      WHERE q."Id" = $1
        AND q."CompanyId" = $2
        AND COALESCE(q."IsDeleted", FALSE) = FALSE
      LIMIT 1;
      `,
      [quoteId, scope.companyId]
    );

    const quote = quoteResult.rows[0];
    if (!quote) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Quote not found" });
    }

    if (String(quote.Status || "").toLowerCase() !== "accepted") {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Only accepted quotes can be converted to invoices" });
    }

    const invoiceNumber = await generateInvoiceNumber({ client, companyId: quote.CompanyId || scope.companyId });

    const invoiceInsert = await client.query(
      `
      INSERT INTO "Invoices" (
        "CompanyId", "InvoiceNumber", "AccountId", "OpportunityId", "QuoteId",
        "Subtotal", "TaxAmount", "TotalAmount", "PaymentStatus", "PaymentMethod",
        "DueDate", "GeneratedDate", "Notes", "CreatedBy", "UpdatedBy",
        "IsActive", "IsDeleted", "Flag"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pending', $9, $10, NOW(), $11, $12, $12, TRUE, FALSE, FALSE)
      RETURNING *;
      `,
      [
        quote.CompanyId,
        invoiceNumber,
        quote.AccountId,
        quote.OpportunityId,
        quoteId,
        quote.Subtotal,
        quote.TaxAmount,
        quote.TotalAmount,
        req.body.paymentMethod || null,
        req.body.dueDate || null,
        nonEmpty(req.body.notes) || quote.Notes,
        req.user.userId,
      ]
    );

    const invoice = invoiceInsert.rows[0];

    await client.query(
      `
      UPDATE "Quotes"
      SET "Status" = 'Invoiced',
          "UpdatedBy" = $2,
          "UpdatedAt" = NOW()
      WHERE "Id" = $1
        AND "CompanyId" = $3
        AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [quoteId, req.user.userId, scope.companyId]
    );

    await logAuditEvent({
      client,
      companyId: scope.companyId,
      userId: req.user.userId,
      eventType: "quote.converted_to_invoice",
      action: "update",
      entityType: "Quote",
      entityId: quoteId,
      beforeData: quote,
      afterData: invoice,
      metadata: { invoiceId: invoice.Id, invoiceNumber },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    res.status(201).json({
      message: "Quote converted to invoice successfully",
      data: { quote, invoice },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error converting quote to invoice:", error);
    res.status(500).json({ message: "Failed to convert quote to invoice" });
  } finally {
    client.release();
  }
};

const recordPayment = async (req, res) => {
  const client = await appPool.connect();
  const invoiceId = toInt(req.params.id);
  if (!invoiceId) {
    return res.status(400).json({ message: "Invalid invoice id" });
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

    const invoiceResult = await client.query(
      `
      SELECT *
      FROM "Invoices"
      WHERE "Id" = $1
        AND "CompanyId" = $2
        AND COALESCE("IsDeleted", FALSE) = FALSE
      LIMIT 1;
      `,
      [invoiceId, scope.companyId]
    );

    const invoice = invoiceResult.rows[0];
    if (!invoice) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Invoice not found" });
    }

    const amount = parseFloat(req.body.amount);
    if (!amount || amount <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Valid amount is required" });
    }

    const paymentInsert = await client.query(
      `
      INSERT INTO "Payments" (
        "CompanyId", "InvoiceId", "Amount", "PaymentDate", "PaymentMethod",
        "ReferenceNumber", "Status", "Notes", "CreatedBy", "UpdatedBy",
        "IsActive", "IsDeleted", "Flag"
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'Completed', $7, $8, $8, TRUE, FALSE, FALSE)
      RETURNING *;
      `,
      [
        invoice.CompanyId,
        invoiceId,
        amount,
        req.body.paymentDate || new Date().toISOString(),
        req.body.paymentMethod || invoice.PaymentMethod,
        nonEmpty(req.body.referenceNumber) || null,
        nonEmpty(req.body.notes) || null,
        req.user.userId,
      ]
    );

    const payment = paymentInsert.rows[0];

    const paymentsResult = await client.query(
      `
      SELECT COALESCE(SUM("Amount"), 0) AS "TotalPaid"
      FROM "Payments"
      WHERE "InvoiceId" = $1
        AND "CompanyId" = $2
        AND COALESCE("IsDeleted", FALSE) = FALSE
        AND "Status" = 'Completed';
      `,
      [invoiceId, scope.companyId]
    );

    const totalPaid = parseFloat(paymentsResult.rows[0]?.TotalPaid || 0);
    const totalAmount = parseFloat(invoice.TotalAmount || 0);
    let paymentStatus = "Pending";
    if (totalPaid >= totalAmount) {
      paymentStatus = "Paid";
    } else if (totalPaid > 0) {
      paymentStatus = "Partial";
    }

    await client.query(
      `
      UPDATE "Invoices"
      SET "PaymentStatus" = $2,
          "UpdatedBy" = $3,
          "UpdatedAt" = NOW()
      WHERE "Id" = $1
        AND "CompanyId" = $4
        AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [invoiceId, paymentStatus, req.user.userId, scope.companyId]
    );

    const updatedInvoice = await client.query(
      `
      SELECT *
      FROM "Invoices"
      WHERE "Id" = $1
        AND "CompanyId" = $2
        AND COALESCE("IsDeleted", FALSE) = FALSE
      LIMIT 1;
      `,
      [invoiceId, scope.companyId]
    );

    await logAuditEvent({
      client,
      companyId: scope.companyId,
      userId: req.user.userId,
      eventType: "invoice.payment_recorded",
      action: "update",
      entityType: "Invoice",
      entityId: invoiceId,
      beforeData: invoice,
      afterData: updatedInvoice.rows[0],
      metadata: { paymentId: payment.Id, amount, paymentStatus, totalPaid },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    res.status(201).json({
      message: "Payment recorded successfully",
      data: { payment, invoice: updatedInvoice.rows[0] },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error recording payment:", error);
    res.status(500).json({ message: "Failed to record payment" });
  } finally {
    client.release();
  }
};

const convertQuoteToSalesOrder = async (req, res) => {
  const client = await appPool.connect();
  const quoteId = toInt(req.params.id);
  if (!quoteId) {
    return res.status(400).json({ message: "Invalid quote id" });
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

    const companyClause = scope.companyId != null ? `AND q."CompanyId" = $2` : "";
    const params = scope.companyId != null ? [quoteId, scope.companyId] : [quoteId];

    const quoteResult = await client.query(
      `
      SELECT q.*, a."Name" AS "AccountName", a."Email" AS "AccountEmail", a."Phone" AS "AccountPhone",
             a."BillingAddress", a."ShippingAddress",
             c."FirstName" AS "ContactFirstName", c."LastName" AS "ContactLastName",
             c."Email" AS "ContactEmail", c."Phone" AS "ContactPhone"
      FROM "Quotes" q
      LEFT JOIN "Accounts" a ON a."Id" = q."AccountId"
      LEFT JOIN "Contacts" c ON c."Id" = q."ContactId"
      WHERE q."Id" = $1
        AND COALESCE(q."IsDeleted", FALSE) = FALSE
        ${companyClause}
      LIMIT 1;
      `,
      params
    );

    const quote = quoteResult.rows[0];
    if (!quote) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Quote not found" });
    }

    if (!["accepted", "invoiced"].includes(String(quote.Status || "").toLowerCase())) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Only Accepted or Invoiced quotations can be converted to Sales Order" });
    }

    // Prevent duplicate Sales Order conversion unless allowMultiple
    if (!req.body?.allowMultiple) {
      const existingSo = await client.query(
        `
          SELECT "Id", "SONumber", "Status"
          FROM "SalesOrders"
          WHERE "QuoteId" = $1
            AND COALESCE("IsDeleted", FALSE) = FALSE
          ORDER BY "Id" DESC
          LIMIT 1;
        `,
        [quoteId]
      );
      if (existingSo.rows.length) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          message: `Sales Order ${existingSo.rows[0].SONumber || `#${existingSo.rows[0].Id}`} already exists for this quotation.`,
          existingSalesOrder: existingSo.rows[0],
        });
      }
    }

    const effectiveCompanyId = quote.CompanyId ?? scope.companyId ?? null;
    const customerName =
      quote.AccountName ||
      [quote.ContactFirstName, quote.ContactLastName].filter(Boolean).join(" ").trim() ||
      `Customer from ${quote.QuoteNumber}`;
    const customerEmail = quote.ContactEmail || quote.AccountEmail || null;
    const customerPhone = quote.ContactPhone || quote.AccountPhone || null;

    // Reuse existing matching Customer to avoid duplication
    let customerId = toInt(req.body?.customerId);
    if (!customerId) {
      const matchRes = await client.query(
        `
          SELECT "Id"
          FROM "Customers"
          WHERE COALESCE("IsDeleted", FALSE) = FALSE
            AND (
              ($1::text IS NOT NULL AND LOWER("Email") = LOWER($1))
              OR LOWER("Name") = LOWER($2)
            )
          ORDER BY "Id" ASC
          LIMIT 1;
        `,
        [customerEmail, customerName]
      );
      customerId = matchRes.rows[0]?.Id ?? null;
    }

    if (!customerId) {
      const createdCust = await client.query(
        `
          INSERT INTO "Customers" ("Name", "Email", "Phone", "Address", "CustomerType", "IsActive", "IsDeleted")
          VALUES ($1, $2, $3, $4, 'Corporate', TRUE, FALSE)
          RETURNING "Id";
        `,
        [customerName, customerEmail, customerPhone, quote.BillingAddress || quote.ShippingAddress || null]
      );
      customerId = createdCust.rows[0].Id;
    }

    const soInsert = await client.query(
      `
        INSERT INTO "SalesOrders" (
          "CustomerId", "CustomerName", "OrderDate", "Status", "Priority",
          "TotalAmount", "TaxAmount", "DiscountAmount",
          "BillingAddress", "ShippingAddress", "Notes",
          "CompanyId", "QuoteId", "OpportunityId", "PresaleId", "AccountId", "CreatedBy"
        )
        VALUES ($1, $2, CURRENT_DATE, 'Confirmed', 'Normal', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *;
      `,
      [
        customerId,
        customerName,
        Number(quote.Subtotal ?? quote.TotalAmount ?? 0),
        Number(quote.TaxAmount ?? 0),
        Number(quote.DiscountAmount ?? 0),
        quote.BillingAddress || null,
        quote.ShippingAddress || null,
        nonEmpty(req.body?.notes) || `Handover from Quotation ${quote.QuoteNumber}${quote.Notes ? ` | ${quote.Notes}` : ""}`,
        effectiveCompanyId,
        quoteId,
        quote.OpportunityId ?? null,
        quote.PresaleId ?? null,
        quote.AccountId ?? null,
        req.user.userId,
      ]
    );

    const salesOrder = soInsert.rows[0];

    await logAuditEvent({
      client,
      companyId: effectiveCompanyId,
      userId: req.user.userId,
      eventType: "quote.converted_to_sales_order",
      action: "convert",
      entityType: "Quote",
      entityId: quoteId,
      beforeData: quote,
      afterData: salesOrder,
      metadata: { salesOrderId: salesOrder.Id, customerId },
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    await client.query("COMMIT");
    return res.status(201).json({
      message: `Sales Order ${salesOrder.SONumber || `#${salesOrder.Id}`} created for handover`,
      data: { quote, salesOrder },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error converting quote to sales order:", error);
    return res.status(500).json({ message: "Failed to convert quote to sales order" });
  } finally {
    client.release();
  }
};

module.exports = {
  convertQuoteToInvoice,
  recordPayment,
  convertQuoteToSalesOrder,
};