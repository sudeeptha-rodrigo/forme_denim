import test from 'node:test';
import assert from 'node:assert/strict';
import { isSecretSupabaseKey, validateViteEnvCredentials } from '../src/lib/credentialGuard.js';
import {
  LEGACY_CART_STORAGE_KEY,
  getCartStorageKey,
  sanitizeCartItems,
  loadAndMigrateCart,
  clearLegacyCartStorage,
  applyRevalidationResults,
  isValidUuid,
} from '../src/lib/cartUtils.js';

function makeDummyJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.dummy_signature`;
}

// ============================================================================
// 1. Credential Security Guard Tests (Synthetic Dummy Credentials Only)
// ============================================================================

test('accepts legitimate public publishable and legacy anon keys', () => {
  const dummyPublishable = 'sb_publishable_dummy_public_key_12345';
  const dummyAnonJwt = makeDummyJwt({ role: 'anon', iss: 'supabase' });

  assert.equal(isSecretSupabaseKey(dummyPublishable), false);
  assert.equal(isSecretSupabaseKey(dummyAnonJwt), false);

  assert.doesNotThrow(() => {
    validateViteEnvCredentials({
      VITE_SUPABASE_URL: 'https://example-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: dummyPublishable,
      VITE_ENABLE_MOCK_DATA: 'false',
    });
  });

  assert.doesNotThrow(() => {
    validateViteEnvCredentials({
      VITE_SUPABASE_URL: 'https://example-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: dummyAnonJwt,
    });
  });
});

test('rejects modern sb_secret_ keys across all VITE_* variables without leaking value', () => {
  const dummySecret = 'sb_secret_dummy_value_should_never_leak';
  assert.equal(isSecretSupabaseKey(dummySecret), true);

  assert.throws(
    () =>
      validateViteEnvCredentials({
        VITE_SUPABASE_URL: 'https://example-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: dummySecret,
      }),
    (err) => {
      assert.match(err.message, /SECURITY FATAL/);
      assert.equal(err.message.includes(dummySecret), false);
      return true;
    }
  );

  assert.throws(
    () =>
      validateViteEnvCredentials({
        VITE_CUSTOM_TOKEN: dummySecret,
      }),
    /SECURITY FATAL/
  );
});

test('rejects legacy service_role JWTs across all VITE_* variables without leaking value', () => {
  const dummyServiceJwt = makeDummyJwt({ role: 'service_role', iss: 'supabase' });
  assert.equal(isSecretSupabaseKey(dummyServiceJwt), true);

  assert.throws(
    () =>
      validateViteEnvCredentials({
        VITE_SUPABASE_ANON_KEY: dummyServiceJwt,
      }),
    (err) => {
      assert.match(err.message, /SECURITY FATAL/);
      assert.equal(err.message.includes(dummyServiceJwt), false);
      return true;
    }
  );

  assert.throws(
    () =>
      validateViteEnvCredentials({
        VITE_BACKUP_TOKEN: dummyServiceJwt,
      }),
    /SECURITY FATAL/
  );
});

test('rejects suspicious secret-bearing VITE_* variable names', () => {
  for (const badVar of [
    'VITE_SUPABASE_SERVICE_ROLE_KEY',
    'VITE_SERVICE_KEY',
    'VITE_MERCHANT_SECRET',
    'VITE_PRIVATE_KEY',
    'VITE_SB_SECRET',
  ]) {
    assert.throws(
      () => validateViteEnvCredentials({ [badVar]: 'dummy_val' }),
      /SECURITY FATAL/,
      `Expected ${badVar} to be rejected`
    );
  }
});

// ============================================================================
// 2. Cart Persistence & Isolation Tests
// ============================================================================

test('isolates localStorage cart keys by Supabase project and mock environment', () => {
  const localKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'http://127.0.0.1:54321',
    isMockModeEnabled: false,
  });
  const cloudKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'https://demo-project.supabase.co',
    isMockModeEnabled: false,
  });
  const mockKey = getCartStorageKey({
    isSupabaseConfigured: false,
    supabaseUrl: null,
    isMockModeEnabled: true,
  });

  assert.notEqual(localKey, cloudKey);
  assert.notEqual(localKey, mockKey);
  assert.notEqual(cloudKey, mockKey);
  assert.ok(mockKey.endsWith('_mock'));
});

test('sanitizes saved cart items and filters non-UUIDs when requireUuid is true', () => {
  const validUuid = '11111111-2222-3333-4444-555555555555';
  assert.equal(isValidUuid(validUuid), true);
  assert.equal(isValidUuid('product-01-30'), false);

  const dirty = [
    { variantId: validUuid, name: 'Selvedge Straight', quantity: 2, price: 24500, stockQuantity: 5 },
    { variantId: 'product-01-30', name: 'Mock Item', quantity: 1, price: 24500 },
    { variantId: validUuid, name: 'Zero Qty', quantity: 0, price: 1000 },
    { variantId: validUuid, name: 'NaN Price', quantity: 1, price: 'abc' },
    null,
    'invalid',
  ];

  const supabaseCart = sanitizeCartItems(dirty, { requireUuid: true });
  assert.equal(supabaseCart.length, 1);
  assert.equal(supabaseCart[0].variantId, validUuid);

  const mockCart = sanitizeCartItems(dirty, { requireUuid: false });
  assert.equal(mockCart.length, 2);
});

// ============================================================================
// 3. Cart Revalidation Concurrency & Purity Tests
// ============================================================================

test('preserves newly added items not included in an in-flight revalidation request', () => {
  const existingUuid = '11111111-2222-3333-4444-555555555555';
  const newlyAddedUuid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

  const currentItems = [
    { variantId: existingUuid, name: 'Item A', quantity: 3, price: 6500, stockQuantity: 5 },
    { variantId: newlyAddedUuid, name: 'Item B', quantity: 1, price: 9000, stockQuantity: 4 },
  ];

  const requestedIds = new Set([existingUuid]);
  const apiResults = [
    {
      variantId: existingUuid,
      currentPrice: 7000,
      currentStock: 2,
      currency: 'LKR',
      isAvailable: true,
      unavailableReason: null,
    },
  ];

  const { nextItems, priceChangeCount, stockAdjustCount, unavailableCount } =
    applyRevalidationResults(currentItems, apiResults, requestedIds);

  assert.equal(priceChangeCount, 1);
  assert.equal(stockAdjustCount, 1);
  assert.equal(unavailableCount, 0);

  // Item A updated and clamped
  assert.equal(nextItems[0].price, 7000);
  assert.equal(nextItems[0].quantity, 2);
  assert.equal(nextItems[0].isUnavailable, false);

  // Item B (added while request was in flight) is untouched and NOT marked unavailable
  assert.equal(nextItems[1].variantId, newlyAddedUuid);
  assert.equal(nextItems[1].isUnavailable, undefined);
  assert.equal(nextItems[1].price, 9000);
});

// ============================================================================
// 4. Legacy Cart Migration & Cleanup Tests
// ============================================================================

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
    has(k) {
      return store.has(k);
    },
  };
}

test('migrates compatible legacy cart once and removes legacy key immediately', () => {
  const validUuid = '11111111-2222-3333-4444-555555555555';
  const legacyItems = [
    { variantId: validUuid, name: 'Valid Garment', quantity: 1, price: 24500 },
    { variantId: 'product-01-30', name: 'Mock Garment', quantity: 1, price: 24500 },
  ];

  const storage = createMemoryStorage({
    [LEGACY_CART_STORAGE_KEY]: JSON.stringify(legacyItems),
  });

  const envAKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'https://project-a.supabase.co',
    isMockModeEnabled: false,
  });
  const envBKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'https://project-b.supabase.co',
    isMockModeEnabled: false,
  });

  // First load migrates only valid UUID items to env A and removes legacy key
  const loadedA = loadAndMigrateCart(storage, { storageKey: envAKey, requireUuid: true });
  assert.equal(loadedA.length, 1);
  assert.equal(loadedA[0].variantId, validUuid);
  assert.equal(storage.has(LEGACY_CART_STORAGE_KEY), false);

  // Switching to env B later must start clean (no contamination from cleared legacy key)
  const loadedB = loadAndMigrateCart(storage, { storageKey: envBKey, requireUuid: true });
  assert.deepEqual(loadedB, []);
});

test('does not restore legacy cart after bag is cleared in scoped storage', () => {
  const validUuid = '11111111-2222-3333-4444-555555555555';
  const scopedKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'https://project-a.supabase.co',
    isMockModeEnabled: false,
  });

  const storage = createMemoryStorage({
    [scopedKey]: JSON.stringify([]),
    [LEGACY_CART_STORAGE_KEY]: JSON.stringify([
      { variantId: validUuid, name: 'Stale Legacy Item', quantity: 2, price: 6500 },
    ]),
  });

  const loaded = loadAndMigrateCart(storage, { storageKey: scopedKey, requireUuid: true });
  assert.deepEqual(loaded, []);
  assert.equal(storage.has(LEGACY_CART_STORAGE_KEY), false);

  clearLegacyCartStorage(storage);
  assert.equal(storage.has(LEGACY_CART_STORAGE_KEY), false);
});

test('safely cleans up malformed JSON in legacy cart storage', () => {
  const scopedKey = getCartStorageKey({
    isSupabaseConfigured: true,
    supabaseUrl: 'https://project-a.supabase.co',
    isMockModeEnabled: false,
  });

  const storage = createMemoryStorage({
    [LEGACY_CART_STORAGE_KEY]: '{broken_json',
  });

  const loaded = loadAndMigrateCart(storage, { storageKey: scopedKey, requireUuid: true });
  assert.deepEqual(loaded, []);
  assert.equal(storage.has(LEGACY_CART_STORAGE_KEY), false);
});
