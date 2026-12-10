import test from 'node:test';
import assert from 'node:assert/strict';
import { getBagUpdateMessages } from '../src/lib/bagFeedback.js';

test('bag feedback reports simultaneous price and quantity changes', () => {
  const messages = getBagUpdateMessages({ priceChangeCount: 2, stockAdjustCount: 1 });

  assert.deepEqual(messages, {
    price: 'Prices have changed for 2 items in your bag.',
    stock: 'We adjusted the quantity of one item based on availability.',
  });
});

test('bag feedback stays quiet on unchanged prices and quantities', () => {
  assert.deepEqual(getBagUpdateMessages({ priceChangeCount: 0, stockAdjustCount: 0 }), {});
});

test('bag feedback handles a single price change and multiple quantity adjustments', () => {
  const messages = getBagUpdateMessages({ priceChangeCount: 1, stockAdjustCount: 3 });

  assert.deepEqual(messages, {
    price: 'The price of one item in your bag has changed.',
    stock: 'We adjusted quantities for 3 items based on availability.',
  });
});
