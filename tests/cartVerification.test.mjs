import test from 'node:test';
import assert from 'node:assert/strict';
import { createVerificationQueue } from '../src/lib/verificationQueue.js';
import { applyRevalidationResults, incrementBagLine, sanitizeCartItems, loadAndMigrateCart, persistCart, LEGACY_CART_STORAGE_KEY } from '../src/lib/cartUtils.js';

const saved = { variantId: 'jeans-30', name: ' Jeans ', size: 30, quantity: 2, price: 100, stockQuantity: 8 };

test('queued verification runs after failure, coalesces retries and clears busy after recovery', async () => {
  const busy = [];
  const errors = [];
  let calls = 0;
  let rejectFirst;
  const first = new Promise((_, reject) => { rejectFirst = reject; });
  const verify = createVerificationQueue(async () => {
    calls++;
    if (calls === 1) await first;
  }, (value) => busy.push(value), (error) => errors.push(error.message));
  const drained = verify();
  verify();
  verify();
  assert.equal(calls, 1);
  rejectFirst(new Error('Offline'));
  await drained;
  assert.equal(calls, 2);
  assert.deepEqual(errors, ['Offline']);
  assert.deepEqual(busy, [true, false]);
  await verify();
  assert.equal(calls, 3);
});

test('queued verification also runs after success and uses the latest snapshot', async () => {
  const snapshots = [];
  let release;
  const first = new Promise((resolve) => { release = resolve; });
  let revision = 1;
  const run = createVerificationQueue(async () => {
    snapshots.push(revision);
    await first;
  }, () => {}, assert.fail);
  const drained = run();
  revision = 2;
  run();
  revision = 3;
  run();
  release();
  await drained;
  assert.deepEqual(snapshots, [1, 3]);
});

test('repeated additions preserve verified price, currency, reduced stock and restocking decisions', () => {
  function checked(item, stock, price) {
    return applyRevalidationResults([item], [{
      variantId: item.variantId, currentStock: stock, currentPrice: price,
      currency: 'LKR', isAvailable: stock > 0, unavailableReason: stock ? null : 'oos',
    }], new Set([item.variantId])).nextItems[0];
  }
  const verified = checked(saved, 3, 120);
  const added = incrementBagLine(verified);
  assert.deepEqual(added, { ...verified, quantity: 3, currency: 'LKR', price: 120, stockQuantity: 3 });
  assert.equal(incrementBagLine(added), added);
  const reduced = checked(added, 1, 125);
  assert.equal(reduced.quantity, 1);
  const unavailable = checked(reduced, 0, 125);
  assert.equal(incrementBagLine(unavailable), unavailable);
  const restocked = checked(unavailable, 4, 130);
  assert.equal(incrementBagLine(restocked).quantity, 2);
  assert.equal(incrementBagLine(restocked).price, 130);
});

test('saved display fields are normalized and duplicate or malformed records are discarded', () => {
  const [line, ...rest] = sanitizeCartItems([
    { ...saved, fit: {}, image: 'javascript:void(0)', currency: [], size: 30 },
    saved, { ...saved, variantId: 'other', name: {} },
  ]);
  assert.deepEqual(rest, []);
  assert.deepEqual([line.name, line.size, line.fit, line.currency, line.image],
    ['Jeans', '30', '', 'LKR', '/images/hero-campaign.jpg']);
  assert.equal(sanitizeCartItems([{ ...saved, size: {} }])[0].size, 'Unknown');
});

test('quota failure retains migration recovery for its environment and clearing cannot restore it', () => {
  const entries = new Map([[LEGACY_CART_STORAGE_KEY, JSON.stringify([saved])]]);
  let full = true;
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    removeItem: (key) => entries.delete(key),
    setItem(key, value) {
      if (full && key === 'scope-a') throw new Error('Quota exhausted');
      entries.set(key, value);
    },
  };
  const load = (storageKey) => loadAndMigrateCart(storage, { storageKey });
  assert.equal(load('scope-a').length, 1);
  assert.ok(entries.has(LEGACY_CART_STORAGE_KEY));
  assert.deepEqual(load('scope-b'), []);
  persistCart(storage, 'scope-b', []);
  assert.ok(entries.has(LEGACY_CART_STORAGE_KEY));
  full = false;
  assert.equal(load('scope-a').length, 1);
  assert.equal(entries.has(LEGACY_CART_STORAGE_KEY), false);
  full = true;
  persistCart(storage, 'scope-a', []);
  assert.deepEqual(load('scope-a'), []);
});
