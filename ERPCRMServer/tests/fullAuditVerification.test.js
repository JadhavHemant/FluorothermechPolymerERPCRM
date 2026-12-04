/**
 * Full-Stack ERP/CRM Audit Verification Suite
 *
 * Tests against the live Express server (http://localhost:5351) and PostgreSQL DB:
 * 1. Authentication (login, token refresh, logout, 401 enforcement)
 * 2. RBAC & Permissions (SuperAdmin, Admin, Manager, Employee, Customer)
 * 3. Fixed Backend SQL Queries & Route Ordering (Dashboard, Audit, Valuation, Reorder, Transfers, Adjustments, GRN, Batches, Serials, ERP sub-modules, Reports, Export/Templates, CRM Assignments)
 * 4. End-to-End CRUD + Pre-Sales Source Conversion + DB Persistence + Validation
 */

require('dotenv').config();
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { appPool } = require('../config/db');

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5351';
const TEST_PASS = 'AuditTest@2026!';

async function apiReq(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json, headers: res.headers };
}

describe('Full-Stack ERP/CRM Audit Verification', () => {
  const uniq = Date.now();
  let companyId = null;
  const users = {};
  const tokens = {};
  const refreshTokens = {};
  const createdIds = {
    accounts: [],
    contacts: [],
    leads: [],
    opportunities: [],
    presales: [],
    cases: [],
    quotes: [],
    categories: [],
    units: [],
    brands: [],
    products: [],
    warehouses: [],
    suppliers: [],
    customers: [],
    departments: [],
    designations: [],
    employees: [],
    boms: [],
    productionOrders: [],
    purchaseRequisitions: [],
    purchaseReturns: [],
    salesQuotations: [],
    salesOrders: [],
    deliveryChallans: [],
    salesReturns: [],
    stockAdjustments: [],
    batches: [],
    serialNumbers: [],
    reorderLevels: [],
    documents: [],
    roles: [],
  };

  before(async () => {
    // 1. Ensure company
    const compRes = await appPool.query(
      `INSERT INTO "Companies" ("CompanyName", "Email", "IsActive", "Flag", "IsDelete")
       VALUES ($1, $2, TRUE, TRUE, FALSE) RETURNING "Id"`,
      [`Audit Verification Co ${uniq}`, `audit-co-${uniq}@example.com`]
    );
    companyId = compRes.rows[0].Id;

    // 2. Ensure core & customer roles exist and map IDs cleanly
    const roleMapRes = await appPool.query(`SELECT "Id", LOWER("RoleName") AS "Name" FROM "Roles"`);
    const roleByName = {};
    roleMapRes.rows.forEach((r) => { roleByName[r.Name] = r.Id; });

    let customerRoleId = roleByName.customer;
    if (!customerRoleId) {
      const custRoleRes = await appPool.query(
        `INSERT INTO "Roles" ("RoleName", "IsActive", "Permissions") VALUES ($1, TRUE, '{}'::jsonb) RETURNING "Id"`,
        [`Customer`]
      );
      customerRoleId = custRoleRes.rows[0].Id;
      createdIds.roles.push(customerRoleId);
    }

    const passwordHash = await bcrypt.hash(TEST_PASS, 10);
    const specs = [
      ['superadmin', roleByName.superadmin || roleByName['super admin'] || 1],
      ['admin', roleByName.admin || 2],
      ['manager', roleByName.manager || 3],
      ['employee', roleByName.employee || roleByName['team lead'] || 4],
      ['customer', customerRoleId],
    ];

    for (const [key, roleId] of specs) {
      const email = `audit.${key}.${uniq}@example.com`;
      const uRes = await appPool.query(
        `INSERT INTO "Users" ("Name", "Email", "Password", "RoleId", "CompanyId", "IsActive", "IsDeleted", "IsDelete", "EmailVerified", "Status")
         VALUES ($1, $2, $3, $4, $5, TRUE, FALSE, FALSE, TRUE, 'active')
         RETURNING "UserId", "Email", "RoleId"`,
        [`Audit ${key}`, email, passwordHash, roleId, key === 'superadmin' ? null : companyId]
      );
      users[key] = uRes.rows[0];

      const loginRes = await apiReq('/api/users/login', {
        method: 'POST',
        body: { Email: email, Password: TEST_PASS },
      });
      assert.equal(loginRes.status, 200, `Login failed for ${key}: ${JSON.stringify(loginRes.data)}`);
      tokens[key] = loginRes.data.accessToken;
      refreshTokens[key] = loginRes.data.refreshToken;
    }
  });

  after(async () => {
    const safeDel = async (sql, params) => {
      try { await appPool.query(sql, params); } catch (_) { /* best-effort cleanup */ }
    };
    if (createdIds.presales.length) await safeDel(`DELETE FROM "Presales" WHERE "Id" = ANY($1::int[])`, [createdIds.presales]);
    if (createdIds.quotes.length) await safeDel(`DELETE FROM "Quotes" WHERE "Id" = ANY($1::int[])`, [createdIds.quotes]);
    if (createdIds.cases.length) await safeDel(`DELETE FROM "Cases" WHERE "Id" = ANY($1::int[])`, [createdIds.cases]);
    if (createdIds.opportunities.length) await safeDel(`DELETE FROM "Opportunities" WHERE "Id" = ANY($1::int[])`, [createdIds.opportunities]);
    if (createdIds.leads.length) await safeDel(`DELETE FROM "Leads" WHERE "Id" = ANY($1::int[])`, [createdIds.leads]);
    if (createdIds.contacts.length) await safeDel(`DELETE FROM "Contacts" WHERE "Id" = ANY($1::int[])`, [createdIds.contacts]);
    if (createdIds.accounts.length) await safeDel(`DELETE FROM "Accounts" WHERE "Id" = ANY($1::int[])`, [createdIds.accounts]);
    if (createdIds.documents.length) await safeDel(`DELETE FROM "Documents" WHERE "Id" = ANY($1::int[])`, [createdIds.documents]);
    if (createdIds.roles.length) await safeDel(`DELETE FROM "Roles" WHERE "Id" = ANY($1::int[])`, [createdIds.roles]);
    if (createdIds.reorderLevels.length) await safeDel(`DELETE FROM "ReorderLevels" WHERE "Id" = ANY($1::int[])`, [createdIds.reorderLevels]);
    if (createdIds.salesReturns.length) {
      await safeDel(`DELETE FROM "SalesReturnItems" WHERE "ReturnId" = ANY($1::int[])`, [createdIds.salesReturns]);
      await safeDel(`DELETE FROM "SalesReturns" WHERE "Id" = ANY($1::int[])`, [createdIds.salesReturns]);
    }
    if (createdIds.deliveryChallans.length) {
      await safeDel(`DELETE FROM "DeliveryChallanItems" WHERE "ChallanId" = ANY($1::int[])`, [createdIds.deliveryChallans]);
      await safeDel(`DELETE FROM "DeliveryChallans" WHERE "Id" = ANY($1::int[])`, [createdIds.deliveryChallans]);
    }
    if (createdIds.salesOrders.length) {
      await safeDel(`DELETE FROM "SalesOrderItems" WHERE "SalesOrderId" = ANY($1::int[])`, [createdIds.salesOrders]);
      await safeDel(`DELETE FROM "SalesOrders" WHERE "Id" = ANY($1::int[])`, [createdIds.salesOrders]);
    }
    if (createdIds.salesQuotations.length) {
      await safeDel(`DELETE FROM "SalesQuotationItems" WHERE "QuotationId" = ANY($1::int[])`, [createdIds.salesQuotations]);
      await safeDel(`DELETE FROM "SalesQuotations" WHERE "Id" = ANY($1::int[])`, [createdIds.salesQuotations]);
    }
    if (createdIds.purchaseReturns.length) {
      await safeDel(`DELETE FROM "PurchaseReturnItems" WHERE "ReturnId" = ANY($1::int[])`, [createdIds.purchaseReturns]);
      await safeDel(`DELETE FROM "PurchaseReturns" WHERE "Id" = ANY($1::int[])`, [createdIds.purchaseReturns]);
    }
    if (createdIds.purchaseRequisitions.length) {
      await safeDel(`DELETE FROM "PurchaseRequisitionItems" WHERE "RequisitionId" = ANY($1::int[])`, [createdIds.purchaseRequisitions]);
      await safeDel(`DELETE FROM "PurchaseRequisitions" WHERE "Id" = ANY($1::int[])`, [createdIds.purchaseRequisitions]);
    }
    if (createdIds.productionOrders.length) await safeDel(`DELETE FROM "ProductionOrders" WHERE "Id" = ANY($1::int[])`, [createdIds.productionOrders]);
    if (createdIds.boms.length) {
      await safeDel(`DELETE FROM "BOMItems" WHERE "BOMId" = ANY($1::int[])`, [createdIds.boms]);
      await safeDel(`DELETE FROM "BOM" WHERE "Id" = ANY($1::int[])`, [createdIds.boms]);
    }
    if (createdIds.stockAdjustments.length) {
      await safeDel(`DELETE FROM "StockAdjustmentItems" WHERE "AdjustmentId" = ANY($1::int[])`, [createdIds.stockAdjustments]);
      await safeDel(`DELETE FROM "StockAdjustments" WHERE "Id" = ANY($1::int[])`, [createdIds.stockAdjustments]);
    }
    if (createdIds.employees.length) await safeDel(`DELETE FROM "Employees" WHERE "Id" = ANY($1::int[])`, [createdIds.employees]);
    if (createdIds.designations.length) await safeDel(`DELETE FROM "Designations" WHERE "Id" = ANY($1::int[])`, [createdIds.designations]);
    if (createdIds.departments.length) await safeDel(`DELETE FROM "Departments" WHERE "Id" = ANY($1::int[])`, [createdIds.departments]);
    if (createdIds.products.length) {
      await safeDel(`DELETE FROM "SerialNumbers" WHERE "ProductId" = ANY($1::int[])`, [createdIds.products]);
      await safeDel(`DELETE FROM "Batches" WHERE "ProductId" = ANY($1::int[])`, [createdIds.products]);
      await safeDel(`DELETE FROM "StockMovements" WHERE "ProductId" = ANY($1::int[])`, [createdIds.products]);
      await safeDel(`DELETE FROM "ProductStockPerWarehouse" WHERE "ProductId" = ANY($1::int[])`, [createdIds.products]);
      await safeDel(`DELETE FROM "Products" WHERE "Id" = ANY($1::int[])`, [createdIds.products]);
    }
    if (createdIds.batches.length) await safeDel(`DELETE FROM "Batches" WHERE "Id" = ANY($1::int[])`, [createdIds.batches]);
    if (createdIds.serialNumbers.length) await safeDel(`DELETE FROM "SerialNumbers" WHERE "Id" = ANY($1::int[])`, [createdIds.serialNumbers]);
    if (createdIds.brands.length) await safeDel(`DELETE FROM "Brands" WHERE "Id" = ANY($1::int[])`, [createdIds.brands]);
    if (createdIds.units.length) await safeDel(`DELETE FROM "Units" WHERE "Id" = ANY($1::int[])`, [createdIds.units]);
    if (createdIds.categories.length) await safeDel(`DELETE FROM "ProductCategories" WHERE "Id" = ANY($1::int[])`, [createdIds.categories]);
    if (createdIds.warehouses.length) {
      await safeDel(`DELETE FROM "StockTransferItems" WHERE "StockTransferId" IN (SELECT "Id" FROM "StockTransfers" WHERE "FromWarehouseId" = ANY($1::int[]) OR "ToWarehouseId" = ANY($1::int[]))`, [createdIds.warehouses]);
      await safeDel(`DELETE FROM "StockTransfers" WHERE "FromWarehouseId" = ANY($1::int[]) OR "ToWarehouseId" = ANY($1::int[])`, [createdIds.warehouses]);
      await safeDel(`DELETE FROM "ProductStockPerWarehouse" WHERE "WarehouseId" = ANY($1::int[])`, [createdIds.warehouses]);
      await safeDel(`DELETE FROM "Warehouses" WHERE "Id" = ANY($1::int[])`, [createdIds.warehouses]);
    }
    if (createdIds.suppliers.length) await safeDel(`DELETE FROM "Suppliers" WHERE "Id" = ANY($1::int[])`, [createdIds.suppliers]);
    if (createdIds.customers.length) await safeDel(`DELETE FROM "Customers" WHERE "Id" = ANY($1::int[])`, [createdIds.customers]);

    const userIds = Object.values(users).map((u) => u.UserId).filter(Boolean);
    if (userIds.length) {
      await safeDel(`DELETE FROM "refresh_tokens" WHERE "UserId" = ANY($1::int[])`, [userIds]);
      await safeDel(`DELETE FROM "Users" WHERE "UserId" = ANY($1::int[])`, [userIds]);
    }
    if (companyId) {
      await safeDel(`DELETE FROM "Companies" WHERE "Id" = $1`, [companyId]);
    }
  });

  describe('1. Auth, Token Rotation & Unauthenticated Enforcement', () => {
    test('rejects unauthenticated access to protected routes including /productcategory/active and /units/active', async () => {
      for (const path of ['/api/dashboard', '/api/productcategory/active', '/api/units/active', '/api/crm/leads']) {
        const res = await apiReq(path);
        assert.equal(res.status, 401, `${path} should return 401 without token, got ${res.status}`);
      }
    });

    test('refresh token rotates cleanly for employee', async () => {
      const res = await apiReq('/api/token/refresh-token', {
        method: 'POST',
        body: { refreshToken: refreshTokens.employee },
      });
      assert.equal(res.status, 200, `Refresh failed: ${JSON.stringify(res.data)}`);
      assert.ok(res.data?.accessToken);
      tokens.employee = res.data.accessToken;
      if (res.data?.refreshToken) refreshTokens.employee = res.data.refreshToken;
    });
  });

  describe('2. RBAC Role Enforcement', () => {
    test('customer is denied CRM/admin routes (403) and allowed customer view routes (200)', async () => {
      const denied = await apiReq('/api/crm/leads', { token: tokens.customer });
      assert.equal(denied.status, 403, `Customer should be 403 on leads, got ${denied.status}`);

      const deniedUserTypes = await apiReq('/api/usertypes/update/usertype/999999', {
        method: 'PUT',
        token: tokens.employee,
        body: { UserType: 'Hack' },
      });
      assert.equal(deniedUserTypes.status, 403, `Employee should be 403 on UserType update, got ${deniedUserTypes.status}`);

      const allowed = await apiReq('/api/sales-orders', { token: tokens.customer });
      assert.notEqual(allowed.status, 403);
      assert.notEqual(allowed.status, 500);
    });

    test('manager and admin RBAC does not crash on Roles lookup (no missing CompanyId)', async () => {
      for (const roleKey of ['admin', 'manager']) {
        const res = await apiReq('/api/crm/leads', { token: tokens[roleKey] });
        assert.equal(res.status, 200, `${roleKey} GET /api/crm/leads got ${res.status}: ${JSON.stringify(res.data)}`);
      }
    });
  });

  describe('3. Fixed Backend SQL & Route Endpoints (Zero 404/500)', () => {
    test('all fixed read endpoints return HTTP 200 cleanly', async () => {
      const endpoints = [
        '/api/dashboard',
        '/api/audit-logs/detailed',
        '/api/audit-logs/stats/summary',
        '/api/audit-logs/compliance-report',
        '/api/stock-valuation',
        `/api/stock-valuation/costing-methods?companyId=${companyId}`,
        '/api/stock-valuation/landed-costs',
        '/api/stock-valuation/adjustments',
        '/api/reorder-levels',
        '/api/reorder-levels/alerts',
        '/api/reorder-levels/history',
        '/api/stock-transfers',
        '/api/stock-adjustments',
        '/api/grn',
        '/api/batches',
        '/api/serial-numbers',
        '/api/erp/departments',
        '/api/erp/designations',
        '/api/erp/employees',
        '/api/erp/purchase-requisitions',
        '/api/erp/purchase-returns',
        '/api/erp/sales-quotations',
        '/api/erp/delivery-challans',
        '/api/erp/sales-returns',
        '/api/erp/bom',
        '/api/erp/production-orders',
        '/api/erp/approvals',
        '/api/erp/expenses',
        '/api/reports/abc-analysis',
        '/api/reports/stock-aging',
        '/api/reports/vendor-performance',
        '/api/finance/currencies',
        '/api/finance/hsn-codes',
        '/api/finance/price-lists',
        '/api/finance/invoice-matching',
        '/api/accounts/chart',
        '/api/accounts/journal',
        '/api/rfqs',
        '/api/utils/export/template/products',
        '/api/utils/export/purchase-orders',
        '/api/crm/assignments?entityType=Lead&entityId=1',
        `/api/crm/settings/automation?companyId=${companyId}`,
      ];

      for (const ep of endpoints) {
        const res = await apiReq(ep, { token: tokens.superadmin });
        assert.equal(res.status, 200, `Endpoint ${ep} failed with ${res.status}: ${JSON.stringify(res.data)}`);
      }
    });
  });

  describe('4. End-to-End CRUD & Workflow Persistence', () => {
    test('CRM workflow: Account -> Contact -> Lead -> PreSales source conversion -> Quote CRUD', async () => {
      // Account
      const acc = await apiReq('/api/crm/accounts', {
        method: 'POST',
        token: tokens.admin,
        body: { Name: `Acme Audit ${uniq}`, Industry: 'Software', Email: `acme.${uniq}@example.com`, Phone: '9876543210' },
      });
      assert.ok([200, 201].includes(acc.status), `Account create failed: ${JSON.stringify(acc.data)}`);
      const accountId = acc.data?.Id || acc.data?.data?.Id;
      assert.ok(accountId);
      createdIds.accounts.push(accountId);

      // Lead
      const lead = await apiReq('/api/crm/leads', {
        method: 'POST',
        token: tokens.admin,
        body: {
          FullName: `Audit Lead ${uniq}`,
          CompanyName: `Acme Audit ${uniq}`,
          Email: `lead.${uniq}@example.com`,
          Phone: '9876543211',
          Status: 'New',
        },
      });
      assert.ok([200, 201].includes(lead.status), `Lead create failed: ${JSON.stringify(lead.data)}`);
      const leadId = lead.data?.Id || lead.data?.data?.Id;
      assert.ok(leadId);
      createdIds.leads.push(leadId);

      // PreSales conversion from Lead
      const ps = await apiReq('/api/crm/presales/convert-from-source', {
        method: 'POST',
        token: tokens.admin,
        body: {
          sourceType: 'Lead',
          sourceId: leadId,
          RequirementTitle: `Audit Requirement ${uniq}`,
          TechnicalFeasibility: 'Feasible',
          EstimatedRevenue: 50000,
        },
      });
      assert.ok([200, 201].includes(ps.status), `PreSales conversion failed: ${JSON.stringify(ps.data)}`);
      const presalesId = ps.data?.Id || ps.data?.data?.Id;
      assert.ok(presalesId);
      createdIds.presales.push(presalesId);

      // Verify PreSales persisted & update it
      const psUpdate = await apiReq(`/api/crm/presales/${presalesId}`, {
        method: 'PUT',
        token: tokens.admin,
        body: { Status: 'Completed', TechnicalNotes: 'Verified via automated audit' },
      });
      assert.equal(psUpdate.status, 200, `PreSales update failed: ${JSON.stringify(psUpdate.data)}`);
    });

    test('ERP workflow: Department, Designation, Product, Warehouse, StockAdjustment, BOM, ProductionOrder', async () => {
      // Department
      const dept = await apiReq('/api/erp/departments', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `Audit Dept ${uniq}`, Code: `AD${uniq % 1000}`, CompanyId: companyId },
      });
      assert.equal(dept.status, 201, `Dept create failed: ${JSON.stringify(dept.data)}`);
      createdIds.departments.push(dept.data.data.Id);

      // Designation
      const desig = await apiReq('/api/erp/designations', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `Audit Engineer ${uniq}`, Code: `AE${uniq % 1000}`, DepartmentId: dept.data.data.Id },
      });
      assert.equal(desig.status, 201, `Desig create failed: ${JSON.stringify(desig.data)}`);
      createdIds.designations.push(desig.data.data.Id);

      // Product Category + Unit + Product
      const cat = await apiReq('/api/productcategory/create', {
        method: 'POST',
        token: tokens.superadmin,
        body: { CategoryName: `Audit Cat ${uniq}`, Description: 'Audit category', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(cat.status), `Cat create failed: ${JSON.stringify(cat.data)}`);
      const categoryId = cat.data?.data?.Id || cat.data?.Id;
      createdIds.categories.push(categoryId);

      const unit = await apiReq('/api/units/create', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `AuditUnit${uniq % 10000}`, Symbol: `AU${uniq % 1000}`, CompanyId: companyId },
      });
      assert.ok([200, 201].includes(unit.status), `Unit create failed: ${JSON.stringify(unit.data)}`);
      const unitId = unit.data?.data?.Id || unit.data?.Id;
      createdIds.units.push(unitId);

      const prod = await apiReq('/api/products/create', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          ProductName: `Audit Product ${uniq}`,
          ProductCode: `AP-${uniq}`,
          CategoryId: categoryId,
          UnitId: unitId,
          CompanyId: companyId,
          Price: 120,
          Cost: 80,
          ReorderLevel: 5,
        },
      });
      assert.ok([200, 201].includes(prod.status), `Product create failed: ${JSON.stringify(prod.data)}`);
      const productId = prod.data?.data?.Id || prod.data?.Id;
      createdIds.products.push(productId);

      // BOM & ProductionOrder (previously crashed on IsDeleted=0 and ProductionOrderNumber)
      const bom = await apiReq('/api/erp/bom', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          BOMCode: `BOM-${uniq}`,
          ProductId: productId,
          ProductName: `Audit Product ${uniq}`,
          Quantity: 1,
          UnitId: unitId,
          CompanyId: companyId,
        },
      });
      assert.equal(bom.status, 201, `BOM create failed: ${JSON.stringify(bom.data)}`);
      const bomId = bom.data.data.Id;
      createdIds.boms.push(bomId);

      const bomGet = await apiReq(`/api/erp/bom/${bomId}`, { token: tokens.superadmin });
      assert.equal(bomGet.status, 200, `BOM getById failed: ${JSON.stringify(bomGet.data)}`);

      const po = await apiReq('/api/erp/production-orders', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          OrderNumber: `PO-${uniq}`,
          BOMId: bomId,
          ProductId: productId,
          PlannedQuantity: 10,
          CompanyId: companyId,
        },
      });
      assert.equal(po.status, 201, `ProductionOrder create failed: ${JSON.stringify(po.data)}`);
      const prodOrderId = po.data.data.Id;
      createdIds.productionOrders.push(prodOrderId);

      const poGet = await apiReq(`/api/erp/production-orders/${prodOrderId}`, { token: tokens.superadmin });
      assert.equal(poGet.status, 200, `ProductionOrder getById failed: ${JSON.stringify(poGet.data)}`);

      // Warehouse & Customer
      const wh = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `Audit WH ${uniq}`, Location: 'Pune', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(wh.status), `Warehouse create failed: ${JSON.stringify(wh.data)}`);
      const warehouseId = wh.data?.data?.Id || wh.data?.Id;
      assert.ok(warehouseId);
      createdIds.warehouses.push(warehouseId);

      const cust = await apiReq('/api/customers', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `Audit Customer ${uniq}`, Email: `cust.${uniq}@example.com`, Phone: '9876501234', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(cust.status), `Customer create failed: ${JSON.stringify(cust.data)}`);
      const customerId = cust.data?.data?.Id || cust.data?.Id;
      assert.ok(customerId);
      createdIds.customers.push(customerId);

      // StockAdjustment + ReorderLevels
      const adj = await apiReq('/api/stock-adjustments', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          WarehouseId: warehouseId,
          AdjustmentType: 'Manual Correction',
          Reason: 'Audit verification stock adjustment',
          CompanyId: companyId,
          items: [{ ProductId: productId, Quantity: 25, UnitCost: 80 }],
        },
      });
      assert.ok([200, 201].includes(adj.status), `StockAdjustment create failed: ${JSON.stringify(adj.data)}`);
      const adjId = adj.data?.data?.Id || adj.data?.Id;
      if (adjId) createdIds.stockAdjustments.push(adjId);

      const rl = await apiReq('/api/reorder-levels', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          productId,
          warehouseId,
          minStockLevel: 5,
          maxStockLevel: 100,
          reorderPoint: 15,
          reorderQuantity: 30,
          notes: 'Audit reorder threshold',
        },
      });
      assert.ok([200, 201].includes(rl.status), `ReorderLevel upsert failed: ${JSON.stringify(rl.data)}`);
      if (rl.data?.Id) createdIds.reorderLevels.push(rl.data.Id);

      // Purchase Requisition & Purchase Return
      const pr = await apiReq('/api/erp/purchase-requisitions', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          DepartmentId: dept.data.data.Id,
          CompanyId: companyId,
          Priority: 'High',
          Remarks: 'Audit PR',
          Items: [{ ProductId: productId, Quantity: 5, UnitPrice: 80 }],
        },
      });
      assert.equal(pr.status, 201, `PurchaseRequisition create failed: ${JSON.stringify(pr.data)}`);
      createdIds.purchaseRequisitions.push(pr.data.data.Id);
      const prGet = await apiReq(`/api/erp/purchase-requisitions/${pr.data.data.Id}`, { token: tokens.superadmin });
      assert.equal(prGet.status, 200, `PurchaseRequisition getById failed: ${JSON.stringify(prGet.data)}`);

      const pret = await apiReq('/api/erp/purchase-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Audit damaged item',
          Items: [{ ProductId: productId, Quantity: 1, UnitPrice: 80, TotalAmount: 80 }],
        },
      });
      assert.equal(pret.status, 201, `PurchaseReturn create failed: ${JSON.stringify(pret.data)}`);
      createdIds.purchaseReturns.push(pret.data.data.Id);
      const pretGet = await apiReq(`/api/erp/purchase-returns/${pret.data.data.Id}`, { token: tokens.superadmin });
      assert.equal(pretGet.status, 200, `PurchaseReturn getById failed: ${JSON.stringify(pretGet.data)}`);

      // Sales Quotation -> Convert to Sales Order -> Delivery Challan -> Sales Return
      const sq = await apiReq('/api/erp/sales-quotations', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CustomerId: customerId,
          CompanyId: companyId,
          Notes: 'Audit quotation',
          Items: [{ ProductId: productId, Quantity: 2, UnitPrice: 120, TotalAmount: 240 }],
        },
      });
      assert.equal(sq.status, 201, `SalesQuotation create failed: ${JSON.stringify(sq.data)}`);
      const sqId = sq.data.data.Id;
      createdIds.salesQuotations.push(sqId);
      const sqGet = await apiReq(`/api/erp/sales-quotations/${sqId}`, { token: tokens.superadmin });
      assert.equal(sqGet.status, 200, `SalesQuotation getById failed: ${JSON.stringify(sqGet.data)}`);

      const convSo = await apiReq(`/api/erp/sales-quotations/${sqId}/convert`, {
        method: 'POST',
        token: tokens.superadmin,
      });
      assert.equal(convSo.status, 200, `Convert quotation to SO failed: ${JSON.stringify(convSo.data)}`);
      const soId = convSo.data?.data?.SalesOrderId;
      assert.ok(soId);
      createdIds.salesOrders.push(soId);

      const dc = await apiReq('/api/erp/delivery-challans', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          SalesOrderId: soId,
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Notes: 'Audit delivery challan',
          Items: [{ ProductId: productId, Quantity: 2, UnitPrice: 120 }],
        },
      });
      assert.equal(dc.status, 201, `DeliveryChallan create failed: ${JSON.stringify(dc.data)}`);
      createdIds.deliveryChallans.push(dc.data.data.Id);
      const dcGet = await apiReq(`/api/erp/delivery-challans/${dc.data.data.Id}`, { token: tokens.superadmin });
      assert.equal(dcGet.status, 200, `DeliveryChallan getById failed: ${JSON.stringify(dcGet.data)}`);

      const sret = await apiReq('/api/erp/sales-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          SalesOrderId: soId,
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Audit customer return',
          Items: [{ ProductId: productId, Quantity: 1, UnitPrice: 120, TotalAmount: 120 }],
        },
      });
      assert.equal(sret.status, 201, `SalesReturn create failed: ${JSON.stringify(sret.data)}`);
      createdIds.salesReturns.push(sret.data.data.Id);
      const sretGet = await apiReq(`/api/erp/sales-returns/${sret.data.data.Id}`, { token: tokens.superadmin });
      assert.equal(sretGet.status, 200, `SalesReturn getById failed: ${JSON.stringify(sretGet.data)}`);

      // Documents upload + entity lookup + versions lookup
      const fd = new FormData();
      fd.append('file', new Blob(['Audit document payload'], { type: 'text/plain' }), `audit-${uniq}.txt`);
      fd.append('entityType', 'Product');
      fd.append('entityId', String(productId));
      fd.append('category', 'Technical');
      const uploadRes = await fetch(`${BASE_URL}/api/documents/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.superadmin}` },
        body: fd,
      });
      const uploadData = await uploadRes.json();
      assert.equal(uploadRes.status, 201, `Document upload failed: ${JSON.stringify(uploadData)}`);
      assert.ok(uploadData?.Id);
      createdIds.documents.push(uploadData.Id);

      const docsByEntity = await apiReq(`/api/documents/entity/Product/${productId}`, { token: tokens.superadmin });
      assert.equal(docsByEntity.status, 200, `Documents entity lookup failed: ${JSON.stringify(docsByEntity.data)}`);
      const docVersions = await apiReq(`/api/documents/${uploadData.Id}/versions`, { token: tokens.superadmin });
      assert.equal(docVersions.status, 200, `Document versions lookup failed: ${JSON.stringify(docVersions.data)}`);
    });

    test('Validation & isolation: rejects invalid payloads with 400 and enforces company scope', async () => {
      const badAdj = await apiReq('/api/stock-adjustments', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Reason: 'Missing required fields' },
      });
      assert.equal(badAdj.status, 400, `Expected 400 for invalid StockAdjustment, got ${badAdj.status}`);

      const badAppr = await apiReq('/api/erp/approvals', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Priority: 'High' },
      });
      assert.equal(badAppr.status, 400, `Expected 400 for invalid ApprovalWorkflow, got ${badAppr.status}`);

      const badCust = await apiReq('/api/customers', {
        method: 'POST',
        token: tokens.admin,
        body: { Email: 'not-an-email' },
      });
      assert.equal(badCust.status, 400, `Expected 400 for invalid Customer, got ${badCust.status}`);

      const badDoc = await apiReq('/api/documents/upload', {
        method: 'POST',
        token: tokens.admin,
        body: { category: 'General' },
      });
      assert.equal(badDoc.status, 400, `Expected 400 for invalid Document upload, got ${badDoc.status}`);
    });
  });

  describe('5. Dynamic Role & Per-User Permission Overrides', () => {
    test('users can always read their own effective permissions (/api/users/me/permissions)', async () => {
      const meEmp = await apiReq('/api/users/me/permissions', { token: tokens.employee });
      assert.equal(meEmp.status, 200, `Employee /me/permissions failed: ${JSON.stringify(meEmp.data)}`);
      assert.equal(Number(meEmp.data.userId), Number(users.employee.UserId));
      assert.equal(meEmp.data.isSuperAdmin, false);

      const meAdmin = await apiReq('/api/users/me/permissions', { token: tokens.admin });
      assert.equal(meAdmin.status, 200);
      assert.equal(Number(meAdmin.data.userId), Number(users.admin.UserId));
    });

    test('admin can deny and restore per-user permissions & CRM/ERP module access dynamically', async () => {
      const mgrId = users.manager.UserId;
      const empId = users.employee.UserId;

      // 1. Deny Manager from viewing reports via user-level override
      const denyRes = await apiReq(`/api/users/${mgrId}/permissions`, {
        method: 'POST',
        token: tokens.admin,
        body: {
          permissions: {
            reports: { view: false, create: false, edit: false, delete: false, export: false },
          },
        },
      });
      assert.equal(denyRes.status, 200, `Save user override failed: ${JSON.stringify(denyRes.data)}`);

      const blockedReport = await apiReq('/api/reports/stock-aging', { token: tokens.manager });
      assert.equal(blockedReport.status, 403, `Manager should get 403 on reports after override, got ${blockedReport.status}`);

      // 2. Reset Manager permissions back to role defaults -> allowed again
      const resetMgr = await apiReq(`/api/users/${mgrId}/permissions`, {
        method: 'DELETE',
        token: tokens.admin,
      });
      assert.equal(resetMgr.status, 200);
      const allowedReport = await apiReq('/api/reports/stock-aging', { token: tokens.manager });
      assert.equal(allowedReport.status, 200, `Manager should get 200 after reset, got ${allowedReport.status}`);

      // 3. Employee moduleAccess toggle (disable CRM -> 403 on leads; enable CRM -> 200 on leads)
      const modDisable = await apiReq(`/api/users/${empId}/module-access`, {
        method: 'PATCH',
        token: tokens.admin,
        body: { modules: { crm: false, erp: true } },
      });
      assert.equal(modDisable.status, 200, `Module access patch failed: ${JSON.stringify(modDisable.data)}`);

      const crmBlocked = await apiReq('/api/crm/leads', { token: tokens.employee });
      assert.equal(crmBlocked.status, 403, `Employee CRM should be 403 when crm=false, got ${crmBlocked.status}`);

      const modEnable = await apiReq(`/api/users/${empId}/module-access`, {
        method: 'PATCH',
        token: tokens.admin,
        body: { modules: { crm: true, erp: true } },
      });
      assert.equal(modEnable.status, 200);

      const crmGrant = await apiReq(`/api/users/${empId}/permissions`, {
        method: 'POST',
        token: tokens.admin,
        body: {
          permissions: {
            leads: { view: true, create: true, edit: false, delete: false, export: false },
          },
        },
      });
      assert.equal(crmGrant.status, 200);

      const crmAllowed = await apiReq('/api/crm/leads', { token: tokens.employee });
      assert.equal(crmAllowed.status, 200, `Employee CRM should be 200 when granted, got ${crmAllowed.status}`);

      // Cleanup overrides
      await apiReq(`/api/users/${empId}/module-access`, { method: 'DELETE', token: tokens.admin });
      await apiReq(`/api/users/${empId}/permissions`, { method: 'DELETE', token: tokens.admin });
    });

    test('enforces role hierarchy and creates custom roles with granular permissions', async () => {
      // Employee cannot modify user permissions
      const empTryUser = await apiReq(`/api/users/${users.manager.UserId}/permissions`, {
        method: 'POST',
        token: tokens.employee,
        body: { permissions: { leads: { view: true } } },
      });
      assert.equal(empTryUser.status, 403);

      // Admin cannot modify SuperAdmin role permissions or SuperAdmin user permissions
      const adminTrySuperRole = await apiReq('/api/roles/1/permissions', {
        method: 'POST',
        token: tokens.admin,
        body: { permissions: { dashboard: { view: false } } },
      });
      assert.equal(adminTrySuperRole.status, 403);

      const adminTrySuperUser = await apiReq(`/api/users/${users.superadmin.UserId}/permissions`, {
        method: 'POST',
        token: tokens.admin,
        body: { permissions: { dashboard: { view: false } } },
      });
      assert.equal(adminTrySuperUser.status, 403);

      // Admin can create a custom role and save granular permissions
      const customRoleRes = await apiReq('/api/roles/create', {
        method: 'POST',
        token: tokens.admin,
        body: { roleName: `AuditCustomRole_${uniq}`, isActive: true, permissions: { products: { view: true } } },
      });
      assert.equal(customRoleRes.status, 201, `Custom role create failed: ${JSON.stringify(customRoleRes.data)}`);
      const customRoleId = customRoleRes.data?.Id;
      assert.ok(customRoleId);
      createdIds.roles.push(customRoleId);

      const saveRoleRes = await apiReq(`/api/roles/${customRoleId}/permissions`, {
        method: 'POST',
        token: tokens.admin,
        body: {
          permissions: {
            products: { view: true, create: false, edit: false, delete: false, export: true },
            reports: { view: true, create: false, edit: false, delete: false, export: false },
          },
        },
      });
      assert.equal(saveRoleRes.status, 200, `Save custom role permissions failed: ${JSON.stringify(saveRoleRes.data)}`);

      const fetchRoleRes = await apiReq(`/api/roles/${customRoleId}/permissions`, { token: tokens.admin });
      assert.equal(fetchRoleRes.status, 200);
      assert.equal(fetchRoleRes.data?.permissions?.products?.view, true);
      assert.equal(fetchRoleRes.data?.permissions?.reports?.view, true);

      // User assigned to newly created custom role (>6) enforces saved role permissions immediately
      const customUserEmail = `audit.customrole.${uniq}@example.com`;
      const cuHash = await bcrypt.hash(TEST_PASS, 10);
      const cuRes = await appPool.query(
        `INSERT INTO "Users" ("Name", "Email", "Password", "RoleId", "CompanyId", "IsActive", "IsDeleted", "IsDelete", "EmailVerified", "Status")
         VALUES ($1, $2, $3, $4, $5, TRUE, FALSE, FALSE, TRUE, 'active') RETURNING "UserId"`,
        [`Custom Role User ${uniq}`, customUserEmail, cuHash, customRoleId, companyId]
      );
      const customUserId = cuRes.rows[0].UserId;
      try {
        const cuLogin = await apiReq('/api/users/login', {
          method: 'POST',
          body: { Email: customUserEmail, Password: TEST_PASS },
        });
        assert.equal(cuLogin.status, 200);
        const cuToken = cuLogin.data.accessToken;

        const allowedProd = await apiReq('/api/products/list', { token: cuToken });
        assert.equal(allowedProd.status, 200, `Custom role should allow products:view, got ${allowedProd.status}`);

        const deniedLeads = await apiReq('/api/crm/leads', { token: cuToken });
        assert.equal(deniedLeads.status, 403, `Custom role without leads:view should get 403, got ${deniedLeads.status}`);
      } finally {
        await appPool.query(`DELETE FROM "refresh_tokens" WHERE "UserId" = $1`, [customUserId]).catch(() => {});
        await appPool.query(`DELETE FROM "Users" WHERE "UserId" = $1`, [customUserId]).catch(() => {});
      }
    });

    test('dynamic permissions without users:view still allow assignee dropdowns (scope=company) and Role 5 (Sales Executive) customization', async () => {
      const empId = users.employee.UserId;

      // 1. Grant leads:view while explicitly setting users:view=false
      const grantRes = await apiReq(`/api/users/${empId}/permissions`, {
        method: 'POST',
        token: tokens.admin,
        body: {
          permissions: {
            leads: { view: true, create: true, edit: false, delete: false, export: false },
            users: { view: false, create: false, edit: false, delete: false, export: false },
            roles: { view: false, create: false, edit: false, delete: false, export: false },
          },
        },
      });
      assert.equal(grantRes.status, 200);

      try {
        // Assignee dropdown lookup (scope=company) succeeds without Missing "view" permission for "users"
        const dropdownRes = await apiReq('/api/users/getall/profiles?page=1&limit=50&scope=company&isActive=true', {
          token: tokens.employee,
        });
        assert.equal(dropdownRes.status, 200, `Company assignee lookup must return 200, got ${JSON.stringify(dropdownRes.data)}`);

        // Active CRM/ERP dropdown lookups (categories, currencies, companies, units) succeed even when CRM-only user lacks finance/erp/productCategory module permissions
        await apiReq(`/api/users/${empId}/module-access`, {
          method: 'PATCH',
          token: tokens.admin,
          body: { modules: { crm: true, erp: false } },
        });
        for (const lookupPath of [
          '/api/productcategory/active',
          '/api/units/active',
          '/api/company/active',
          '/api/finance/currencies?isActive=true',
          '/api/crm/sales-stages',
        ]) {
          const refRes = await apiReq(lookupPath, { token: tokens.employee });
          assert.equal(refRes.status, 200, `Active lookup ${lookupPath} must return 200 for CRM staff, got ${refRes.status}: ${JSON.stringify(refRes.data)}`);
        }
        // Admin mutations & non-lookup ERP pages remain blocked (403)
        const deniedCreateCat = await apiReq('/api/productcategory/create', {
          method: 'POST',
          token: tokens.employee,
          body: { CategoryName: 'Blocked', CompanyId: companyId },
        });
        assert.equal(deniedCreateCat.status, 403);
        const deniedHsn = await apiReq('/api/finance/hsn-codes', { token: tokens.employee });
        assert.equal(deniedHsn.status, 403);
        await apiReq(`/api/users/${empId}/module-access`, { method: 'DELETE', token: tokens.admin });

        // Full user directory without scope=company still respects users:view=false (403)
        const adminListRes = await apiReq('/api/users/getall/profiles?page=1&limit=50', {
          token: tokens.employee,
        });
        assert.equal(adminListRes.status, 403);

        // Granting roles:view allows RoleAccess user list lookup without forcing full users:view
        const grantRolesRes = await apiReq(`/api/users/${empId}/permissions`, {
          method: 'POST',
          token: tokens.admin,
          body: {
            permissions: {
              roles: { view: true, create: false, edit: false, delete: false, export: false },
              users: { view: false, create: false, edit: false, delete: false, export: false },
            },
          },
        });
        assert.equal(grantRolesRes.status, 200);

        const roleAccessUsersRes = await apiReq('/api/users/getall/profiles?page=1&limit=50', {
          token: tokens.employee,
        });
        assert.equal(roleAccessUsersRes.status, 200, `User with roles:view should fetch users list, got ${roleAccessUsersRes.status}`);
      } finally {
        await apiReq(`/api/users/${empId}/permissions`, { method: 'DELETE', token: tokens.admin });
      }

      // 2. Role 5 (Sales Executive) can be dynamically configured by Admin (not blocked as Customer)
      const role5Row = await appPool.query(`SELECT "Id", "RoleName", "Permissions" FROM "Roles" WHERE "Id" = 5`);
      if (role5Row.rows.length > 0 && String(role5Row.rows[0].RoleName).toLowerCase() !== 'customer') {
        const origPerms = role5Row.rows[0].Permissions;
        try {
          const saveRole5 = await apiReq('/api/roles/5/permissions', {
            method: 'POST',
            token: tokens.admin,
            body: {
              permissions: {
                leads: { view: true, create: true, edit: false, delete: false, export: false },
              },
            },
          });
          assert.equal(saveRole5.status, 200, `Saving Sales Executive (role 5) permissions failed: ${JSON.stringify(saveRole5.data)}`);
        } finally {
          await appPool.query(`UPDATE "Roles" SET "Permissions" = $1 WHERE "Id" = 5`, [origPerms ? JSON.stringify(origPerms) : null]);
        }
      }
    });
  });

  describe('6. Stock Locking, Workflow Sync, Email Token Flow & Scope Isolation', () => {
    const getStockState = async (productId, warehouseId) => {
      const whRow = await appPool.query(
        `SELECT "Quantity", "ReservedQuantity", "AvailableQuantity"
         FROM "ProductStockPerWarehouse"
         WHERE "ProductId" = $1 AND "WarehouseId" = $2`,
        [productId, warehouseId]
      );
      const prodRow = await appPool.query(
        `SELECT "StockQuantity" FROM "Products" WHERE "Id" = $1`,
        [productId]
      );
      return {
        whQty: Number(whRow.rows[0]?.Quantity || 0),
        reserved: Number(whRow.rows[0]?.ReservedQuantity || 0),
        available: Number(whRow.rows[0]?.AvailableQuantity || 0),
        productStock: Number(prodRow.rows[0]?.StockQuantity || 0),
      };
    };

    test('syncs Products.StockQuantity, reserves/releases on SalesOrder, and deducts cleanly on DeliveryChallan', async () => {
      // Seed product, warehouse, customer
      const prod = await apiReq('/api/products', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          ProductName: `StockSync Prod ${uniq}`,
          ProductCode: `SS-PROD-${uniq}`,
          CompanyId: companyId,
          Price: 150,
          Cost: 90,
          ReorderLevel: 5,
        },
      });
      assert.ok([200, 201].includes(prod.status), `Product create failed: ${JSON.stringify(prod.data)}`);
      const productId = prod.data?.data?.Id || prod.data?.Id;
      createdIds.products.push(productId);

      const wh = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `StockSync WH ${uniq}`, Location: 'Mumbai', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(wh.status), `Warehouse create failed: ${JSON.stringify(wh.data)}`);
      const warehouseId = wh.data?.data?.Id || wh.data?.Id;
      createdIds.warehouses.push(warehouseId);

      const cust = await apiReq('/api/customers', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `StockSync Cust ${uniq}`, Email: `sscust.${uniq}@example.com`, Phone: '9800000001', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(cust.status));
      const customerId = cust.data?.data?.Id || cust.data?.Id;
      createdIds.customers.push(customerId);

      // 1. Add 30 units via Stock Adjustment -> warehouse=30, available=30, Products.StockQuantity=30
      const adj = await apiReq('/api/stock-adjustments', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          WarehouseId: warehouseId,
          AdjustmentType: 'Found',
          Reason: 'Initial audit stock',
          CompanyId: companyId,
          items: [{ ProductId: productId, Quantity: 30, UnitCost: 90 }],
        },
      });
      assert.ok([200, 201].includes(adj.status), `StockAdjustment failed: ${JSON.stringify(adj.data)}`);
      const adjId = adj.data?.data?.Id || adj.data?.Id;
      if (adjId) createdIds.stockAdjustments.push(adjId);

      let s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 30);
      assert.equal(s.reserved, 0);
      assert.equal(s.available, 30);
      assert.equal(s.productStock, 30);

      // 2. Create Quotation -> Convert to Sales Order for Qty 10
      const sq = await apiReq('/api/erp/sales-quotations', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CustomerId: customerId,
          CompanyId: companyId,
          Items: [{ ProductId: productId, Quantity: 10, UnitPrice: 150, TotalAmount: 1500 }],
        },
      });
      assert.equal(sq.status, 201);
      createdIds.salesQuotations.push(sq.data.data.Id);

      const conv = await apiReq(`/api/erp/sales-quotations/${sq.data.data.Id}/convert`, {
        method: 'POST',
        token: tokens.superadmin,
      });
      assert.equal(conv.status, 200);
      const soId = conv.data.data.SalesOrderId;
      createdIds.salesOrders.push(soId);

      // Confirm SO -> reserves 10 units
      const confirmRes = await apiReq(`/api/sales-orders/${soId}/status`, {
        method: 'PATCH',
        token: tokens.superadmin,
        body: { Status: 'Confirmed', WarehouseId: warehouseId },
      });
      assert.equal(confirmRes.status, 200, `SO confirm failed: ${JSON.stringify(confirmRes.data)}`);

      s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 30);
      assert.equal(s.reserved, 10);
      assert.equal(s.available, 20);
      assert.equal(s.productStock, 30);

      // Cancel SO -> releases reservation back to 0 reserved, 30 available
      const cancelRes = await apiReq(`/api/sales-orders/${soId}/status`, {
        method: 'PATCH',
        token: tokens.superadmin,
        body: { Status: 'Cancelled', WarehouseId: warehouseId },
      });
      assert.equal(cancelRes.status, 200);
      s = await getStockState(productId, warehouseId);
      assert.equal(s.reserved, 0);
      assert.equal(s.available, 30);

      // Re-confirm SO -> reserves 10 again
      const reconfirmRes = await apiReq(`/api/sales-orders/${soId}/status`, {
        method: 'PATCH',
        token: tokens.superadmin,
        body: { Status: 'Confirmed', WarehouseId: warehouseId },
      });
      assert.equal(reconfirmRes.status, 200);

      // 3. Create & Dispatch DeliveryChallan for 10 units -> deducts physical stock to 20 and clears reservation to 0
      const dc = await apiReq('/api/erp/delivery-challans', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          SalesOrderId: soId,
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Items: [{ ProductId: productId, Quantity: 10, UnitPrice: 150 }],
        },
      });
      assert.equal(dc.status, 201);
      const dcId = dc.data.data.Id;
      createdIds.deliveryChallans.push(dcId);

      const dispatchRes = await apiReq(`/api/erp/delivery-challans/${dcId}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Dispatched' },
      });
      assert.equal(dispatchRes.status, 200, `DC dispatch failed: ${JSON.stringify(dispatchRes.data)}`);

      s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 20);
      assert.equal(s.reserved, 0);
      assert.equal(s.available, 20);
      assert.equal(s.productStock, 20);

      // 4. Sales Return (Approved) for 3 units -> restores to 23
      const sret = await apiReq('/api/erp/sales-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          SalesOrderId: soId,
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Customer return restock test',
          Items: [{ ProductId: productId, Quantity: 3, UnitPrice: 150, TotalAmount: 450, Condition: 'Good' }],
        },
      });
      assert.equal(sret.status, 201);
      createdIds.salesReturns.push(sret.data.data.Id);

      const sretApprove = await apiReq(`/api/erp/sales-returns/${sret.data.data.Id}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Approved' },
      });
      assert.equal(sretApprove.status, 200, `SalesReturn approve failed: ${JSON.stringify(sretApprove.data)}`);

      s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 23);
      assert.equal(s.productStock, 23);

      // 5. Purchase Return (Approved) for 5 units -> deducts to 18
      const pret = await apiReq('/api/erp/purchase-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Defective supplier lot',
          Items: [{ ProductId: productId, Quantity: 5, UnitPrice: 90, TotalAmount: 450 }],
        },
      });
      assert.equal(pret.status, 201);
      createdIds.purchaseReturns.push(pret.data.data.Id);

      const pretApprove = await apiReq(`/api/erp/purchase-returns/${pret.data.data.Id}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Approved' },
      });
      assert.equal(pretApprove.status, 200, `PurchaseReturn approve failed: ${JSON.stringify(pretApprove.data)}`);

      s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 18);
      assert.equal(s.productStock, 18);

      // 6. Excessive Purchase Return (>18) -> fails atomically and leaves stock untouched at 18
      const overPret = await apiReq('/api/erp/purchase-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Excessive return test',
          Items: [{ ProductId: productId, Quantity: 999, UnitPrice: 90, TotalAmount: 89910 }],
        },
      });
      assert.equal(overPret.status, 201);
      createdIds.purchaseReturns.push(overPret.data.data.Id);

      const overApprove = await apiReq(`/api/erp/purchase-returns/${overPret.data.data.Id}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Approved' },
      });
      assert.ok([400, 409, 500].includes(overApprove.status), `Expected failure for excessive return, got ${overApprove.status}`);
      s = await getStockState(productId, warehouseId);
      assert.equal(s.whQty, 18);
      assert.equal(s.productStock, 18);
    });

    test('ProductionOrder Completed consumes BOM components and increments finished good stock', async () => {
      const rawProd = await apiReq('/api/products', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          ProductName: `BOM Raw ${uniq}`,
          ProductCode: `RAW-${uniq}`,
          CompanyId: companyId,
          Price: 20,
          Cost: 10,
        },
      });
      assert.ok([200, 201].includes(rawProd.status));
      const rawId = rawProd.data?.data?.Id || rawProd.data?.Id;
      createdIds.products.push(rawId);

      const fgProd = await apiReq('/api/products', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          ProductName: `BOM FG ${uniq}`,
          ProductCode: `FG-${uniq}`,
          CompanyId: companyId,
          Price: 100,
          Cost: 50,
        },
      });
      assert.ok([200, 201].includes(fgProd.status));
      const fgId = fgProd.data?.data?.Id || fgProd.data?.Id;
      createdIds.products.push(fgId);

      const wh = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `Prod WH ${uniq}`, Location: 'Chennai', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(wh.status));
      const warehouseId = wh.data?.data?.Id || wh.data?.Id;
      createdIds.warehouses.push(warehouseId);

      // Seed 40 raw units in warehouse
      const adj = await apiReq('/api/stock-adjustments', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          WarehouseId: warehouseId,
          AdjustmentType: 'Found',
          Reason: 'Raw material receipt',
          CompanyId: companyId,
          items: [{ ProductId: rawId, Quantity: 40, UnitCost: 10 }],
        },
      });
      assert.ok([200, 201].includes(adj.status));
      if (adj.data?.data?.Id || adj.data?.Id) createdIds.stockAdjustments.push(adj.data?.data?.Id || adj.data?.Id);

      // Create BOM + BOMItem (2 raw units per 1 finished good)
      const bom = await apiReq('/api/erp/bom', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          BOMCode: `BOM-SYNC-${uniq}`,
          ProductId: fgId,
          ProductName: `BOM FG ${uniq}`,
          Quantity: 1,
          CompanyId: companyId,
          Items: [{ ProductId: rawId, Quantity: 2 }],
        },
      });
      assert.equal(bom.status, 201, `BOM create failed: ${JSON.stringify(bom.data)}`);
      const bomId = bom.data.data.Id;
      createdIds.boms.push(bomId);

      // Ensure BOMItems row exists even if controller uses separate endpoint
      const bomItemsCheck = await appPool.query(`SELECT "Id" FROM "BOMItems" WHERE "BOMId" = $1`, [bomId]);
      if (bomItemsCheck.rows.length === 0) {
        await appPool.query(
          `INSERT INTO "BOMItems" ("BOMId", "ProductId", "Quantity", "WastagePercent") VALUES ($1, $2, 2, 0)`,
          [bomId, rawId]
        );
      }

      const po = await apiReq('/api/erp/production-orders', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          OrderNumber: `PRD-SYNC-${uniq}`,
          BOMId: bomId,
          ProductId: fgId,
          PlannedQuantity: 5,
          WarehouseId: warehouseId,
          CompanyId: companyId,
        },
      });
      assert.equal(po.status, 201, `ProductionOrder create failed: ${JSON.stringify(po.data)}`);
      const poId = po.data.data.Id;
      createdIds.productionOrders.push(poId);

      const completeRes = await apiReq(`/api/erp/production-orders/${poId}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Completed', ProducedQuantity: 5, WarehouseId: warehouseId },
      });
      assert.equal(completeRes.status, 200, `Production complete failed: ${JSON.stringify(completeRes.data)}`);

      const rawState = await getStockState(rawId, warehouseId);
      const fgState = await getStockState(fgId, warehouseId);
      assert.equal(rawState.whQty, 30, 'Expected 40 - (5 * 2) = 30 raw units remaining');
      assert.equal(rawState.productStock, 30);
      assert.equal(fgState.whQty, 5, 'Expected 5 finished good units produced');
      assert.equal(fgState.productStock, 5);
    });

    test('enforces cross-company warehouse isolation (403), scope helpers, Date-safe field masking, and forgot-password token flow', async () => {
      // 1. Cross-company warehouse isolation test via live HTTP endpoint
      const otherComp = await appPool.query(
        `INSERT INTO "Companies" ("CompanyName", "Email", "IsActive", "Flag", "IsDelete")
         VALUES ($1, $2, TRUE, TRUE, FALSE) RETURNING "Id"`,
        [`Scope Isolated Co ${uniq}`, `scope-iso-${uniq}@example.com`]
      );
      const otherCompId = otherComp.rows[0].Id;
      const otherWh = await appPool.query(
        `INSERT INTO "Warehouses" ("Name", "WarehouseCode", "CompanyId", "IsActive")
         VALUES ($1, $2, $3, TRUE) RETURNING "Id"`,
        [`Isolated WH ${uniq}`, `ISO-WH-${uniq}`, otherCompId]
      );
      const otherWhId = otherWh.rows[0].Id;

      try {
        const crossWhRes = await apiReq('/api/stock-adjustments', {
          method: 'POST',
          token: tokens.admin,
          body: {
            WarehouseId: otherWhId,
            AdjustmentType: 'Found',
            CompanyId: companyId,
            items: [{ ProductId: 1, Quantity: 1 }],
          },
        });
        assert.equal(crossWhRes.status, 403, `Expected 403 for cross-company warehouse, got ${crossWhRes.status}`);
      } finally {
        await appPool.query(`DELETE FROM "Warehouses" WHERE "Id" = $1`, [otherWhId]).catch(() => {});
        await appPool.query(`DELETE FROM "Companies" WHERE "Id" = $1`, [otherCompId]).catch(() => {});
      }

      // 2. Direct scopeMiddleware checks (warehouse + branch + company helpers)
      const {
        assertCompanyAccess,
        assertWarehouseAccess,
        assertBranchAccess,
      } = require('../middlewares/scopeMiddleware');
      assert.equal(assertCompanyAccess({ roleId: 2, companyId: 10 }, 20), false);
      assert.equal(assertCompanyAccess({ roleId: 1, companyId: 10 }, 20), true);
      assert.equal(assertWarehouseAccess({ roleId: 4, warehouseIds: [5] }, 5), true);
      assert.equal(assertWarehouseAccess({ roleId: 4, warehouseIds: [5] }, 6), false);
      assert.equal(assertBranchAccess({ roleId: 4, branchIds: [3] }, 3), true);
      assert.equal(assertBranchAccess({ roleId: 4, branchIds: [3] }, 9), false);

      // 3. Field masking preserves Date instances (regression guard)
      const { filterHiddenFields } = require('../middlewares/fieldPermissionMiddleware');
      const sampleDate = new Date('2026-01-01T00:00:00.000Z');
      const mockReq = { user: { roleId: 4 } };
      let maskedOut = null;
      const mockRes = {
        json: (payload) => { maskedOut = payload; },
      };
      const mw = filterHiddenFields('Products');
      await mw(mockReq, mockRes, () => {
        mockRes.json({ CreatedAt: sampleDate, ProductName: 'Test' });
      });
      assert.ok(maskedOut?.CreatedAt instanceof Date, 'Date fields must remain Date instances after filterHiddenFields');

      // 4. Forgot-password endpoint works cleanly even when SMTP is not configured
      const fpRes = await apiReq('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: users.employee.Email },
      });
      assert.equal(fpRes.status, 200, `Forgot-password failed: ${JSON.stringify(fpRes.data)}`);
    });

    test('Batch & Serial Number E2E sync across DeliveryChallan dispatch, SalesReturn restock & status update', async () => {
      const prod = await apiReq('/api/products', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          ProductName: `BatchSerial Prod ${uniq}`,
          ProductCode: `BS-PROD-${uniq}`,
          CompanyId: companyId,
          Price: 200,
          Cost: 120,
        },
      });
      assert.ok([200, 201].includes(prod.status));
      const productId = prod.data?.data?.Id || prod.data?.Id;
      createdIds.products.push(productId);

      const wh = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `BatchSerial WH ${uniq}`, Location: 'Bengaluru', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(wh.status));
      const warehouseId = wh.data?.data?.Id || wh.data?.Id;
      createdIds.warehouses.push(warehouseId);

      const cust = await apiReq('/api/customers', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `BatchSerial Cust ${uniq}`, Email: `bscust.${uniq}@example.com`, Phone: '9811112222', CompanyId: companyId },
      });
      assert.ok([200, 201].includes(cust.status));
      const customerId = cust.data?.data?.Id || cust.data?.Id;
      createdIds.customers.push(customerId);

      // Seed 15 warehouse units
      const adj = await apiReq('/api/stock-adjustments', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          WarehouseId: warehouseId,
          AdjustmentType: 'Found',
          CompanyId: companyId,
          items: [{ ProductId: productId, Quantity: 15, UnitCost: 120 }],
        },
      });
      assert.ok([200, 201].includes(adj.status));
      if (adj.data?.data?.Id || adj.data?.Id) createdIds.stockAdjustments.push(adj.data?.data?.Id || adj.data?.Id);

      // Create Batch (10 units) & Serial Number
      const batchRes = await apiReq('/api/batches', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          BatchNo: `BATCH-${uniq}`,
          ProductId: productId,
          WarehouseId: warehouseId,
          Quantity: 10,
          CompanyId: companyId,
        },
      });
      assert.equal(batchRes.status, 201, `Batch create failed: ${JSON.stringify(batchRes.data)}`);
      const batchId = batchRes.data?.data?.Id || batchRes.data?.Id;
      createdIds.batches.push(batchId);

      const serialRes = await apiReq('/api/serial-numbers', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          SerialNo: `SN-${uniq}`,
          ProductId: productId,
          BatchId: batchId,
          WarehouseId: warehouseId,
          CompanyId: companyId,
        },
      });
      assert.equal(serialRes.status, 201, `Serial create failed: ${JSON.stringify(serialRes.data)}`);
      const serialId = serialRes.data?.data?.Id || serialRes.data?.Id;
      createdIds.serialNumbers.push(serialId);

      // Dispatch DeliveryChallan linked to BatchId (3 units) -> Batches.Quantity drops 10 -> 7
      const dc = await apiReq('/api/erp/delivery-challans', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Items: [{ ProductId: productId, BatchId: batchId, Quantity: 3, UnitPrice: 200 }],
        },
      });
      assert.equal(dc.status, 201);
      createdIds.deliveryChallans.push(dc.data.data.Id);

      const dcDisp = await apiReq(`/api/erp/delivery-challans/${dc.data.data.Id}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Dispatched' },
      });
      assert.equal(dcDisp.status, 200);

      let bRow = await appPool.query(`SELECT "Quantity" FROM "Batches" WHERE "Id" = $1`, [batchId]);
      assert.equal(Number(bRow.rows[0].Quantity), 7, 'Batch quantity must decrement on DeliveryChallan Dispatched');

      // SalesReturn linked to BatchId (2 units) -> Batches.Quantity rises 7 -> 9
      const sr = await apiReq('/api/erp/sales-returns', {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          CustomerId: customerId,
          CompanyId: companyId,
          WarehouseId: warehouseId,
          Reason: 'Batch restock E2E',
          Items: [{ ProductId: productId, BatchId: batchId, Quantity: 2, UnitPrice: 200, TotalAmount: 400, Condition: 'Good' }],
        },
      });
      assert.equal(sr.status, 201);
      createdIds.salesReturns.push(sr.data.data.Id);

      const srApprove = await apiReq(`/api/erp/sales-returns/${sr.data.data.Id}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Approved' },
      });
      assert.equal(srApprove.status, 200);

      bRow = await appPool.query(`SELECT "Quantity" FROM "Batches" WHERE "Id" = $1`, [batchId]);
      assert.equal(Number(bRow.rows[0].Quantity), 9, 'Batch quantity must increment on SalesReturn Approved');

      // Serial status lifecycle update -> Sold
      const serUpd = await apiReq(`/api/serial-numbers/${serialId}/status`, {
        method: 'PUT',
        token: tokens.superadmin,
        body: { Status: 'Sold' },
      });
      assert.equal(serUpd.status, 200, `Serial status update failed: ${JSON.stringify(serUpd.data)}`);
      const serRow = await appPool.query(`SELECT "Status" FROM "SerialNumbers" WHERE "Id" = $1`, [serialId]);
      assert.equal(serRow.rows[0].Status, 'Sold');
    });

    test('Multi-user same-company Warehouse & Branch HTTP isolation', async () => {
      const express = require('express');
      const { generateTokens } = require('../utils/tokenUtils');
      const { verifyAccessToken } = require('../middlewares/authMiddleware');
      const { requireWarehouseScope, requireBranchScope } = require('../middlewares/scopeMiddleware');

      // Create two warehouses in same company + product
      const whA = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `MultiUser WH A ${uniq}`, Location: 'Pune', CompanyId: companyId },
      });
      const whB = await apiReq('/api/warehouses', {
        method: 'POST',
        token: tokens.superadmin,
        body: { Name: `MultiUser WH B ${uniq}`, Location: 'Delhi', CompanyId: companyId },
      });
      const prod = await apiReq('/api/products', {
        method: 'POST',
        token: tokens.superadmin,
        body: { ProductName: `MultiUser Prod ${uniq}`, ProductCode: `MU-${uniq}`, CompanyId: companyId, Price: 50, Cost: 30 },
      });
      const whAId = whA.data?.data?.Id || whA.data?.Id;
      const whBId = whB.data?.data?.Id || whB.data?.Id;
      const prodId = prod.data?.data?.Id || prod.data?.Id;
      createdIds.warehouses.push(whAId, whBId);
      createdIds.products.push(prodId);

      // Ensure test manager has stockAdjustments & stockTransfers permissions regardless of live DB Role 3 customizations
      await apiReq(`/api/users/${users.manager.UserId}/permissions`, {
        method: 'POST',
        token: tokens.superadmin,
        body: {
          permissions: {
            stockAdjustments: { view: true, create: true, edit: false, delete: false, export: false },
            stockTransfers: { view: true, create: true, edit: false, delete: false, export: false },
          },
        },
      });

      // Two Manager users in same company with distinct Warehouse/Branch scopes
      const mgrA = {
        ...users.manager,
        CompanyId: companyId,
        RoleId: users.manager.RoleId,
        RoleName: 'Manager',
        warehouseIds: [whAId],
        branchIds: [101],
      };
      const mgrB = {
        ...users.manager,
        CompanyId: companyId,
        RoleId: users.manager.RoleId,
        RoleName: 'Manager',
        warehouseIds: [whBId],
        branchIds: [102],
      };
      const tokA = (await generateTokens(mgrA)).accessToken;
      const tokB = (await generateTokens(mgrB)).accessToken;

      try {
        // User A denied on WH B (403), allowed on WH A (201)
        const aOnB = await apiReq('/api/stock-adjustments', {
          method: 'POST',
          token: tokA,
          body: { WarehouseId: whBId, AdjustmentType: 'Found', CompanyId: companyId, items: [{ ProductId: prodId, Quantity: 5 }] },
        });
        assert.equal(aOnB.status, 403, `User A on WH B must return 403, got ${aOnB.status}`);

        const aOnA = await apiReq('/api/stock-adjustments', {
          method: 'POST',
          token: tokA,
          body: { WarehouseId: whAId, AdjustmentType: 'Found', CompanyId: companyId, items: [{ ProductId: prodId, Quantity: 5 }] },
        });
        assert.ok([200, 201].includes(aOnA.status), `User A on own WH A failed: ${aOnA.status}`);
        if (aOnA.data?.data?.Id || aOnA.data?.Id) createdIds.stockAdjustments.push(aOnA.data?.data?.Id || aOnA.data?.Id);

        // User B denied on WH A (403), allowed on WH B (201); User A cannot transfer A -> B (403 on ToWarehouseId)
        const bOnA = await apiReq('/api/stock-adjustments', {
          method: 'POST',
          token: tokB,
          body: { WarehouseId: whAId, AdjustmentType: 'Found', CompanyId: companyId, items: [{ ProductId: prodId, Quantity: 5 }] },
        });
        assert.equal(bOnA.status, 403, `User B on WH A must return 403, got ${bOnA.status}`);

        const aTransferToB = await apiReq('/api/stock-transfers', {
          method: 'POST',
          token: tokA,
          body: { FromWarehouseId: whAId, ToWarehouseId: whBId, CompanyId: companyId, items: [{ ProductId: prodId, Quantity: 2 }] },
        });
        assert.equal(aTransferToB.status, 403, `Transfer to unauthorized ToWarehouseId must return 403, got ${aTransferToB.status}`);

        // Live HTTP branch + warehouse scope router verification
        const branchApp = express();
        branchApp.use(express.json());
        branchApp.post('/scoped-op', verifyAccessToken, requireBranchScope('BranchId'), requireWarehouseScope('WarehouseId'), (_req, res) => {
          res.json({ ok: true });
        });
        const srv = await new Promise((resolve) => {
          const l = branchApp.listen(0, '127.0.0.1', () => resolve(l));
        });
        try {
          const port = srv.address().port;
          const callScoped = (token, body) =>
            fetch(`http://127.0.0.1:${port}/scoped-op`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify(body),
            });
          assert.equal((await callScoped(tokA, { BranchId: 102, WarehouseId: whAId })).status, 403);
          assert.equal((await callScoped(tokA, { BranchId: 101, WarehouseId: whAId })).status, 200);
          assert.equal((await callScoped(tokB, { BranchId: 102, WarehouseId: whBId })).status, 200);
        } finally {
          srv.close();
        }
      } finally {
        await apiReq(`/api/users/${users.manager.UserId}/permissions`, { method: 'DELETE', token: tokens.superadmin });
      }
    });

    test('Full Forgot-Password -> Reset-Password & Email Verification token lifecycle E2E', async () => {
      const tmpEmail = `verify.reset.${uniq}@example.com`;
      const hash = await bcrypt.hash(TEST_PASS, 10);
      const uRes = await appPool.query(
        `INSERT INTO "Users" ("Name", "Email", "Password", "RoleId", "CompanyId", "IsActive", "IsDeleted", "IsDelete", "EmailVerified", "Status")
         VALUES ($1, $2, $3, $4, $5, TRUE, FALSE, FALSE, FALSE, 'pending_verification')
         RETURNING "UserId"`,
        [`VerifyReset ${uniq}`, tmpEmail, hash, users.employee.RoleId, companyId]
      );
      const tmpUserId = uRes.rows[0].UserId;

      try {
        // 1. Trigger resend-verification -> read token from DB -> verify-email -> confirm EmailVerified=true
        const resendRes = await apiReq('/api/auth/resend-verification', {
          method: 'POST',
          body: { email: tmpEmail },
        });
        assert.equal(resendRes.status, 200);

        const verTokenRes = await appPool.query(
          `SELECT "VerificationToken" FROM "Users" WHERE "UserId" = $1`,
          [tmpUserId]
        );
        const verToken = verTokenRes.rows[0]?.VerificationToken;
        assert.ok(verToken, 'VerificationToken must be persisted in Users table');

        const verifyRes = await apiReq(`/api/auth/verify-email?token=${encodeURIComponent(verToken)}`);
        assert.equal(verifyRes.status, 200, `Email verification failed: ${JSON.stringify(verifyRes.data)}`);

        const verifiedUser = await appPool.query(
          `SELECT "EmailVerified", "Status" FROM "Users" WHERE "UserId" = $1`,
          [tmpUserId]
        );
        assert.equal(verifiedUser.rows[0].EmailVerified, true);
        assert.equal(verifiedUser.rows[0].Status, 'active');

        // 2. Trigger forgot-password -> read token from DB (and verify non-leak in API response) -> reset-password -> login with new password
        const fpRes = await apiReq('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: tmpEmail },
        });
        assert.equal(fpRes.status, 200);
        assert.equal(fpRes.data.resetUrl, undefined, 'Reset link must never leak in API response');

        const rstTokenRes = await appPool.query(
          `SELECT "ResetPasswordToken" FROM "Users" WHERE "UserId" = $1`,
          [tmpUserId]
        );
        const resetToken = rstTokenRes.rows[0]?.ResetPasswordToken;
        assert.ok(resetToken, 'ResetPasswordToken must be persisted in Users table');

        const newPass = `ResetPass@${uniq}!`;
        const rstRes = await apiReq('/api/auth/reset-password', {
          method: 'POST',
          body: { token: resetToken, password: newPass, confirmPassword: newPass },
        });
        assert.equal(rstRes.status, 200, `Password reset failed: ${JSON.stringify(rstRes.data)}`);

        const newLogin = await apiReq('/api/users/login', {
          method: 'POST',
          body: { Email: tmpEmail, Password: newPass },
        });
        assert.equal(newLogin.status, 200, 'Login with newly reset password must succeed');
      } finally {
        await appPool.query(`DELETE FROM "PasswordResets" WHERE "UserId" = $1`, [tmpUserId]).catch(() => {});
        await appPool.query(`DELETE FROM "AuthAuditLogs" WHERE "UserId" = $1`, [tmpUserId]).catch(() => {});
        await appPool.query(`DELETE FROM "refresh_tokens" WHERE "UserId" = $1`, [tmpUserId]).catch(() => {});
        await appPool.query(`DELETE FROM "Users" WHERE "UserId" = $1`, [tmpUserId]).catch(() => {});
      }
    });
  });
});
