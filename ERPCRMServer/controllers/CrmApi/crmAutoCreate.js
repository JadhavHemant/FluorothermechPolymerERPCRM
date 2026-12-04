const nonEmpty = (value) => {
  if (typeof value !== "string") {
    return value ?? null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const normalizePhone = (value) => {
  const raw = nonEmpty(value);
  if (!raw) {
    return null;
  }

  const digits = String(raw).replace(/\D/g, "");
  return digits || null;
};

const splitFullName = (fullName) => {
  const safeName = nonEmpty(fullName);
  if (!safeName) {
    return { firstName: null, lastName: null };
  }

  const parts = safeName.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: null };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
};

const titleCase = (value) =>
  String(value || "")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

const buildContactIdentity = (payload) => {
  const derived = splitFullName(payload.AutoContactName);
  const firstName =
    nonEmpty(payload.ProspectContactFirstName) ||
    nonEmpty(payload.AutoContactFirstName) ||
    derived.firstName;
  const lastName =
    nonEmpty(payload.ProspectContactLastName) ||
    nonEmpty(payload.AutoContactLastName) ||
    derived.lastName;
  const email =
    nonEmpty(payload.ProspectContactEmail)?.toLowerCase() ||
    nonEmpty(payload.AutoContactEmail)?.toLowerCase() ||
    null;
  const phone = nonEmpty(payload.ProspectContactPhone) || nonEmpty(payload.AutoContactPhone);
  const normalizedPhone = normalizePhone(payload.ProspectContactPhone) || normalizePhone(payload.AutoContactPhone);
  const title = nonEmpty(payload.ProspectContactTitle) || nonEmpty(payload.AutoContactTitle);

  return { firstName, lastName, email, phone, normalizedPhone, title };
};

const deriveAccountName = ({ payload, fallbackName }) => {
  const directName =
    nonEmpty(payload.ProspectAccountName) ||
    nonEmpty(payload.AutoAccountName) ||
    nonEmpty(fallbackName);
  if (directName) {
    return directName;
  }

  const { firstName, lastName, email } = buildContactIdentity(payload);

  if (email && email.includes("@")) {
    const domainPart = email.split("@")[1]?.split(".")[0];
    if (domainPart) {
      return titleCase(domainPart);
    }
  }

  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  return fullName || null;
};

const findExistingAccount = async ({ client, payload, accountName }) => {
  if (!accountName) {
    return null;
  }

  const query = `
    SELECT "Id"
    FROM "Accounts"
    WHERE COALESCE("IsDeleted", FALSE) = FALSE
      AND LOWER("Name") = LOWER($1)
      AND (
        ($2::int IS NULL AND "CompanyId" IS NULL)
        OR "CompanyId" = $2
      )
    ORDER BY "Id" ASC
    LIMIT 1;
  `;

  const { rows } = await client.query(query, [accountName, payload.CompanyId ?? null]);
  return rows[0]?.Id ?? null;
};

const insertAccount = async ({ client, payload, fallbackName }) => {
  const accountName = deriveAccountName({ payload, fallbackName });
  if (!accountName) {
    return null;
  }

  const existingAccountId = await findExistingAccount({
    client,
    payload,
    accountName,
  });
  if (existingAccountId) {
    return existingAccountId;
  }

  const query = `
    INSERT INTO "Accounts" (
      "CompanyId",
      "Name",
      "Website",
      "Description",
      "IndustryId",
      "CreatedBy",
      "IsActive",
      "IsDeleted",
      "Flag"
    )
    VALUES ($1, $2, $3, $4, $5, $6, TRUE, FALSE, FALSE)
    RETURNING "Id";
  `;

  const values = [
    payload.CompanyId ?? null,
    accountName,
    nonEmpty(payload.ProspectAccountWebsite) || nonEmpty(payload.AutoAccountWebsite) || nonEmpty(payload.Website),
    nonEmpty(payload.AutoAccountDescription) || nonEmpty(payload.Description),
    payload.IndustryId ?? null,
    payload.CreatedBy ?? null,
  ];

  const { rows } = await client.query(query, values);
  return rows[0]?.Id ?? null;
};

const findExistingContact = async ({ client, payload, accountId, contact }) => {
  if (contact.email) {
    const byEmailQuery = `
      SELECT "Id", "AccountId"
      FROM "Contacts"
      WHERE COALESCE("IsDeleted", FALSE) = FALSE
        AND LOWER("Email") = LOWER($1)
        AND (
          ($2::int IS NULL AND "CompanyId" IS NULL)
          OR "CompanyId" = $2
        )
      ORDER BY CASE WHEN "AccountId" = $3 THEN 0 ELSE 1 END, "Id" ASC
      LIMIT 1;
    `;

    const byEmail = await client.query(byEmailQuery, [
      contact.email,
      payload.CompanyId ?? null,
      accountId ?? null,
    ]);

    if (byEmail.rows[0]?.Id) {
      return byEmail.rows[0];
    }
  }

  if (contact.normalizedPhone) {
    const byPhoneQuery = `
      SELECT "Id", "AccountId"
      FROM "Contacts"
      WHERE COALESCE("IsDeleted", FALSE) = FALSE
        AND (
          REGEXP_REPLACE(COALESCE("Phone", ''), '\\D', '', 'g') = $1
          OR REGEXP_REPLACE(COALESCE("AltPhone", ''), '\\D', '', 'g') = $1
        )
        AND (
          ($2::int IS NULL AND "CompanyId" IS NULL)
          OR "CompanyId" = $2
        )
      ORDER BY CASE WHEN "AccountId" = $3 THEN 0 ELSE 1 END, "Id" ASC
      LIMIT 1;
    `;

    const byPhone = await client.query(byPhoneQuery, [
      contact.normalizedPhone,
      payload.CompanyId ?? null,
      accountId ?? null,
    ]);

    if (byPhone.rows[0]?.Id) {
      return byPhone.rows[0];
    }
  }

  if (contact.firstName || contact.lastName) {
    const byNameQuery = `
      SELECT "Id", "AccountId"
      FROM "Contacts"
      WHERE COALESCE("IsDeleted", FALSE) = FALSE
        AND COALESCE(LOWER("FirstName"), '') = COALESCE(LOWER($1), '')
        AND COALESCE(LOWER("LastName"), '') = COALESCE(LOWER($2), '')
        AND (
          ($3::int IS NULL AND "CompanyId" IS NULL)
          OR "CompanyId" = $3
        )
        AND (
          ($4::int IS NULL AND "AccountId" IS NULL)
          OR "AccountId" = $4
        )
      ORDER BY "Id" ASC
      LIMIT 1;
    `;

    const byName = await client.query(byNameQuery, [
      contact.firstName,
      contact.lastName,
      payload.CompanyId ?? null,
      accountId ?? null,
    ]);

    if (byName.rows[0]?.Id) {
      return byName.rows[0];
    }
  }

  return null;
};

const linkContactToAccount = async ({ client, contactId, accountId, payload }) => {
  if (!contactId || !accountId) {
    return;
  }

  await client.query(
    `
      UPDATE "Contacts"
      SET "AccountId" = $2,
          "UpdatedBy" = COALESCE($3, "UpdatedBy"),
          "UpdatedAt" = NOW()
      WHERE "Id" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE
        AND ("AccountId" IS NULL OR "AccountId" <> $2);
    `,
    [contactId, accountId, payload.UpdatedBy ?? payload.CreatedBy ?? null]
  );
};

const insertContact = async ({ client, payload, accountId }) => {
  const contact = buildContactIdentity(payload);

  if (!contact.firstName && !contact.lastName && !contact.email && !contact.phone) {
    return null;
  }

  const existingContact = await findExistingContact({
    client,
    payload,
    accountId,
    contact,
  });
  if (existingContact?.Id) {
    if (accountId && !existingContact.AccountId) {
      await linkContactToAccount({
        client,
        contactId: existingContact.Id,
        accountId,
        payload,
      });
    }

    return {
      contactId: existingContact.Id,
      accountId: existingContact.AccountId ?? accountId ?? null,
    };
  }

  const query = `
    INSERT INTO "Contacts" (
      "CompanyId",
      "AccountId",
      "FirstName",
      "LastName",
      "Email",
      "Phone",
      "Title",
      "CreatedBy",
      "IsActive",
      "IsDeleted",
      "Flag"
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, FALSE, FALSE)
    RETURNING "Id";
  `;

  const values = [
    payload.CompanyId ?? null,
    accountId ?? null,
    contact.firstName,
    contact.lastName,
    contact.email,
    contact.phone,
    contact.title,
    payload.CreatedBy ?? null,
  ];

  const { rows } = await client.query(query, values);
  return {
    contactId: rows[0]?.Id ?? null,
    accountId: accountId ?? null,
  };
};

const withAutoCreatedParties = async ({ payload, client, fallbackAccountName }) => {
  const nextPayload = { ...payload };

  if (!nextPayload.ContactId) {
    const contactMatch = await findExistingContact({
      client,
      payload: nextPayload,
      accountId: nextPayload.AccountId ?? null,
      contact: buildContactIdentity(nextPayload),
    });

    if (contactMatch?.Id) {
      nextPayload.ContactId = contactMatch.Id;
      if (!nextPayload.AccountId && contactMatch.AccountId) {
        nextPayload.AccountId = contactMatch.AccountId;
      }
    }
  }

  if (!nextPayload.AccountId) {
    nextPayload.AccountId = await insertAccount({
      client,
      payload: nextPayload,
      fallbackName: fallbackAccountName,
    });
  }

  if (!nextPayload.ContactId) {
    const linkedContact = await insertContact({
      client,
      payload: nextPayload,
      accountId: nextPayload.AccountId,
    });

    nextPayload.ContactId = linkedContact?.contactId ?? null;
    if (!nextPayload.AccountId && linkedContact?.accountId) {
      nextPayload.AccountId = linkedContact.accountId;
    }
  } else if (nextPayload.ContactId) {
    await linkContactToAccount({
      client,
      contactId: nextPayload.ContactId,
      accountId: nextPayload.AccountId,
      payload: nextPayload,
    });
  }

  return nextPayload;
};

const withLinkedContactAccount = async ({ payload, client }) => {
  const nextPayload = { ...payload };

  if (nextPayload.AccountId || (!nextPayload.Email && !nextPayload.Phone && !nextPayload.AltPhone)) {
    return nextPayload;
  }

  const contactMatch = await findExistingContact({
    client,
    payload: nextPayload,
    accountId: null,
    contact: {
      firstName: nextPayload.FirstName ?? null,
      lastName: nextPayload.LastName ?? null,
      email: nonEmpty(nextPayload.Email)?.toLowerCase() || null,
      phone: nonEmpty(nextPayload.Phone) || nonEmpty(nextPayload.AltPhone),
      normalizedPhone: normalizePhone(nextPayload.Phone) || normalizePhone(nextPayload.AltPhone),
    },
  });

  if (contactMatch?.AccountId) {
    nextPayload.AccountId = contactMatch.AccountId;
  }

  return nextPayload;
};

const ensureOpportunityForQualifiedLead = async ({ payload, existingRecord, client }) => {
  const nextPayload = {
    ...existingRecord,
    ...payload,
    CompanyId: payload.CompanyId ?? existingRecord.CompanyId ?? null,
    CreatedBy: existingRecord.CreatedBy ?? payload.CreatedBy ?? payload.UpdatedBy ?? null,
  };

  const nextStatus = String(nextPayload.Status || "").trim().toLowerCase();
  const previousStatus = String(existingRecord?.Status || "").trim().toLowerCase();

  if (nextStatus !== "qualified" || previousStatus === "qualified") {
    return payload;
  }

  const enrichedLead = await withAutoCreatedParties({
    payload: nextPayload,
    client,
    fallbackAccountName: nextPayload.AutoAccountName || nextPayload.AutoContactName || existingRecord?.Description,
  });

  const opportunityName =
    nonEmpty(nextPayload.AutoOpportunityName) ||
    nonEmpty(existingRecord?.Description) ||
    nonEmpty(nextPayload.Description) ||
    (enrichedLead.AccountId ? `Opportunity for account ${enrichedLead.AccountId}` : `Lead ${existingRecord?.Id} Opportunity`);

  const existingOpportunity = await client.query(
    `
      SELECT "Id"
      FROM "Opportunities"
      WHERE COALESCE("IsDeleted", FALSE) = FALSE
        AND "LeadId" = $1
      ORDER BY "Id" ASC
      LIMIT 1;
    `,
    [existingRecord?.Id ?? null]
  );

  if (!existingOpportunity.rows.length) {
    await client.query(
      `
        INSERT INTO "Opportunities" (
          "CompanyId",
          "LeadId",
          "AccountId",
          "ContactId",
          "OpportunityName",
          "LeadSourceId",
          "ProductCategoryId",
          "IndustryId",
          "Description",
          "Status",
          "CreatedBy",
          "AssignedTo",
          "AssignedFrom",
          "IsActive",
          "IsDeleted",
          "Flag"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Open', $10, $11, $12, TRUE, FALSE, FALSE);
      `,
      [
        enrichedLead.CompanyId ?? null,
        existingRecord?.Id ?? null,
        enrichedLead.AccountId ?? null,
        enrichedLead.ContactId ?? null,
        opportunityName,
        existingRecord?.LeadSourceId ?? null,
        existingRecord?.ProductCategoryId ?? null,
        existingRecord?.IndustryId ?? null,
        existingRecord?.Description ?? nextPayload.Description ?? null,
        nextPayload.UpdatedBy ?? nextPayload.CreatedBy ?? existingRecord?.CreatedBy ?? null,
        nextPayload.AssignedTo ?? existingRecord?.AssignedTo ?? null,
        nextPayload.AssignedFrom ?? existingRecord?.AssignedFrom ?? null,
      ]
    );
  } else {
    const oppId = existingOpportunity.rows[0].Id;
    await client.query(
      `
        UPDATE "Opportunities"
        SET "AccountId" = COALESCE($2, "AccountId"),
            "ContactId" = COALESCE($3, "ContactId"),
            "AssignedTo" = COALESCE($4, "AssignedTo"),
            "AssignedFrom" = COALESCE($5, "AssignedFrom"),
            "UpdatedBy" = COALESCE($6, "UpdatedBy"),
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [
        oppId,
        enrichedLead.AccountId ?? null,
        enrichedLead.ContactId ?? null,
        nextPayload.AssignedTo ?? existingRecord?.AssignedTo ?? null,
        nextPayload.AssignedFrom ?? existingRecord?.AssignedFrom ?? null,
        nextPayload.UpdatedBy ?? existingRecord?.CreatedBy ?? null,
      ]
    );
  }

  return {
    ...payload,
    AccountId: enrichedLead.AccountId ?? payload.AccountId ?? existingRecord?.AccountId ?? null,
    ContactId: enrichedLead.ContactId ?? payload.ContactId ?? existingRecord?.ContactId ?? null,
    ConvertedAt: payload.ConvertedAt ?? new Date().toISOString(),
  };
};

const applyOpportunityCloseLifecycle = async ({ payload, existingRecord }) => {
  const nextStatus = String(payload.Status || existingRecord?.Status || "").trim().toLowerCase();
  if (!nextStatus) {
    return payload;
  }

  if (nextStatus === "won") {
    return {
      ...payload,
      WonAt: payload.WonAt ?? existingRecord?.WonAt ?? new Date().toISOString(),
      LostAt: null,
    };
  }

  if (nextStatus === "lost") {
    return {
      ...payload,
      LostAt: payload.LostAt ?? existingRecord?.LostAt ?? new Date().toISOString(),
      WonAt: null,
    };
  }

  if (nextStatus === "open") {
    return {
      ...payload,
      WonAt: null,
      LostAt: null,
    };
  }

  return payload;
};

const syncLeadConnectedRecords = async ({ client, leadRecord, previousLead = null, opportunityId = null }) => {
  if (!leadRecord?.Id) {
    return;
  }

  const leadId = leadRecord.Id;
  const accountChanged = previousLead && previousLead.AccountId !== leadRecord.AccountId;
  const contactChanged = previousLead && previousLead.ContactId !== leadRecord.ContactId;
  const assigneeChanged = previousLead && previousLead.AssignedTo !== leadRecord.AssignedTo;
  const updatedBy = leadRecord.UpdatedBy ?? leadRecord.CreatedBy ?? null;

  if (accountChanged || contactChanged || assigneeChanged) {
    await client.query(
      `
        UPDATE "Opportunities"
        SET "AccountId" = CASE WHEN $2::boolean THEN $3 ELSE "AccountId" END,
            "ContactId" = CASE WHEN $4::boolean THEN $5 ELSE "ContactId" END,
            "AssignedTo" = CASE WHEN $6::boolean THEN $7 ELSE "AssignedTo" END,
            "AssignedFrom" = CASE WHEN $6::boolean THEN COALESCE($8, "AssignedFrom") ELSE "AssignedFrom" END,
            "LeadSourceId" = COALESCE($9, "LeadSourceId"),
            "ProductCategoryId" = COALESCE($10, "ProductCategoryId"),
            "IndustryId" = COALESCE($11, "IndustryId"),
            "UpdatedBy" = COALESCE($12, "UpdatedBy"),
            "UpdatedAt" = NOW()
        WHERE "LeadId" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [
        leadId,
        Boolean(accountChanged),
        leadRecord.AccountId ?? null,
        Boolean(contactChanged),
        leadRecord.ContactId ?? null,
        Boolean(assigneeChanged),
        leadRecord.AssignedTo ?? null,
        leadRecord.AssignedFrom ?? previousLead?.AssignedTo ?? null,
        leadRecord.LeadSourceId ?? null,
        leadRecord.ProductCategoryId ?? null,
        leadRecord.IndustryId ?? null,
        updatedBy,
      ]
    );
  }

  const oppResult = opportunityId
    ? { rows: [{ Id: opportunityId }] }
    : await client.query(
        `
          SELECT "Id"
          FROM "Opportunities"
          WHERE "LeadId" = $1
            AND COALESCE("IsDeleted", FALSE) = FALSE
          ORDER BY "Id" ASC
          LIMIT 1;
        `,
        [leadId]
      );
  const linkedOpportunityId = oppResult.rows[0]?.Id ?? null;

  for (const table of ["Activities", "Cases"]) {
    await client.query(
      `
        UPDATE "${table}"
        SET "AccountId" = COALESCE($2, "AccountId"),
            "ContactId" = COALESCE($3, "ContactId"),
            "OpportunityId" = COALESCE($4, "OpportunityId"),
            "AssignedTo" = CASE
              WHEN $5::boolean AND ("AssignedTo" IS NULL OR "AssignedTo" = $6) THEN COALESCE($7, "AssignedTo")
              ELSE "AssignedTo"
            END,
            "UpdatedBy" = COALESCE($8, "UpdatedBy"),
            "UpdatedAt" = NOW()
        WHERE "LeadId" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [
        leadId,
        leadRecord.AccountId ?? null,
        leadRecord.ContactId ?? null,
        linkedOpportunityId,
        Boolean(assigneeChanged),
        previousLead?.AssignedTo ?? null,
        leadRecord.AssignedTo ?? null,
        updatedBy,
      ]
    );
  }

  await client.query(
    `
      UPDATE "Presales"
      SET "OpportunityId" = COALESCE($2, "OpportunityId"),
          "AssignedTo" = CASE
            WHEN $3::boolean AND ("AssignedTo" IS NULL OR "AssignedTo" = $4) THEN COALESCE($5, "AssignedTo")
            ELSE "AssignedTo"
          END,
          "UpdatedBy" = COALESCE($6, "UpdatedBy"),
          "UpdatedAt" = NOW()
      WHERE "LeadId" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE;
    `,
    [
      leadId,
      linkedOpportunityId,
      Boolean(assigneeChanged),
      previousLead?.AssignedTo ?? null,
      leadRecord.AssignedTo ?? null,
      updatedBy,
    ]
  );
};

const syncContactConnectedRecords = async ({ client, contactRecord, previousContact = null }) => {
  if (!contactRecord?.Id) {
    return;
  }

  const prevAccountId = previousContact?.AccountId ?? null;
  const nextAccountId = contactRecord.AccountId ?? null;
  if (prevAccountId === nextAccountId || nextAccountId == null) {
    return;
  }

  const updatedBy = contactRecord.UpdatedBy ?? contactRecord.CreatedBy ?? null;
  for (const table of ["Leads", "Opportunities", "Activities", "Cases", "Quotes", "Retentions"]) {
    await client.query(
      `
        UPDATE "${table}"
        SET "AccountId" = $2,
            "UpdatedBy" = COALESCE($4, "UpdatedBy"),
            "UpdatedAt" = NOW()
        WHERE "ContactId" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
          AND ("AccountId" IS NULL OR "AccountId" = $3);
      `,
      [contactRecord.Id, nextAccountId, prevAccountId, updatedBy]
    );
  }
};

const syncOpportunityConnectedRecords = async ({ client, opportunityRecord, previousOpportunity = null }) => {
  if (!opportunityRecord?.Id) {
    return;
  }

  const oppId = opportunityRecord.Id;
  const accountChanged = previousOpportunity && previousOpportunity.AccountId !== opportunityRecord.AccountId;
  const contactChanged = previousOpportunity && previousOpportunity.ContactId !== opportunityRecord.ContactId;
  const updatedBy = opportunityRecord.UpdatedBy ?? opportunityRecord.CreatedBy ?? null;

  if (accountChanged || contactChanged) {
    for (const table of ["Quotes", "Activities", "Cases", "Retentions"]) {
      await client.query(
        `
          UPDATE "${table}"
          SET "AccountId" = CASE
                WHEN $2::boolean AND ("AccountId" IS NULL OR "AccountId" = $3) THEN $4
                ELSE "AccountId"
              END,
              "ContactId" = CASE
                WHEN $5::boolean AND ("ContactId" IS NULL OR "ContactId" = $6) THEN $7
                ELSE "ContactId"
              END,
              "UpdatedBy" = COALESCE($8, "UpdatedBy"),
              "UpdatedAt" = NOW()
          WHERE "OpportunityId" = $1
            AND COALESCE("IsDeleted", FALSE) = FALSE;
        `,
        [
          oppId,
          Boolean(accountChanged),
          previousOpportunity?.AccountId ?? null,
          opportunityRecord.AccountId ?? null,
          Boolean(contactChanged),
          previousOpportunity?.ContactId ?? null,
          opportunityRecord.ContactId ?? null,
          updatedBy,
        ]
      );
    }

    if (accountChanged) {
      await client.query(
        `
          UPDATE "Invoices"
          SET "AccountId" = $2,
              "UpdatedBy" = COALESCE($4, "UpdatedBy"),
              "UpdatedAt" = NOW()
          WHERE "OpportunityId" = $1
            AND COALESCE("IsDeleted", FALSE) = FALSE
            AND ("AccountId" IS NULL OR "AccountId" = $3);
        `,
        [oppId, opportunityRecord.AccountId ?? null, previousOpportunity?.AccountId ?? null, updatedBy]
      );
    }
  }

  if (opportunityRecord.LeadId && (opportunityRecord.AccountId || opportunityRecord.ContactId)) {
    await client.query(
      `
        UPDATE "Leads"
        SET "AccountId" = COALESCE("AccountId", $2),
            "ContactId" = COALESCE("ContactId", $3),
            "UpdatedBy" = COALESCE($4, "UpdatedBy"),
            "UpdatedAt" = NOW()
        WHERE "Id" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE;
      `,
      [
        opportunityRecord.LeadId,
        opportunityRecord.AccountId ?? null,
        opportunityRecord.ContactId ?? null,
        updatedBy,
      ]
    );
  }
};

const syncQuoteConnectedInvoices = async ({ client, quoteRecord, previousQuote = null }) => {
  if (!quoteRecord?.Id) {
    return;
  }

  const changed =
    !previousQuote ||
    previousQuote.AccountId !== quoteRecord.AccountId ||
    previousQuote.OpportunityId !== quoteRecord.OpportunityId ||
    Number(previousQuote.Subtotal || 0) !== Number(quoteRecord.Subtotal || 0) ||
    Number(previousQuote.TaxAmount || 0) !== Number(quoteRecord.TaxAmount || 0) ||
    Number(previousQuote.TotalAmount || 0) !== Number(quoteRecord.TotalAmount || 0);

  if (!changed) {
    return;
  }

  await client.query(
    `
      UPDATE "Invoices"
      SET "AccountId" = COALESCE($2, "AccountId"),
          "OpportunityId" = COALESCE($3, "OpportunityId"),
          "Subtotal" = CASE WHEN "PaymentStatus" = 'Pending' THEN COALESCE($4, "Subtotal") ELSE "Subtotal" END,
          "TaxAmount" = CASE WHEN "PaymentStatus" = 'Pending' THEN COALESCE($5, "TaxAmount") ELSE "TaxAmount" END,
          "TotalAmount" = CASE WHEN "PaymentStatus" = 'Pending' THEN COALESCE($6, "TotalAmount") ELSE "TotalAmount" END,
          "UpdatedBy" = COALESCE($7, "UpdatedBy"),
          "UpdatedAt" = NOW()
      WHERE "QuoteId" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE;
    `,
    [
      quoteRecord.Id,
      quoteRecord.AccountId ?? null,
      quoteRecord.OpportunityId ?? null,
      quoteRecord.Subtotal ?? null,
      quoteRecord.TaxAmount ?? null,
      quoteRecord.TotalAmount ?? null,
      quoteRecord.UpdatedBy ?? quoteRecord.CreatedBy ?? null,
    ]
  );
};

const syncInvoicePaymentStatus = async ({ client, invoiceId, updatedBy = null }) => {
  if (!invoiceId) {
    return null;
  }

  const invoiceResult = await client.query(
    `
      SELECT "Id", "TotalAmount"
      FROM "Invoices"
      WHERE "Id" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE
      LIMIT 1;
    `,
    [invoiceId]
  );

  const invoice = invoiceResult.rows[0];
  if (!invoice) {
    return null;
  }

  const paymentSumResult = await client.query(
    `
      SELECT COALESCE(SUM("Amount"), 0) AS "TotalPaid"
      FROM "Payments"
      WHERE "InvoiceId" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE
        AND LOWER(COALESCE("Status", '')) IN ('received', 'completed', 'paid');
    `,
    [invoiceId]
  );

  const totalPaid = Number(paymentSumResult.rows[0]?.TotalPaid || 0);
  const totalAmount = Number(invoice.TotalAmount || 0);

  let nextStatus = "Pending";
  if (totalPaid > 0 && totalPaid >= totalAmount && totalAmount > 0) {
    nextStatus = "Paid";
  } else if (totalPaid > 0) {
    nextStatus = "Partial";
  }

  await client.query(
    `
      UPDATE "Invoices"
      SET "PaymentStatus" = $2,
          "UpdatedBy" = COALESCE($3, "UpdatedBy"),
          "UpdatedAt" = NOW()
      WHERE "Id" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE;
    `,
    [invoiceId, nextStatus, updatedBy]
  );

  return nextStatus;
};

const generateEntityCode = async ({ client, tableName, columnName, prefix, companyId = null }) => {
  const now = new Date();
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const likePattern = `${prefix}-${yearMonth}-%`;

  const values = [likePattern];
  const companyClause =
    companyId != null ? `AND "CompanyId" = $${values.push(companyId)}` : "";

  const existing = await client.query(
    `
      SELECT "${columnName}" AS "Code"
      FROM "${tableName}"
      WHERE "${columnName}" LIKE $1
        ${companyClause}
      ORDER BY "${columnName}" DESC
      LIMIT 1;
    `,
    values
  );

  let nextSeq = 1;
  const lastCode = existing.rows[0]?.Code || "";
  if (lastCode) {
    const parts = String(lastCode).split("-");
    const lastNum = Number.parseInt(parts[parts.length - 1], 10);
    if (Number.isFinite(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }

  return `${prefix}-${yearMonth}-${String(nextSeq).padStart(5, "0")}`;
};

const fetchSourceContext = async ({ client, sourceType, sourceId, companyId = null }) => {
  const normalizedType = String(sourceType || "").trim().toLowerCase();
  const numericId = Number(sourceId);
  if (!numericId || !["lead", "opportunity", "case"].includes(normalizedType)) {
    return null;
  }

  const companyFilter = (alias) =>
    companyId != null ? `AND ${alias}."CompanyId" = $2` : "";
  const queryParams = companyId != null ? [numericId, companyId] : [numericId];

  if (normalizedType === "lead") {
    const { rows } = await client.query(
      `
        SELECT
          l.*,
          a."Name" AS "AccountName",
          a."AccountType" AS "AccountType",
          a."Website" AS "AccountWebsite",
          a."Email" AS "AccountEmail",
          a."Phone" AS "AccountPhone",
          a."BillingAddress" AS "AccountBillingAddress",
          a."ShippingAddress" AS "AccountShippingAddress",
          a."IndustryId" AS "AccountIndustryId",
          ind_a."Name" AS "AccountIndustryName",
          ind_l."Name" AS "LeadIndustryName",
          ls."Name" AS "LeadSourceName",
          co."FirstName" AS "ContactFirstName",
          co."LastName" AS "ContactLastName",
          co."Email" AS "ContactEmail",
          co."Phone" AS "ContactPhone",
          co."Title" AS "ContactTitle",
          u."Name" AS "AssignedToName",
          opp."Id" AS "ConvertedOpportunityId",
          opp."OpportunityNumber" AS "ConvertedOpportunityNumber",
          opp."OpportunityName" AS "ConvertedOpportunityName"
        FROM "Leads" l
        LEFT JOIN "Accounts" a ON a."Id" = l."AccountId"
        LEFT JOIN "Industries" ind_a ON ind_a."Id" = a."IndustryId"
        LEFT JOIN "Industries" ind_l ON ind_l."Id" = l."IndustryId"
        LEFT JOIN "LeadSources" ls ON ls."Id" = l."LeadSourceId"
        LEFT JOIN "Contacts" co ON co."Id" = l."ContactId"
        LEFT JOIN "Users" u ON u."UserId" = l."AssignedTo"
        LEFT JOIN "Opportunities" opp ON opp."LeadId" = l."Id" AND COALESCE(opp."IsDeleted", FALSE) = FALSE
        WHERE l."Id" = $1
          AND COALESCE(l."IsDeleted", FALSE) = FALSE
          ${companyFilter("l")}
        ORDER BY opp."Id" ASC
        LIMIT 1;
      `,
      queryParams
    );

    const row = rows[0];
    if (!row) return null;

    const existingPresales = await client.query(
      `
        SELECT "Id", "PresaleNumber", "Status", "RequirementTitle"
        FROM "Presales"
        WHERE "LeadId" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        ORDER BY "Id" DESC;
      `,
      [row.Id]
    );

    const contactName =
      [row.ContactFirstName || row.ProspectContactFirstName, row.ContactLastName || row.ProspectContactLastName]
        .filter(Boolean)
        .join(" ")
        .trim() || null;

    const accountName = row.AccountName || row.ProspectAccountName || null;
    const email = row.ContactEmail || row.ProspectContactEmail || row.AccountEmail || null;
    const phone = row.ContactPhone || row.ProspectContactPhone || row.AccountPhone || null;

    return {
      sourceType: "Lead",
      sourceId: row.Id,
      source: row,
      existingPresales: existingPresales.rows,
      autoFill: {
        SourceType: "Lead",
        LeadId: row.Id,
        OpportunityId: row.ConvertedOpportunityId ?? null,
        CaseId: null,
        SourceReferenceNumber: row.LeadNumber || `LD-${row.Id}`,
        AccountId: row.AccountId ?? null,
        ContactId: row.ContactId ?? null,
        IndustryId: row.IndustryId ?? row.AccountIndustryId ?? null,
        ClientName: accountName || contactName || `Lead #${row.Id}`,
        RelatedTo: row.LeadName || row.Description || `Lead #${row.Id}`,
        RequirementTitle: row.LeadName || row.Description || `Requirement for ${accountName || contactName || `Lead #${row.Id}`}`,
        CustomerEmail: email,
        CustomerPhone: phone,
        BillingAddress: row.AccountBillingAddress || row.BillingAddress || null,
        ShippingAddress: row.AccountShippingAddress || null,
        EstimatedRevenue: row.ExpectedValue ?? null,
        Description: row.Description || null,
        AssignedTo: row.AssignedTo ?? null,
        AssignedFrom: row.AssignedFrom ?? null,
        OwnerId: row.AssignedTo ?? row.CreatedBy ?? null,
        meta: {
          leadNumber: row.LeadNumber || `LD-${row.Id}`,
          leadName: row.LeadName || contactName || accountName || `Lead #${row.Id}`,
          companyName: accountName,
          email,
          phone,
          industry: row.LeadIndustryName || row.AccountIndustryName || null,
          address: row.AccountBillingAddress || row.BillingAddress || null,
          leadSource: row.LeadSourceName || null,
          assignedEmployee: row.AssignedToName || null,
          contactName,
          designation: row.ContactTitle || row.ProspectContactTitle || null,
          website: row.AccountWebsite || row.ProspectAccountWebsite || null,
          accountType: row.AccountType || null,
          convertedOpportunityId: row.ConvertedOpportunityId || null,
        },
      },
    };
  }

  if (normalizedType === "opportunity") {
    const { rows } = await client.query(
      `
        SELECT
          o.*,
          a."Name" AS "AccountName",
          a."AccountType" AS "AccountType",
          a."Website" AS "AccountWebsite",
          a."Email" AS "AccountEmail",
          a."Phone" AS "AccountPhone",
          a."BillingAddress" AS "AccountBillingAddress",
          a."ShippingAddress" AS "AccountShippingAddress",
          a."IndustryId" AS "AccountIndustryId",
          ind_o."Name" AS "OpportunityIndustryName",
          ind_a."Name" AS "AccountIndustryName",
          s."Name" AS "SalesStageName",
          ls."Name" AS "LeadSourceName",
          co."FirstName" AS "ContactFirstName",
          co."LastName" AS "ContactLastName",
          co."Email" AS "ContactEmail",
          co."Phone" AS "ContactPhone",
          co."Title" AS "ContactTitle",
          u."Name" AS "AssignedToName"
        FROM "Opportunities" o
        LEFT JOIN "Accounts" a ON a."Id" = o."AccountId"
        LEFT JOIN "Industries" ind_o ON ind_o."Id" = o."IndustryId"
        LEFT JOIN "Industries" ind_a ON ind_a."Id" = a."IndustryId"
        LEFT JOIN "SalesStages" s ON s."Id" = o."SalesStageId"
        LEFT JOIN "LeadSources" ls ON ls."Id" = o."LeadSourceId"
        LEFT JOIN "Contacts" co ON co."Id" = o."ContactId"
        LEFT JOIN "Users" u ON u."UserId" = o."AssignedTo"
        WHERE o."Id" = $1
          AND COALESCE(o."IsDeleted", FALSE) = FALSE
          ${companyFilter("o")}
        LIMIT 1;
      `,
      queryParams
    );

    const row = rows[0];
    if (!row) return null;

    const existingPresales = await client.query(
      `
        SELECT "Id", "PresaleNumber", "Status", "RequirementTitle"
        FROM "Presales"
        WHERE "OpportunityId" = $1
          AND COALESCE("IsDeleted", FALSE) = FALSE
        ORDER BY "Id" DESC;
      `,
      [row.Id]
    );

    const contactName =
      [row.ContactFirstName, row.ContactLastName].filter(Boolean).join(" ").trim() || null;
    const email = row.ContactEmail || row.AccountEmail || null;
    const phone = row.ContactPhone || row.AccountPhone || null;

    return {
      sourceType: "Opportunity",
      sourceId: row.Id,
      source: row,
      existingPresales: existingPresales.rows,
      autoFill: {
        SourceType: "Opportunity",
        LeadId: row.LeadId ?? null,
        OpportunityId: row.Id,
        CaseId: null,
        SourceReferenceNumber: row.OpportunityNumber || `OPP-${row.Id}`,
        AccountId: row.AccountId ?? null,
        ContactId: row.ContactId ?? null,
        IndustryId: row.IndustryId ?? row.AccountIndustryId ?? null,
        ClientName: row.AccountName || contactName || row.OpportunityName || `Opportunity #${row.Id}`,
        RelatedTo: row.OpportunityName || `Opportunity #${row.Id}`,
        RequirementTitle: row.OpportunityName || `Requirement for ${row.AccountName || `Opportunity #${row.Id}`}`,
        CustomerEmail: email,
        CustomerPhone: phone,
        BillingAddress: row.AccountBillingAddress || null,
        ShippingAddress: row.AccountShippingAddress || null,
        EstimatedRevenue: row.BudgetAmount ?? null,
        Description: row.Description || row.DetailedSummary || null,
        AssignedTo: row.AssignedTo ?? null,
        AssignedFrom: row.AssignedFrom ?? null,
        OwnerId: row.AssignedTo ?? row.CreatedBy ?? null,
        meta: {
          opportunityNumber: row.OpportunityNumber || `OPP-${row.Id}`,
          opportunityName: row.OpportunityName,
          accountName: row.AccountName,
          accountType: row.AccountType,
          website: row.AccountWebsite,
          contactName,
          designation: row.ContactTitle,
          email,
          phone,
          industry: row.OpportunityIndustryName || row.AccountIndustryName || null,
          expectedRevenue: row.BudgetAmount,
          salesStage: row.SalesStageName,
          probability: row.Probability,
          estCloseDate: row.EstCloseDate,
          assignedSalesperson: row.AssignedToName,
          billingAddress: row.AccountBillingAddress,
          shippingAddress: row.AccountShippingAddress,
        },
      },
    };
  }

  // Case (optional)
  const { rows } = await client.query(
    `
      SELECT
        cs.*,
        a."Name" AS "AccountName",
        a."AccountType" AS "AccountType",
        a."Website" AS "AccountWebsite",
        a."Email" AS "AccountEmail",
        a."Phone" AS "AccountPhone",
        a."BillingAddress" AS "AccountBillingAddress",
        a."ShippingAddress" AS "AccountShippingAddress",
        a."IndustryId" AS "AccountIndustryId",
        ind_a."Name" AS "AccountIndustryName",
        co."FirstName" AS "ContactFirstName",
        co."LastName" AS "ContactLastName",
        co."Email" AS "ContactEmail",
        co."Phone" AS "ContactPhone",
        co."Title" AS "ContactTitle",
        opp."OpportunityName" AS "OpportunityName",
        u."Name" AS "AssignedToName"
      FROM "Cases" cs
      LEFT JOIN "Accounts" a ON a."Id" = cs."AccountId"
      LEFT JOIN "Industries" ind_a ON ind_a."Id" = a."IndustryId"
      LEFT JOIN "Contacts" co ON co."Id" = cs."ContactId"
      LEFT JOIN "Opportunities" opp ON opp."Id" = cs."OpportunityId"
      LEFT JOIN "Users" u ON u."UserId" = cs."AssignedTo"
      WHERE cs."Id" = $1
        AND COALESCE(cs."IsDeleted", FALSE) = FALSE
        ${companyFilter("cs")}
      LIMIT 1;
    `,
    queryParams
  );

  const row = rows[0];
  if (!row) return null;

  const existingPresales = await client.query(
    `
      SELECT "Id", "PresaleNumber", "Status", "RequirementTitle"
      FROM "Presales"
      WHERE "CaseId" = $1
        AND COALESCE("IsDeleted", FALSE) = FALSE
      ORDER BY "Id" DESC;
    `,
    [row.Id]
  );

  const contactName =
    [row.ContactFirstName, row.ContactLastName].filter(Boolean).join(" ").trim() || null;
  const email = row.ContactEmail || row.AccountEmail || null;
  const phone = row.ContactPhone || row.AccountPhone || null;

  return {
    sourceType: "Case",
    sourceId: row.Id,
    source: row,
    existingPresales: existingPresales.rows,
    autoFill: {
      SourceType: "Case",
      LeadId: row.LeadId ?? null,
      OpportunityId: row.OpportunityId ?? null,
      CaseId: row.Id,
      SourceReferenceNumber: row.CaseNumber || `CS-${row.Id}`,
      AccountId: row.AccountId ?? null,
      ContactId: row.ContactId ?? null,
      IndustryId: row.AccountIndustryId ?? null,
      ClientName: row.AccountName || contactName || row.Subject || `Case #${row.Id}`,
      RelatedTo: row.Subject || `Case #${row.Id}`,
      RequirementTitle: row.Subject || `Case Requirement #${row.Id}`,
      CustomerEmail: email,
      CustomerPhone: phone,
      BillingAddress: row.AccountBillingAddress || null,
      ShippingAddress: row.AccountShippingAddress || null,
      Description: row.Description || null,
      Priority: row.Priority || "Medium",
      AssignedTo: row.AssignedTo ?? null,
      AssignedFrom: row.AssignedFrom ?? null,
      OwnerId: row.AssignedTo ?? row.CreatedBy ?? null,
      meta: {
        caseNumber: row.CaseNumber || `CS-${row.Id}`,
        subject: row.Subject,
        description: row.Description,
        priority: row.Priority,
        status: row.Status,
        accountName: row.AccountName,
        contactName,
        email,
        phone,
        industry: row.AccountIndustryName || null,
      },
    },
  };
};

const enrichPresalePayload = async ({ client, payload, existingRecord = null }) => {
  const nextPayload = { ...payload };

  if (!existingRecord && !nonEmpty(nextPayload.PresaleNumber)) {
    nextPayload.PresaleNumber = await generateEntityCode({
      client,
      tableName: "Presales",
      columnName: "PresaleNumber",
      prefix: "PS",
      companyId: nextPayload.CompanyId ?? null,
    });
  }

  let sourceType = nonEmpty(nextPayload.SourceType || existingRecord?.SourceType);
  let sourceId = null;
  if (sourceType) {
    const lower = sourceType.toLowerCase();
    if (lower === "lead") sourceId = nextPayload.LeadId ?? existingRecord?.LeadId;
    else if (lower === "opportunity") sourceId = nextPayload.OpportunityId ?? existingRecord?.OpportunityId;
    else if (lower === "case") sourceId = nextPayload.CaseId ?? existingRecord?.CaseId;
  } else if (nextPayload.OpportunityId) {
    sourceType = "Opportunity";
    sourceId = nextPayload.OpportunityId;
  } else if (nextPayload.LeadId) {
    sourceType = "Lead";
    sourceId = nextPayload.LeadId;
  } else if (nextPayload.CaseId) {
    sourceType = "Case";
    sourceId = nextPayload.CaseId;
  }

  if (sourceType && sourceId) {
    const context = await fetchSourceContext({
      client,
      sourceType,
      sourceId,
      companyId: nextPayload.CompanyId ?? existingRecord?.CompanyId ?? null,
    });

    if (context?.autoFill) {
      const auto = context.autoFill;
      const fillKeys = [
        "SourceType",
        "LeadId",
        "OpportunityId",
        "CaseId",
        "SourceReferenceNumber",
        "AccountId",
        "ContactId",
        "IndustryId",
        "ClientName",
        "RelatedTo",
        "RequirementTitle",
        "CustomerEmail",
        "CustomerPhone",
        "BillingAddress",
        "ShippingAddress",
        "EstimatedRevenue",
        "Description",
        "AssignedTo",
        "AssignedFrom",
        "OwnerId",
      ];
      fillKeys.forEach((key) => {
        if ((nextPayload[key] === undefined || nextPayload[key] === null || nextPayload[key] === "") && auto[key] != null) {
          nextPayload[key] = auto[key];
        }
      });
      if (!existingRecord && !nextPayload.ConversionDate) {
        nextPayload.ConversionDate = new Date().toISOString();
      }
    }
  }

  if (!nonEmpty(nextPayload.Status) && !existingRecord) {
    nextPayload.Status = "Pending";
  }

  return nextPayload;
};

module.exports = {
  ensureOpportunityForQualifiedLead,
  applyOpportunityCloseLifecycle,
  withAutoCreatedParties,
  withLinkedContactAccount,
  syncLeadConnectedRecords,
  syncContactConnectedRecords,
  syncOpportunityConnectedRecords,
  syncQuoteConnectedInvoices,
  syncInvoicePaymentStatus,
  generateEntityCode,
  fetchSourceContext,
  enrichPresalePayload,
};
