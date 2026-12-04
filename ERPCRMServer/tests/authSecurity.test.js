'use strict';

const assert = require('node:assert/strict');
const { after, beforeEach, test } = require('node:test');
const bcrypt = require('bcryptjs');
const express = require('express');

process.env.ACCESS_TOKEN_SECRET = 'local-auth-security-test-access-secret';
process.env.REFRESH_TOKEN_SECRET = 'local-auth-security-test-refresh-secret';
process.env.REQUIRE_EMAIL_VERIFICATION = 'false';

const { appPool } = require('../config/db');
const originalQuery = appPool.query;
let dbUser = null;
let dbQueries = [];

appPool.query = async (query, params) => {
  dbQueries.push({ query, params });
  if (query.includes('FROM "Users" u')) {
    return { rows: dbUser ? [dbUser] : [] };
  }
  if (query.includes('UPDATE "Users"')) {
    return { rows: [] };
  }
  if (query.includes('INSERT INTO refresh_tokens')) {
    return { rows: [] };
  }
  throw new Error(`Unexpected database query in isolated auth test: ${query}`);
};

const { loginUser } = require('../controllers/UserApis/userController');
const loginHistoryService = require('../services/loginHistoryService');
const auditLogService = require('../services/auditLogService');
loginHistoryService.logLoginAttempt = async () => {};
auditLogService.logAuthEvent = async () => {};

const tokenUtils = require('../utils/tokenUtils');
tokenUtils.generateTokens = async () => ({
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
});
const { login } = require('../controllers/auth/authController');

const previousNodeEnv = process.env.NODE_ENV;
process.env.NODE_ENV = 'production';
const userRoutes = require('../routes/User/userRoutes');
if (previousNodeEnv === undefined) {
  delete process.env.NODE_ENV;
} else {
  process.env.NODE_ENV = previousNodeEnv;
}

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const validUser = async (overrides = {}) => ({
  UserId: 90001,
  Name: 'Private Login Test User',
  Email: 'login@example.test',
  Password: await bcrypt.hash('LocalTest!Password123', 4),
  RoleId: 4,
  RoleName: 'employee',
  CompanyId: 90001,
  IsActive: true,
  IsDeleted: false,
  IsDelete: false,
  Status: 'active',
  ...overrides,
});

beforeEach(() => {
  dbUser = null;
  dbQueries = [];
});

after(() => {
  appPool.query = originalQuery;
});

test('rejects missing credentials before querying the database', async () => {
  const res = makeResponse();
  await loginUser({ body: null }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(dbQueries.length, 0);
});

test('uses a case-insensitive lookup and filters inactive or deleted accounts', async () => {
  dbUser = await validUser({ IsActive: false });
  const res = makeResponse();

  await loginUser({ body: { email: 'LOGIN@example.test', password: 'LocalTest!Password123' } }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'Invalid credentials');
  assert.match(dbQueries[0].query, /LOWER\(u\."Email"\) = \$1/);
  assert.match(dbQueries[0].query, /COALESCE\(u\."IsDeleted", FALSE\) = FALSE/);
  assert.match(dbQueries[0].query, /COALESCE\(u\."IsDelete", FALSE\) = FALSE/);
  assert.match(dbQueries[0].query, /COALESCE\(u\."IsActive", FALSE\) = TRUE/);
});

test('returns the same generic failure for unknown users and incorrect passwords', async () => {
  const unknownUserResponse = makeResponse();
  await loginUser({ body: { email: 'missing@example.test', password: 'LocalTest!Password123' } }, unknownUserResponse);

  dbUser = await validUser();
  const wrongPasswordResponse = makeResponse();
  await loginUser({ body: { email: 'login@example.test', password: 'WrongPassword!123' } }, wrongPasswordResponse);

  assert.equal(unknownUserResponse.statusCode, 401);
  assert.equal(wrongPasswordResponse.statusCode, 401);
  assert.deepEqual(unknownUserResponse.body, wrongPasswordResponse.body);
});

test('does not issue tokens for a suspended account or expose the stored password on success', async () => {
  dbUser = await validUser({ Status: 'suspended' });
  const suspendedResponse = makeResponse();
  await loginUser({ body: { email: 'login@example.test', password: 'LocalTest!Password123' } }, suspendedResponse);
  assert.equal(suspendedResponse.statusCode, 401);
  assert.equal(dbQueries.some(({ query }) => query.includes('INSERT INTO refresh_tokens')), false);

  dbUser = await validUser();
  dbQueries = [];
  const successResponse = makeResponse();
  await loginUser({ body: { email: 'login@example.test', password: 'LocalTest!Password123' } }, successResponse);

  assert.equal(successResponse.statusCode, 200);
  assert.equal(typeof successResponse.body.accessToken, 'string');
  assert.equal(Object.hasOwn(successResponse.body.user, 'Password'), false);
});

test('primary login uses the same generic response for unknown, bad-password, locked, and inactive accounts', async () => {
  const request = (email, password) => ({
    body: { email, password },
    headers: {},
    ip: '127.0.0.1',
  });

  const unknown = makeResponse();
  await login(request('missing@example.test', 'LocalTest!Password123'), unknown);

  dbUser = await validUser();
  const badPassword = makeResponse();
  await login(request('login@example.test', 'WrongPassword!123'), badPassword);

  dbUser = await validUser({ LockedUntil: new Date(Date.now() + 60_000) });
  const locked = makeResponse();
  await login(request('login@example.test', 'LocalTest!Password123'), locked);

  dbUser = await validUser({ IsActive: false, Status: 'inactive' });
  const inactive = makeResponse();
  await login(request('login@example.test', 'LocalTest!Password123'), inactive);

  for (const response of [unknown, badPassword, locked, inactive]) {
    assert.equal(response.statusCode, 401);
    assert.deepEqual(response.body, { message: 'Invalid email or password' });
  }
});

test('legacy user login is rate-limited in production', async () => {
  const app = express();
  app.use(express.json());
  app.use('/users', userRoutes);

  const server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });

  try {
    const address = server.address();
    const statuses = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await fetch(`http://127.0.0.1:${address.port}/users/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      statuses.push(response.status);
    }

    assert.deepEqual(statuses, [400, 400, 400, 400, 400, 429]);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
