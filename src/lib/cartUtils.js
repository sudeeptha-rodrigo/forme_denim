/**
 * FORME DENIM — Cart Persistence & Revalidation Utilities
 * File: src/lib/cartUtils.js
 *
 * Pure helpers for:
 * - Environment-isolated localStorage cart keys
 * - Safe schema/UUID validation of restored cart items
 * - Pure, StrictMode-safe cart revalidation state transitions
 */

export const LEGACY_CART_STORAGE_KEY = 'forme_denim_cart_v1';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Derives an environment-isolated localStorage key so carts from mock mode,
 * local Supabase, and remote Supabase projects never collide.
 */
export function getCartStorageKey({ isSupabaseConfigured, supabaseUrl, isMockModeEnabled }) {
  if (isSupabaseConfigured && typeof supabaseUrl === 'string' && supabaseUrl.trim()) {
    try {
      const parsed = new URL(supabaseUrl.trim());
      const hostSlug = parsed.host.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
      return `${LEGACY_CART_STORAGE_KEY}_sb_${hostSlug}`;
    } catch {
      const fallbackSlug = supabaseUrl.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
      return `${LEGACY_CART_STORAGE_KEY}_sb_${fallbackSlug}`;
    }
  }

  if (isMockModeEnabled) {
    return `${LEGACY_CART_STORAGE_KEY}_mock`;
  }

  return `${LEGACY_CART_STORAGE_KEY}_unconfigured`;
}

/**
 * Validates and sanitizes an array of persisted cart items.
 * Rejects malformed entries, non-positive quantities, negative/NaN prices,
 * and (when requireUuid is true) synthetic non-UUID mock IDs.
 */
export function sanitizeCartItems(rawItems, { requireUuid = false } = {}) {
  if (!Array.isArray(rawItems)) return [];

  const sanitized = [];
  const ids = new Set();
  for (const item of rawItems) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    if (typeof item.variantId !== 'string' || !item.variantId.trim()) continue;
    if (requireUuid && !isValidUuid(item.variantId)) continue;
    if (typeof item.name !== 'string' || !item.name.trim()) continue;

    const qtyNum = Number(item.quantity);
    if (!Number.isFinite(qtyNum) || qtyNum < 1) continue;
    const quantity = Math.floor(qtyNum);

    const priceNum = Number(item.price);
    if (!Number.isFinite(priceNum) || priceNum < 0) continue;

    let stockQuantity;
    if (item.stockQuantity !== undefined && item.stockQuantity !== null) {
      const stockNum = Number(item.stockQuantity);
      if (!Number.isFinite(stockNum) || stockNum < 0) continue;
      stockQuantity = Math.floor(stockNum);
    }

    if (ids.has(item.variantId.trim())) continue;
    ids.add(item.variantId.trim());
    const text = (value) => typeof value === 'string' ? value.trim() : '';
    const size = Number.isFinite(item.size) ? String(item.size) : text(item.size);
    const image = text(item.image);
    const safeImage = /^(?:https?:\/\/|\/(?![\/\\]))/i.test(image);
    sanitized.push({
      productId: text(item.productId),
      name: item.name.trim(),
      size: size || 'Unknown',
      image: safeImage ? image : '/images/hero-campaign.jpg',
      fit: text(item.fit),
      sku: text(item.sku),
      currency: text(item.currency) || 'LKR',
      isUnavailable: item.isUnavailable === true,
      unavailableReason: text(item.unavailableReason) || null,
      variantId: item.variantId.trim(),
      quantity,
      price: priceNum,
      ...(stockQuantity !== undefined ? { stockQuantity } : {}),
    });
  }

  return sanitized;
}

/**
 * Safely removes the legacy unscoped cart key if present.
 */
export function clearLegacyCartStorage(storage) {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    if (storage.getItem(LEGACY_CART_STORAGE_KEY) !== null) {
      storage.removeItem(LEGACY_CART_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

// A pending migration belongs to its first environment, even if the scoped write fails.
const migrationOwnerKey = LEGACY_CART_STORAGE_KEY + '_migration_owner';

function finishMigration(storage, storageKey) {
  const owner = storage.getItem(migrationOwnerKey);
  if (owner && owner !== storageKey) return;
  storage.removeItem(LEGACY_CART_STORAGE_KEY);
  storage.removeItem(migrationOwnerKey);
}

export function persistCart(storage, storageKey, items) {
  try {
    storage.setItem(storageKey, JSON.stringify(items));
  } catch (error) {
    if (items.length) throw error;
    // Removing needs no extra quota. Remove any recovery copy before the scoped cart.
    finishMigration(storage, storageKey);
    storage.removeItem(storageKey);
    return;
  }
  finishMigration(storage, storageKey);
}

export function loadAndMigrateCart(storage, { storageKey, requireUuid = false } = {}) {
  if (!storage || !storageKey) return [];
  try {
    const scoped = storage.getItem(storageKey);
    if (scoped !== null) {
      const items = sanitizeCartItems(JSON.parse(scoped), { requireUuid });
      try { finishMigration(storage, storageKey); } catch { /* Scoped data is authoritative. */ }
      return items;
    }
    const legacy = storage.getItem(LEGACY_CART_STORAGE_KEY);
    if (legacy === null) return [];
    const owner = storage.getItem(migrationOwnerKey);
    if (owner && owner !== storageKey) return [];
    if (!owner) storage.setItem(migrationOwnerKey, storageKey);
    let items = [];
    try { items = sanitizeCartItems(JSON.parse(legacy), { requireUuid }); } catch { /* Invalid legacy JSON. */ }
    try {
      storage.setItem(storageKey, JSON.stringify(items));
      finishMigration(storage, storageKey);
    } catch { /* Retry from the owned recovery copy on the next load. */ }
    return items;
  } catch {
    return [];
  }
}

export function incrementBagLine(item) {
  if (item.isUnavailable || item.quantity >= item.stockQuantity) return item;
  return { ...item, quantity: item.quantity + 1 };
}

/**
 * Pure revalidation reducer: applies live Supabase variant results to the current
 * cart without mutating inputs or producing side effects.
 *
 * Items NOT present in `requestedIds` (e.g. added while this request was in flight)
 * are preserved untouched so they are never falsely marked unavailable.
 */
export function applyRevalidationResults(currentItems, results, requestedIds) {
  const resultById = {};
  for (const r of results || []) {
    resultById[r.variantId] = r;
  }

  let priceChangeCount = 0;
  let stockAdjustCount = 0;
  let unavailableCount = 0;

  const nextItems = (currentItems || []).map((item) => {
    if (requestedIds && !requestedIds.has(item.variantId)) {
      return item;
    }

    const result = resultById[item.variantId];

    if (!result) {
      unavailableCount += 1;
      return { ...item, isUnavailable: true, unavailableReason: 'unavailable' };
    }

    if (!result.isAvailable) {
      unavailableCount += 1;
      return {
        ...item,
        isUnavailable: true,
        unavailableReason: result.unavailableReason,
        stockQuantity: 0,
      };
    }

    const next = { ...item, isUnavailable: false, unavailableReason: null };

    if (result.currency) {
      next.currency = result.currency;
    }

    if (result.currentPrice !== null && result.currentPrice !== item.price) {
      priceChangeCount += 1;
      next.price = result.currentPrice;
    }

    const liveStock = result.currentStock;
    next.stockQuantity = liveStock;

    if (item.quantity > liveStock) {
      stockAdjustCount += 1;
      next.quantity = liveStock;
    }

    return next;
  });

  return {
    nextItems,
    priceChangeCount,
    stockAdjustCount,
    unavailableCount,
  };
}
