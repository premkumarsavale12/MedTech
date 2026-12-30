import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getGstPortalStatus,
  requestEInvoice,
  requestEWayBill,
  requestCancelEInvoice,
  requestCancelEWayBill
} from '../services/gstPortalService.js';
import { ApiError } from '../utils/apiError.js';

test('gstPortalService defaults to local mode', () => {
  delete process.env.GST_PORTAL_MODE;
  const status = getGstPortalStatus();
  assert.equal(status.mode, 'local');
});

test('requestEInvoice generates deterministic local IRN and QR', async () => {
  process.env.GST_PORTAL_MODE = 'local';
  const sale = {
    _id: 'sale123',
    invoiceNumber: 'INV-1001',
    invoiceDate: new Date('2026-12-30T00:00:00.000Z'),
    grandTotal: 1250
  };
  const result = await requestEInvoice({
    sale,
    business: { gstin: '27AAAAA0000A1Z5' },
    baseUrl: 'http://localhost:5173'
  });
  assert.equal(result.mode, 'local');
  assert.equal(result.irn.length, 64);
  assert.ok(result.ackNo);
  assert.ok(result.signedQRCode.includes('INV-1001'));
});

test('requestEWayBill generates local EWB number and validity', async () => {
  process.env.GST_PORTAL_MODE = 'local';
  const result = await requestEWayBill({
    sale: { invoiceNumber: 'INV-1001', grandTotal: 55000 },
    vehicleNumber: 'MH-12-AB-1234',
    distanceKm: 450
  });
  assert.equal(result.mode, 'local');
  assert.ok(result.ewayBillNo.startsWith('EWB'));
  assert.ok(result.validUntil instanceof Date);
});

test('live mode rejects clearly when portal credentials are missing', async () => {
  process.env.GST_PORTAL_MODE = 'live';
  delete process.env.GST_PORTAL_BASE_URL;
  delete process.env.GST_PORTAL_CLIENT_ID;
  delete process.env.GST_PORTAL_CLIENT_SECRET;

  await assert.rejects(
    () => requestEInvoice({
      sale: { _id: '1', invoiceNumber: 'INV-1', invoiceDate: new Date(), grandTotal: 100 },
      business: {},
      baseUrl: 'http://localhost:5173'
    }),
    (err) => err instanceof ApiError && err.statusCode === 503
  );

  await assert.rejects(
    () => requestCancelEInvoice({ sale: { irn: 'abc' } }),
    (err) => err instanceof ApiError && err.statusCode === 503
  );

  await assert.rejects(
    () => requestCancelEWayBill({ sale: { ewayBillNo: 'EWB123' } }),
    (err) => err instanceof ApiError && err.statusCode === 503
  );

  delete process.env.GST_PORTAL_MODE;
});
