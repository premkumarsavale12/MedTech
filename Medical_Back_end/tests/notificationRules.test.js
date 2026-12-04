import test from 'node:test';
import assert from 'node:assert/strict';
import { getDailyAlertWindow, getDailyNotificationKey } from '../services/notificationRules.js';

test('daily alert window includes expiry horizon and overdue payment cutoff', () => {
  const now = new Date('2026-12-04T10:00:00.000Z');
  const { expiryLimit, paymentDueBefore } = getDailyAlertWindow(now);
  assert.equal(expiryLimit.toISOString(), '2027-01-03T10:00:00.000Z');
  assert.equal(paymentDueBefore.toISOString(), '2026-11-27T10:00:00.000Z');
});

test('daily notification keys are stable within the same UTC day and change the next day', () => {
  assert.equal(
    getDailyNotificationKey('expiry', 'product-1', new Date('2026-12-04T01:00:00.000Z')),
    getDailyNotificationKey('expiry', 'product-1', new Date('2026-12-04T23:59:00.000Z')),
  );
  assert.notEqual(
    getDailyNotificationKey('expiry', 'product-1', new Date('2026-12-04T23:59:00.000Z')),
    getDailyNotificationKey('expiry', 'product-1', new Date('2026-12-05T00:01:00.000Z')),
  );
});
