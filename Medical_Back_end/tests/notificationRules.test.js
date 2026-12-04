import test from 'node:test';
import assert from 'node:assert/strict';
import { getDailyAlertWindow, getNotificationKey } from '../services/notificationRules.js';

test('daily alert window includes expiry horizon and overdue payment cutoff', () => {
  const now = new Date('2026-12-04T10:00:00.000Z');
  const { expiryLimit, paymentDueBefore } = getDailyAlertWindow(now);
  assert.equal(expiryLimit.toISOString(), '2027-01-03T10:00:00.000Z');
  assert.equal(paymentDueBefore.toISOString(), '2026-11-27T10:00:00.000Z');
});

test('notification keys identify the alert type and entity', () => {
  assert.equal(getNotificationKey('expiry', 'product-1'), 'expiry:product-1');
  assert.notEqual(getNotificationKey('expiry', 'product-1'), getNotificationKey('expiry', 'product-2'));
  assert.notEqual(getNotificationKey('expiry', 'product-1'), getNotificationKey('receivable', 'product-1'));
});
