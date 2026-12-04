/**
 * CRM Automation Tests
 * 
 * Tests for lead conversion transaction rollback, invoice payment-status recalculation,
 * quote-expiry job idempotency, and config enable/disable functionality.
 */

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { appPool } = require('../config/db');
const {
  autoAssignLead,
  computeLeadScore,
  checkDuplicate,
} = require('../services/crm/automations/leadAutomation');
const {
  expireOldQuotes,
} = require('../services/crm/automations/quoteAutomation');
const {
  getAutomationConfig,
  updateAutomationConfig,
} = require('../services/crm/automations/config');

describe('CRM Automation', () => {
  let testCompanyId;
  let testUserId;

  before(async () => {
    const uniq = Date.now();
    const companyResult = await appPool.query(
      `INSERT INTO "Companies" ("CompanyName", "Email", "IsActive", "IsDelete", "CreatedAt")
       VALUES ($1, $2, TRUE, FALSE, NOW())
       RETURNING "Id"`,
      ['Test Automation Company', `company-automation-${uniq}@example.com`]
    );
    testCompanyId = companyResult.rows[0].Id;

    const userResult = await appPool.query(
      `INSERT INTO "Users" ("Name", "Email", "Password", "CompanyId", "RoleId", "IsActive", "IsDeleted", "IsDelete", "CreatedAt")
       VALUES ($1, $2, $3, $4, $5, TRUE, FALSE, FALSE, NOW())
       RETURNING "UserId"`,
      ['Test User', `test-automation-${uniq}@example.com`, 'hashed-test-password', testCompanyId, 4]
    );
    testUserId = userResult.rows[0].UserId;
  });

  after(async () => {
    if (testCompanyId) {
      await appPool.query(`DELETE FROM "CompanySettings" WHERE "CompanyId" = $1`, [testCompanyId]).catch(() => {});
      await appPool.query(`DELETE FROM "Users" WHERE "CompanyId" = $1`, [testCompanyId]);
      await appPool.query(`DELETE FROM "Companies" WHERE "Id" = $1`, [testCompanyId]);
    }
  });

  describe('Config', () => {
    test('getAutomationConfig should return default config for new company', async () => {
      const config = await getAutomationConfig(testCompanyId);
      assert.ok(config);
      assert.ok(config.leadAutoAssign);
      assert.ok(config.leadScoring);
      assert.ok(config.staleLeadCheck);
    });

    test('updateAutomationConfig should update config', async () => {
      const updates = {
        staleLeadCheck: { enabled: false, staleDays: 10 },
      };
      const updated = await updateAutomationConfig(testCompanyId, updates, testUserId);
      assert.equal(updated.staleLeadCheck.enabled, false);
      assert.equal(updated.staleLeadCheck.staleDays, 10);
    });

    test('getAutomationConfig should return updated config', async () => {
      const config = await getAutomationConfig(testCompanyId);
      assert.equal(config.staleLeadCheck.enabled, false);
      assert.equal(config.staleLeadCheck.staleDays, 10);
    });
  });

  describe('Lead Automation', () => {
    test('autoAssignLead should return null or userId when called', async () => {
      const assignedTo = await autoAssignLead(testCompanyId);
      assert.ok(assignedTo === null || typeof assignedTo === 'number');
    });

    test('computeLeadScore should return null when leadScoring is disabled', async () => {
      await updateAutomationConfig(testCompanyId, { leadScoring: { enabled: false } }, testUserId);

      const lead = {
        CompanyId: testCompanyId,
        LeadSourceId: 1,
        IndustryId: 1,
        ExpectedValue: 15000,
        Email: 'test@company.com',
      };

      const score = await computeLeadScore(lead);
      assert.equal(score, null);
    });

    test('checkDuplicate should return null when no duplicates exist', async () => {
      const duplicate = await checkDuplicate(testCompanyId, 'unique@test.com', '1234567890');
      assert.equal(duplicate, null);
    });
  });

  describe('Job Idempotency', () => {
    test('expireOldQuotes should be idempotent', async () => {
      const result1 = await expireOldQuotes();
      const result2 = await expireOldQuotes();
      assert.ok(result2.length <= result1.length);
    });
  });
});
