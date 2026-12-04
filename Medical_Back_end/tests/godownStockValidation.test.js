import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validateObjectId, validateQuantity } from '../utils/godownStockValidation.js';

test('quantity validation accepts positive finite quantities', () => {
  assert.equal(validateQuantity('2.5'), 2.5);
});

test('quantity validation rejects zero, negative, and non-finite quantities', () => {
  for (const value of [0, -1, '', 'not-a-number', Infinity]) {
    assert.throws(() => validateQuantity(value), { statusCode: 400 });
  }
});

test('object id validation rejects malformed identifiers and accepts Mongo ids', () => {
  const id = new mongoose.Types.ObjectId().toString();
  assert.equal(validateObjectId(id, 'product ID'), id);
  assert.throws(() => validateObjectId('not-an-id', 'product ID'), { statusCode: 400 });
});
