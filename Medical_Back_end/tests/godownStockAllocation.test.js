import test from 'node:test';
import assert from 'node:assert/strict';
import { planGodownAllocations, validateStockChange } from '../utils/godownStockValidation.js';
import { applyGodownStockChanges, restoreGodownStock } from '../services/godownStockService.js';

test('outgoing stock plans consume godowns in the supplied preference order', () => {
  const plan = planGodownAllocations(7, [
    { godownId: 'preferred', available: 2 },
    { godownId: 'secondary', available: 4 },
    { godownId: 'last', available: 5 }
  ]);
  assert.deepEqual(plan, [
    { godownId: 'preferred', quantity: 2 },
    { godownId: 'secondary', quantity: 4 },
    { godownId: 'last', quantity: 1 }
  ]);
});

test('allocation planning rejects shortages and empty-location stock', () => {
  assert.throws(
    () => planGodownAllocations(3, [{ godownId: 'only', available: 2 }]),
    { statusCode: 400 }
  );
  assert.throws(() => planGodownAllocations(0.0000000001, []), { statusCode: 400 });
});

test('stock deltas must be finite, non-zero, and agree with movement direction', () => {
  assert.equal(validateStockChange(-2, 'SALE'), -2);
  assert.equal(validateStockChange(1.5, 'PURCHASE'), 1.5);
  for (const [quantity, type] of [[0, 'SALE'], [Infinity, 'PURCHASE'], [1, 'SALE'], [-1, 'PURCHASE']]) {
    assert.throws(() => validateStockChange(quantity, type), { statusCode: 400 });
  }
});

test('grouped changes and reversals require the caller transaction session', async () => {
  await assert.rejects(() => applyGodownStockChanges({ changes: [] }), { statusCode: 400 });
  await assert.rejects(() => restoreGodownStock({ quantity: 1 }), { statusCode: 400 });
});
