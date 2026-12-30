import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyRole } from '../middlewares/roleMiddleware.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

test('verifyRole rejects unauthenticated requests with 401', () => {
  const middleware = verifyRole('admin');
  let capturedError = null;
  middleware({}, {}, (err) => {
    capturedError = err;
  });
  assert.ok(capturedError instanceof ApiError);
  assert.equal(capturedError.statusCode, 401);
});

test('verifyRole rejects unauthorized roles with 403', () => {
  const middleware = verifyRole('admin', 'superAdmin');
  let capturedError = null;
  middleware({ user: { role: 'cashier' } }, {}, (err) => {
    capturedError = err;
  });
  assert.ok(capturedError instanceof ApiError);
  assert.equal(capturedError.statusCode, 403);
});

test('verifyRole allows matching roles', () => {
  const middleware = verifyRole('admin', 'manager', 'accountant');
  let called = false;
  let capturedError = null;
  middleware({ user: { role: 'accountant' } }, {}, (err) => {
    called = true;
    capturedError = err || null;
  });
  assert.equal(called, true);
  assert.equal(capturedError, null);
});

test('ApiResponse sets success flag from statusCode', () => {
  const ok = new ApiResponse(200, { count: 3 }, 'OK');
  assert.equal(ok.success, true);
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(ok.data, { count: 3 });

  const fail = new ApiResponse(400, null, 'Bad request');
  assert.equal(fail.success, false);
});

test('logAudit returns safely when required fields are missing', async () => {
  await assert.doesNotReject(() => logAudit({}));
  await assert.doesNotReject(() => logAudit({ businessId: null, action: 'TEST', module: 'Unit' }));
});
