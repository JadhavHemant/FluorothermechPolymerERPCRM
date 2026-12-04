const { createCrudController } = require("./crmCrudFactory");
const {
  applyOpportunityCloseLifecycle,
  ensureOpportunityForQualifiedLead,
  withAutoCreatedParties,
  withLinkedContactAccount,
  syncLeadConnectedRecords,
  syncContactConnectedRecords,
  syncOpportunityConnectedRecords,
  syncQuoteConnectedInvoices,
  syncInvoicePaymentStatus,
  generateEntityCode,
  enrichPresalePayload,
} = require("./crmAutoCreate");

const accountController = createCrudController({
  entityType: "Account",
  tableName: "Accounts",
  fields: [
    "CompanyId",
    "Name",
    "AccountType",
    "Website",
    "Email",
    "Phone",
    "BillingAddress",
    "ShippingAddress",
    "Description",
    "IndustryId",
    "AnnualRevenue",
    "EmployeeCount",
    "AccountOwnerId",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['a."Name"', 'a."Website"', 'i."Name"', 'ao."Name"'],
  alias: "a",
  joins: `
    LEFT JOIN "Industries" i ON i."Id" = a."IndustryId"
    LEFT JOIN "Users" ao ON ao."UserId" = a."AccountOwnerId"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = a."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = a."UpdatedBy"
  `,
  selectColumns: [
    'a.*',
    'i."Name" AS "IndustryName"',
    'ao."Name" AS "AccountOwnerName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['a."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AccountOwnerId"] },
  touchUpdatedAt: true,
});

const contactController = createCrudController({
  entityType: "Contact",
  tableName: "Contacts",
  fields: [
    "CompanyId",
    "AccountId",
    "FirstName",
    "MiddleName",
    "LastName",
    "Email",
    "Phone",
    "AltPhone",
    "LinkedinUrl",
    "Title",
    "AssignedTo",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['c."FirstName"', 'c."LastName"', 'c."Email"', 'c."Phone"', 'a."Name"'],
  alias: "c",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = c."AccountId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = c."AssignedTo"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = c."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = c."UpdatedBy"
  `,
  selectColumns: [
    'c.*',
    'a."Name" AS "AccountName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['c."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo"] },
  beforeCreate: ({ payload, client }) => withLinkedContactAccount({ payload, client }),
  afterUpdate: ({ updatedRecord, existingRecord, client }) =>
    syncContactConnectedRecords({ client, contactRecord: updatedRecord, previousContact: existingRecord }),
  touchUpdatedAt: true,
});

const leadController = createCrudController({
  entityType: "Lead",
  tableName: "Leads",
  fields: [
    "CompanyId",
    "LeadNumber",
    "LeadName",
    "AccountId",
    "ContactId",
    "LeadSourceId",
    "ProductCategoryId",
    "FollowupTypeId",
    "IndustryId",
    "ProspectAccountName",
    "ProspectAccountWebsite",
    "ProspectContactFirstName",
    "ProspectContactLastName",
    "ProspectContactEmail",
    "ProspectContactPhone",
    "ProspectContactTitle",
    "BillingAddress",
    "Status",
    "Rating",
    "ProgressPercentage",
    "FollowUpDate",
    "ExpectedValue",
    "ConvertedAt",
    "LostReason",
    "Description",
    "Comments",
    "AssignedTo",
    "AssignedFrom",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['l."LeadNumber"', 'l."LeadName"', 'a."Name"', 'co."FirstName"', 'co."LastName"', 'l."Status"', 'l."Description"'],
  alias: "l",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = l."AccountId"
    LEFT JOIN "Contacts" co ON co."Id" = l."ContactId"
    LEFT JOIN "LeadSources" ls ON ls."Id" = l."LeadSourceId"
    LEFT JOIN "FollowupTypes" ft ON ft."Id" = l."FollowupTypeId"
    LEFT JOIN "Industries" ind ON ind."Id" = l."IndustryId"
    LEFT JOIN "ProductCategories" pc ON pc."Id" = l."ProductCategoryId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = l."AssignedTo"
    LEFT JOIN "Users" assigned_from_user ON assigned_from_user."UserId" = l."AssignedFrom"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = l."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = l."UpdatedBy"
  `,
  selectColumns: [
    'l.*',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(co."FirstName", '') || ' ' || COALESCE(co."LastName", '')) AS "ContactName"`,
    'ls."Name" AS "LeadSourceName"',
    'ft."Name" AS "FollowupTypeName"',
    'ind."Name" AS "IndustryName"',
    'pc."CategoryName" AS "ProductCategoryName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'assigned_from_user."Name" AS "AssignedFromName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
    `(
      SELECT o1."Id"
      FROM "Opportunities" o1
      WHERE o1."LeadId" = l."Id" AND COALESCE(o1."IsDeleted", FALSE) = FALSE
      ORDER BY o1."Id" ASC
      LIMIT 1
    ) AS "ConvertedOpportunityId"`,
    `(
      SELECT o1."OpportunityName"
      FROM "Opportunities" o1
      WHERE o1."LeadId" = l."Id" AND COALESCE(o1."IsDeleted", FALSE) = FALSE
      ORDER BY o1."Id" ASC
      LIMIT 1
    ) AS "ConvertedOpportunityName"`,
    `(
      SELECT o1."OpportunityNumber"
      FROM "Opportunities" o1
      WHERE o1."LeadId" = l."Id" AND COALESCE(o1."IsDeleted", FALSE) = FALSE
      ORDER BY o1."Id" ASC
      LIMIT 1
    ) AS "ConvertedOpportunityNumber"`,
    `(
      SELECT p1."Id"
      FROM "Presales" p1
      WHERE (p1."LeadId" = l."Id" OR p1."OpportunityId" IN (
        SELECT o2."Id" FROM "Opportunities" o2 WHERE o2."LeadId" = l."Id" AND COALESCE(o2."IsDeleted", FALSE) = FALSE
      ))
        AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleId"`,
    `(
      SELECT p1."PresaleNumber"
      FROM "Presales" p1
      WHERE (p1."LeadId" = l."Id" OR p1."OpportunityId" IN (
        SELECT o2."Id" FROM "Opportunities" o2 WHERE o2."LeadId" = l."Id" AND COALESCE(o2."IsDeleted", FALSE) = FALSE
      ))
        AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleNumber"`,
    `(
      SELECT q1."Id"
      FROM "Quotes" q1
      LEFT JOIN "Opportunities" o2 ON o2."Id" = q1."OpportunityId"
      LEFT JOIN "Presales" p2 ON p2."Id" = q1."PresaleId"
      WHERE (o2."LeadId" = l."Id" OR p2."LeadId" = l."Id")
        AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteId"`,
    `(
      SELECT q1."QuoteNumber"
      FROM "Quotes" q1
      LEFT JOIN "Opportunities" o2 ON o2."Id" = q1."OpportunityId"
      LEFT JOIN "Presales" p2 ON p2."Id" = q1."PresaleId"
      WHERE (o2."LeadId" = l."Id" OR p2."LeadId" = l."Id")
        AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteNumber"`,
    `(
      SELECT so1."Id"
      FROM "SalesOrders" so1
      LEFT JOIN "Opportunities" o2 ON o2."Id" = so1."OpportunityId"
      LEFT JOIN "Presales" p2 ON p2."Id" = so1."PresaleId"
      WHERE (o2."LeadId" = l."Id" OR p2."LeadId" = l."Id")
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SalesOrderId"`,
    `(
      SELECT so1."SONumber"
      FROM "SalesOrders" so1
      LEFT JOIN "Opportunities" o2 ON o2."Id" = so1."OpportunityId"
      LEFT JOIN "Presales" p2 ON p2."Id" = so1."PresaleId"
      WHERE (o2."LeadId" = l."Id" OR p2."LeadId" = l."Id")
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SONumber"`,
  ],
  defaultFilters: ['l."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo", "AssignedFrom"] },
  beforeCreate: async ({ payload, client }) => {
    const nextPayload = { ...payload };
    if (!nextPayload.LeadNumber) {
      nextPayload.LeadNumber = await generateEntityCode({
        client,
        tableName: "Leads",
        columnName: "LeadNumber",
        prefix: "LD",
        companyId: nextPayload.CompanyId ?? null,
      });
    }
    return nextPayload;
  },
  beforeUpdate: ({ payload, existingRecord, client }) =>
    ensureOpportunityForQualifiedLead({
      payload,
      existingRecord,
      client,
    }),
  afterUpdate: ({ updatedRecord, existingRecord, client }) =>
    syncLeadConnectedRecords({ client, leadRecord: updatedRecord, previousLead: existingRecord }),
  touchUpdatedAt: true,
  augmentListQuery: async ({ req, alias, values, conditions }) => {
    if (req.query.lifecycleScope === "active" && !req.query.status) {
      const firstIndex = values.push("Qualified");
      const secondIndex = values.push("Disqualified");
      conditions.push(
        `${alias}."Status" NOT IN ($${firstIndex}, $${secondIndex})`
      );
    }

    return { values, conditions };
  },
});

const opportunityController = createCrudController({
  entityType: "Opportunity",
  tableName: "Opportunities",
  fields: [
    "CompanyId",
    "OpportunityNumber",
    "LeadId",
    "AccountId",
    "ContactId",
    "OpportunityName",
    "SalesStageId",
    "LeadSourceId",
    "ProductCategoryId",
    "IndustryId",
    "BudgetAmount",
    "EstCloseDate",
    "Probability",
    "ProgressPercentage",
    "Description",
    "QualificationComments",
    "DetailedSummary",
    "WonAt",
    "LostAt",
    "Status",
    "CloseReason",
    "AssignedTo",
    "AssignedFrom",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['o."OpportunityNumber"', 'o."OpportunityName"', 'a."Name"', 's."Name"', 'o."Description"', 'o."Status"'],
  alias: "o",
  joins: `
    LEFT JOIN "Leads" l ON l."Id" = o."LeadId"
    LEFT JOIN "Accounts" a ON a."Id" = o."AccountId"
    LEFT JOIN "Contacts" c ON c."Id" = o."ContactId"
    LEFT JOIN "SalesStages" s ON s."Id" = o."SalesStageId"
    LEFT JOIN "LeadSources" ls ON ls."Id" = o."LeadSourceId"
    LEFT JOIN "Industries" ind ON ind."Id" = o."IndustryId"
    LEFT JOIN "ProductCategories" pc ON pc."Id" = o."ProductCategoryId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = o."AssignedTo"
    LEFT JOIN "Users" assigned_from_user ON assigned_from_user."UserId" = o."AssignedFrom"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = o."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = o."UpdatedBy"
  `,
  selectColumns: [
    'o.*',
    'l."LeadNumber"',
    'l."LeadName"',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(c."FirstName", '') || ' ' || COALESCE(c."LastName", '')) AS "ContactName"`,
    's."Name" AS "SalesStageName"',
    'ls."Name" AS "LeadSourceName"',
    'ind."Name" AS "IndustryName"',
    'pc."CategoryName" AS "ProductCategoryName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'assigned_from_user."Name" AS "AssignedFromName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
    `(
      SELECT p1."Id"
      FROM "Presales" p1
      WHERE p1."OpportunityId" = o."Id" AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleId"`,
    `(
      SELECT p1."PresaleNumber"
      FROM "Presales" p1
      WHERE p1."OpportunityId" = o."Id" AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleNumber"`,
    `(
      SELECT q1."Id"
      FROM "Quotes" q1
      WHERE q1."OpportunityId" = o."Id" AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteId"`,
    `(
      SELECT q1."QuoteNumber"
      FROM "Quotes" q1
      WHERE q1."OpportunityId" = o."Id" AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteNumber"`,
    `(
      SELECT so1."Id"
      FROM "SalesOrders" so1
      WHERE so1."OpportunityId" = o."Id"
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SalesOrderId"`,
    `(
      SELECT so1."SONumber"
      FROM "SalesOrders" so1
      WHERE so1."OpportunityId" = o."Id"
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SONumber"`,
  ],
  defaultFilters: ['o."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo", "AssignedFrom"] },
  beforeCreate: async ({ payload, client }) => {
    const nextPayload = { ...payload };
    if (!nextPayload.OpportunityNumber) {
      nextPayload.OpportunityNumber = await generateEntityCode({
        client,
        tableName: "Opportunities",
        columnName: "OpportunityNumber",
        prefix: "OPP",
        companyId: nextPayload.CompanyId ?? null,
      });
    }
    const enrichedPayload = await withAutoCreatedParties({
      payload: nextPayload,
      client,
      fallbackAccountName: nextPayload.AutoAccountName || nextPayload.OpportunityName,
    });

    return applyOpportunityCloseLifecycle({
      payload: enrichedPayload,
      existingRecord: {},
    });
  },
  beforeUpdate: ({ payload, existingRecord }) =>
    applyOpportunityCloseLifecycle({
      payload,
      existingRecord,
    }),
  afterUpdate: ({ updatedRecord, existingRecord, client }) =>
    syncOpportunityConnectedRecords({
      client,
      opportunityRecord: updatedRecord,
      previousOpportunity: existingRecord,
    }),
  touchUpdatedAt: true,
  augmentListQuery: async ({ req, alias, values, conditions }) => {
    if (req.query.lifecycleScope === "active" && !req.query.status) {
      const statusIndex = values.push("Open");
      conditions.push(`COALESCE(${alias}."Status", 'Open') = $${statusIndex}`);
    }

    return { values, conditions };
  },
});

const opportunityProductController = createCrudController({
  entityType: "OpportunityProduct",
  tableName: "OpportunityProducts",
  fields: [
    "CompanyId",
    "OpportunityId",
    "ProductId",
    "Quantity",
    "UnitPrice",
    "DiscountPct",
    "TaxPct",
    "Notes",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['o."OpportunityName"', 'p."ProductName"', 'op."Notes"'],
  alias: "op",
  joins: `
    LEFT JOIN "Opportunities" o ON o."Id" = op."OpportunityId"
    LEFT JOIN "Products" p ON p."Id" = op."ProductId"
  `,
  selectColumns: [
    'op.*',
    'o."OpportunityName"',
    'p."ProductName"',
    'p."ProductCode"',
  ],
  defaultFilters: ['op."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy"] },
  touchUpdatedAt: true,
});

const activityController = createCrudController({
  entityType: "Activity",
  tableName: "Activities",
  fields: [
    "CompanyId",
    "LeadId",
    "AccountId",
    "ContactId",
    "OpportunityId",
    "Type",
    "Subject",
    "Description",
    "DueDate",
    "Status",
    "Priority",
    "AssignedTo",
    "ReminderAt",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['ac."Subject"', 'ac."Description"', 'ac."Type"', 'ac."Status"', 'ac."Priority"'],
  alias: "ac",
  joins: `
    LEFT JOIN "Leads" l ON l."Id" = ac."LeadId"
    LEFT JOIN "Accounts" a ON a."Id" = ac."AccountId"
    LEFT JOIN "Contacts" c ON c."Id" = ac."ContactId"
    LEFT JOIN "Opportunities" o ON o."Id" = ac."OpportunityId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = ac."AssignedTo"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = ac."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = ac."UpdatedBy"
  `,
  selectColumns: [
    'ac.*',
    'l."Status" AS "LeadStatus"',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(c."FirstName", '') || ' ' || COALESCE(c."LastName", '')) AS "ContactName"`,
    'o."OpportunityName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['ac."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo"] },
  touchUpdatedAt: true,
});

const quoteController = createCrudController({
  entityType: "Quote",
  tableName: "Quotes",
  fields: [
    "CompanyId",
    "QuoteNumber",
    "AccountId",
    "ContactId",
    "OpportunityId",
    "PresaleId",
    "ValidTillDate",
    "Status",
    "Subtotal",
    "DiscountAmount",
    "TaxAmount",
    "TotalAmount",
    "CurrencyId",
    "CurrencyCode",
    "DeliveryTimeline",
    "PaymentTerms",
    "TermsAndConditions",
    "Notes",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['q."QuoteNumber"', 'a."Name"', 'o."OpportunityName"', 'p."PresaleNumber"', 'q."Status"'],
  alias: "q",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = q."AccountId"
    LEFT JOIN "Contacts" c ON c."Id" = q."ContactId"
    LEFT JOIN "Opportunities" o ON o."Id" = q."OpportunityId"
    LEFT JOIN "Presales" p ON p."Id" = q."PresaleId"
    LEFT JOIN "Leads" l ON l."Id" = COALESCE(p."LeadId", o."LeadId")
    LEFT JOIN "Currencies" cur ON cur."Id" = q."CurrencyId"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = q."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = q."UpdatedBy"
  `,
  selectColumns: [
    'q.*',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(c."FirstName", '') || ' ' || COALESCE(c."LastName", '')) AS "ContactName"`,
    'o."OpportunityName"',
    'o."OpportunityNumber"',
    'COALESCE(p."LeadId", o."LeadId") AS "LeadId"',
    'l."LeadNumber"',
    'p."PresaleNumber"',
    'cur."Name" AS "CurrencyName"',
    'COALESCE(NULLIF(q."CurrencyCode", \'\'), cur."Code") AS "ResolvedCurrencyCode"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
    `(
      SELECT so1."Id"
      FROM "SalesOrders" so1
      WHERE so1."QuoteId" = q."Id"
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SalesOrderId"`,
    `(
      SELECT so1."SONumber"
      FROM "SalesOrders" so1
      WHERE so1."QuoteId" = q."Id"
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SONumber"`,
  ],
  defaultFilters: ['q."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy"] },
  beforeCreate: async ({ payload, client }) => {
    const nextPayload = { ...payload };
    if (!nextPayload.QuoteNumber) {
      nextPayload.QuoteNumber = await generateEntityCode({
        client,
        tableName: "Quotes",
        columnName: "QuoteNumber",
        prefix: "Q",
        companyId: nextPayload.CompanyId ?? null,
      });
    }
    return nextPayload;
  },
  afterUpdate: ({ updatedRecord, existingRecord, client }) =>
    syncQuoteConnectedInvoices({ client, quoteRecord: updatedRecord, previousQuote: existingRecord }),
  touchUpdatedAt: true,
});

const invoiceController = createCrudController({
  entityType: "Invoice",
  tableName: "Invoices",
  fields: [
    "CompanyId",
    "InvoiceNumber",
    "AccountId",
    "OpportunityId",
    "QuoteId",
    "Subtotal",
    "TaxAmount",
    "TotalAmount",
    "PaymentStatus",
    "PaymentMethod",
    "DueDate",
    "GeneratedDate",
    "Notes",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['i."InvoiceNumber"', 'a."Name"', 'o."OpportunityName"', 'i."PaymentStatus"'],
  alias: "i",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = i."AccountId"
    LEFT JOIN "Opportunities" o ON o."Id" = i."OpportunityId"
    LEFT JOIN "Quotes" q ON q."Id" = i."QuoteId"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = i."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = i."UpdatedBy"
  `,
  selectColumns: [
    'i.*',
    'a."Name" AS "AccountName"',
    'o."OpportunityName"',
    'q."QuoteNumber"',
    'q."Status" AS "QuoteStatus"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['i."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy"] },
  touchUpdatedAt: true,
});

const paymentController = createCrudController({
  entityType: "Payment",
  tableName: "Payments",
  fields: [
    "CompanyId",
    "InvoiceId",
    "Amount",
    "PaymentDate",
    "PaymentMethod",
    "ReferenceNumber",
    "Status",
    "Notes",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['p."ReferenceNumber"', 'p."PaymentMethod"', 'p."Status"', 'i."InvoiceNumber"', 'a."Name"'],
  alias: "p",
  joins: `
    LEFT JOIN "Invoices" i ON i."Id" = p."InvoiceId"
    LEFT JOIN "Accounts" a ON a."Id" = i."AccountId"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = p."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = p."UpdatedBy"
  `,
  selectColumns: [
    'p.*',
    'i."InvoiceNumber"',
    'i."PaymentStatus" AS "InvoicePaymentStatus"',
    'i."TotalAmount" AS "InvoiceTotalAmount"',
    'a."Name" AS "AccountName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['p."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy"] },
  afterCreate: ({ createdRecord, req, client }) =>
    syncInvoicePaymentStatus({
      client,
      invoiceId: createdRecord?.InvoiceId,
      updatedBy: req.user?.userId ?? null,
    }),
  afterUpdate: async ({ updatedRecord, existingRecord, req, client }) => {
    if (existingRecord?.InvoiceId && existingRecord.InvoiceId !== updatedRecord?.InvoiceId) {
      await syncInvoicePaymentStatus({
        client,
        invoiceId: existingRecord.InvoiceId,
        updatedBy: req.user?.userId ?? null,
      });
    }
    if (updatedRecord?.InvoiceId) {
      await syncInvoicePaymentStatus({
        client,
        invoiceId: updatedRecord.InvoiceId,
        updatedBy: req.user?.userId ?? null,
      });
    }
  },
  touchUpdatedAt: true,
});

const retentionController = createCrudController({
  entityType: "Retention",
  tableName: "Retentions",
  fields: [
    "CompanyId",
    "AccountId",
    "ContactId",
    "OpportunityId",
    "Type",
    "Status",
    "NextActionDate",
    "ReminderDate",
    "Notes",
    "AssignedTo",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['r."Type"', 'r."Status"', 'a."Name"', 'o."OpportunityName"'],
  alias: "r",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = r."AccountId"
    LEFT JOIN "Contacts" c ON c."Id" = r."ContactId"
    LEFT JOIN "Opportunities" o ON o."Id" = r."OpportunityId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = r."AssignedTo"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = r."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = r."UpdatedBy"
  `,
  selectColumns: [
    'r.*',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(c."FirstName", '') || ' ' || COALESCE(c."LastName", '')) AS "ContactName"`,
    'o."OpportunityName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
  ],
  defaultFilters: ['r."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo"] },
  touchUpdatedAt: true,
});

const presalesController = createCrudController({
  entityType: "Presale",
  tableName: "Presales",
  fields: [
    "CompanyId",
    "PresaleNumber",
    "SourceType",
    "SourceReferenceNumber",
    "ConversionDate",
    "LeadId",
    "OpportunityId",
    "CaseId",
    "AccountId",
    "ContactId",
    "IndustryId",
    "ClientName",
    "RelatedTo",
    "CustomerEmail",
    "CustomerPhone",
    "BillingAddress",
    "ShippingAddress",
    "OwnerId",
    "AssignedTeamId",
    "Priority",
    "StartDate",
    "EndDate",
    "ETA",
    "DurationMinutes",
    "Status",
    "Hyperscaler",
    "FollowUpTriggerStatus",
    "TaskTypeId",
    "RequirementTitle",
    "CustomerExpectations",
    "TechnicalRequirements",
    "BusinessRequirements",
    "ExistingSystemDetails",
    "ProposedSolution",
    "SpecialInstructions",
    "TechnicalFeasibility",
    "RequiredProductsServices",
    "EstimatedResources",
    "ImplementationComplexity",
    "TechnicalNotes",
    "RisksDependencies",
    "EstimatedCost",
    "EstimatedRevenue",
    "CurrencyId",
    "CurrencyCode",
    "DiscountAmount",
    "ExpectedDeliveryTimeline",
    "PaymentTerms",
    "CommercialNotes",
    "MeetingNotes",
    "CustomerDiscussions",
    "ApprovalStatus",
    "Documents",
    "DetailedSummary",
    "Description",
    "Comments",
    "AssignedTo",
    "AssignedFrom",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: [
    'p."PresaleNumber"',
    'p."SourceReferenceNumber"',
    'p."RequirementTitle"',
    'p."ClientName"',
    'p."RelatedTo"',
    'tt."Name"',
    'p."Status"',
    'o."OpportunityName"',
    'cs."Subject"',
  ],
  alias: "p",
  joins: `
    LEFT JOIN "TaskTypes" tt ON tt."Id" = p."TaskTypeId"
    LEFT JOIN "Leads" l ON l."Id" = p."LeadId"
    LEFT JOIN "Opportunities" o ON o."Id" = p."OpportunityId"
    LEFT JOIN "Cases" cs ON cs."Id" = p."CaseId"
    LEFT JOIN "Accounts" a ON a."Id" = COALESCE(p."AccountId", o."AccountId", l."AccountId", cs."AccountId")
    LEFT JOIN "Contacts" co ON co."Id" = COALESCE(p."ContactId", o."ContactId", l."ContactId", cs."ContactId")
    LEFT JOIN "Industries" ind ON ind."Id" = COALESCE(p."IndustryId", a."IndustryId", o."IndustryId", l."IndustryId")
    LEFT JOIN "Users" owner_user ON owner_user."UserId" = p."OwnerId"
    LEFT JOIN "Groups" team_group ON team_group."Id" = p."AssignedTeamId"
    LEFT JOIN "Currencies" cur ON cur."Id" = p."CurrencyId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = p."AssignedTo"
    LEFT JOIN "Users" assigned_from_user ON assigned_from_user."UserId" = p."AssignedFrom"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = p."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = p."UpdatedBy"
  `,
  selectColumns: [
    'p.*',
    'tt."Name" AS "TaskTypeName"',
    'l."LeadNumber"',
    'l."LeadName"',
    'o."OpportunityNumber"',
    'o."OpportunityName"',
    'cs."CaseNumber"',
    'cs."Subject" AS "CaseSubject"',
    'a."Id" AS "ResolvedAccountId"',
    'a."Name" AS "AccountName"',
    'a."AccountType"',
    'a."Website" AS "AccountWebsite"',
    'co."Id" AS "ResolvedContactId"',
    `TRIM(COALESCE(co."FirstName", '') || ' ' || COALESCE(co."LastName", '')) AS "ContactName"`,
    'co."Email" AS "ContactEmail"',
    'co."Phone" AS "ContactPhone"',
    'co."Title" AS "ContactTitle"',
    'ind."Name" AS "IndustryName"',
    'owner_user."Name" AS "OwnerName"',
    'team_group."Name" AS "AssignedTeamName"',
    'cur."Name" AS "CurrencyName"',
    'COALESCE(NULLIF(p."CurrencyCode", \'\'), cur."Code") AS "ResolvedCurrencyCode"',
    'COALESCE(NULLIF(p."ClientName", \'\'), a."Name") AS "ResolvedClientName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'assigned_from_user."Name" AS "AssignedFromName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
    `(
      SELECT q1."Id"
      FROM "Quotes" q1
      WHERE (q1."PresaleId" = p."Id" OR (p."OpportunityId" IS NOT NULL AND q1."OpportunityId" = p."OpportunityId"))
        AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteId"`,
    `(
      SELECT q1."QuoteNumber"
      FROM "Quotes" q1
      WHERE (q1."PresaleId" = p."Id" OR (p."OpportunityId" IS NOT NULL AND q1."OpportunityId" = p."OpportunityId"))
        AND COALESCE(q1."IsDeleted", FALSE) = FALSE
      ORDER BY q1."Id" DESC
      LIMIT 1
    ) AS "QuoteNumber"`,
    `(
      SELECT so1."Id"
      FROM "SalesOrders" so1
      WHERE (so1."PresaleId" = p."Id" OR (p."OpportunityId" IS NOT NULL AND so1."OpportunityId" = p."OpportunityId"))
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SalesOrderId"`,
    `(
      SELECT so1."SONumber"
      FROM "SalesOrders" so1
      WHERE (so1."PresaleId" = p."Id" OR (p."OpportunityId" IS NOT NULL AND so1."OpportunityId" = p."OpportunityId"))
        AND COALESCE(so1."IsDeleted", FALSE) = FALSE
      ORDER BY so1."Id" DESC
      LIMIT 1
    ) AS "SONumber"`,
  ],
  defaultFilters: ['p."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "OwnerId", "AssignedTo", "AssignedFrom"] },
  beforeCreate: ({ payload, client }) => enrichPresalePayload({ client, payload }),
  beforeUpdate: ({ payload, existingRecord, client }) =>
    enrichPresalePayload({ client, payload, existingRecord }),
  touchUpdatedAt: true,
});

const caseController = createCrudController({
  entityType: "Case",
  tableName: "Cases",
  fields: [
    "CompanyId",
    "CaseNumber",
    "AccountId",
    "ContactId",
    "LeadId",
    "OpportunityId",
    "Subject",
    "Status",
    "Priority",
    "Description",
    "Resolution",
    "AssignedTo",
    "AssignedFrom",
    "CustomData",
    "CreatedBy",
    "UpdatedBy",
    "IsActive",
    "IsDeleted",
    "Flag",
  ],
  searchColumns: ['cs."CaseNumber"', 'cs."Subject"', 'cs."Status"', 'cs."Priority"', 'a."Name"', 'o."OpportunityName"'],
  alias: "cs",
  joins: `
    LEFT JOIN "Accounts" a ON a."Id" = cs."AccountId"
    LEFT JOIN "Contacts" c ON c."Id" = cs."ContactId"
    LEFT JOIN "Leads" l ON l."Id" = cs."LeadId"
    LEFT JOIN "Opportunities" o ON o."Id" = cs."OpportunityId"
    LEFT JOIN "Users" assigned_to_user ON assigned_to_user."UserId" = cs."AssignedTo"
    LEFT JOIN "Users" assigned_from_user ON assigned_from_user."UserId" = cs."AssignedFrom"
    LEFT JOIN "Users" created_by_user ON created_by_user."UserId" = cs."CreatedBy"
    LEFT JOIN "Users" updated_by_user ON updated_by_user."UserId" = cs."UpdatedBy"
  `,
  selectColumns: [
    'cs.*',
    'a."Name" AS "AccountName"',
    `TRIM(COALESCE(c."FirstName", '') || ' ' || COALESCE(c."LastName", '')) AS "ContactName"`,
    'l."LeadNumber"',
    'l."Status" AS "LeadStatus"',
    'o."OpportunityNumber"',
    'o."OpportunityName"',
    'assigned_to_user."Name" AS "AssignedToName"',
    'assigned_from_user."Name" AS "AssignedFromName"',
    'created_by_user."Name" AS "CreatedByName"',
    'updated_by_user."Name" AS "UpdatedByName"',
    `(
      SELECT p1."Id"
      FROM "Presales" p1
      WHERE p1."CaseId" = cs."Id" AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleId"`,
    `(
      SELECT p1."PresaleNumber"
      FROM "Presales" p1
      WHERE p1."CaseId" = cs."Id" AND COALESCE(p1."IsDeleted", FALSE) = FALSE
      ORDER BY p1."Id" DESC
      LIMIT 1
    ) AS "PresaleNumber"`,
  ],
  defaultFilters: ['cs."IsDeleted" = FALSE'],
  accessControl: { ownerColumns: ["CreatedBy", "AssignedTo", "AssignedFrom"] },
  beforeCreate: async ({ payload, client }) => {
    const nextPayload = { ...payload };
    if (!nextPayload.CaseNumber) {
      nextPayload.CaseNumber = await generateEntityCode({
        client,
        tableName: "Cases",
        columnName: "CaseNumber",
        prefix: "CS",
        companyId: nextPayload.CompanyId ?? null,
      });
    }
    return nextPayload;
  },
  touchUpdatedAt: true,
});

module.exports = {
  accountController,
  contactController,
  leadController,
  opportunityController,
  opportunityProductController,
  activityController,
  quoteController,
  invoiceController,
  paymentController,
  retentionController,
  presalesController,
  caseController,
};
