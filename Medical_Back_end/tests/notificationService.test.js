import test from 'node:test';
import assert from 'node:assert/strict';
import { collectDailyAlertCandidates } from '../services/notificationService.js';

test('daily notifications cover expiring stock and overdue customer and supplier balances', () => {
  const now = new Date('2026-12-04T10:00:00.000Z');
  const { candidates } = collectDailyAlertCandidates({
    now,
    products: [{ _id: 'product-1', name: 'Medicine', sku: 'MED-1', expiryDate: '2026-12-20' }],
    sales: [{ _id: 'sale-1', invoiceNumber: 'INV-1', amountDue: 250 }],
    suppliers: [{ _id: 'supplier-1', name: 'Supplier', outstandingBalance: 500 }],
  });

  assert.deepEqual(candidates.map(({ type }) => type), ['expiry', 'receivable', 'supplier_payment']);
  assert.match(candidates[0].message, /Medicine/);
  assert.match(candidates[1].message, /250\.00/);
  assert.match(candidates[2].message, /500\.00/);
});

test('the same alert keeps its notification key on later days', () => {
  const product = { _id: 'product-1', name: 'Medicine', sku: 'MED-1', expiryDate: '2026-12-20' };
  const firstDay = collectDailyAlertCandidates({
    products: [product],
    sales: [],
    suppliers: [],
    now: new Date('2026-12-04T10:00:00.000Z'),
  });
  const nextDay = collectDailyAlertCandidates({
    products: [product],
    sales: [],
    suppliers: [],
    now: new Date('2026-12-05T10:00:00.000Z'),
  });

  assert.equal(firstDay.candidates[0].notificationKey, nextDay.candidates[0].notificationKey);
});

test('daily notifications omit products without expiry dates', () => {
  const { candidates } = collectDailyAlertCandidates({
    products: [{ _id: 'product-1', name: 'Medicine', sku: 'MED-1' }],
    sales: [],
    suppliers: [],
    now: new Date('2026-12-04T10:00:00.000Z'),
  });

  assert.deepEqual(candidates, []);
});
