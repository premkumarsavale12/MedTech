import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTenantDatabaseName } from '../config/db.js';

test('tenant database names are unique and MongoDB-safe', () => {
  const first = generateTenantDatabaseName('Shree Ganeshay');
  const second = generateTenantDatabaseName('Shree Ganeshay');

  assert.match(first, /^shree_ganeshay_[0-9a-f]{6}$/);
  assert.match(second, /^shree_ganeshay_[0-9a-f]{6}$/);
  assert.notEqual(first, second);
});
