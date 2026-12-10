/**
 * FORME DENIM — Read-Only Products API Service
 * File: src/services/productsApi.js
 *
 * Provides client-side read-only queries against Supabase PostgreSQL database.
 * Strictly adheres to Row Level Security (RLS) policies:
 * - Anonymous visitors and authenticated customers can only read active catalog items (is_active = true).
 * - Filters inactive product variants explicitly (is_active = true).
 * - Enforces deterministic product image ordering (display_order ASC).
 * - Safe for browser consumption using public anon credentials.
 */

import { supabase, isSupabaseConfigured, getInitializationError } from '../lib/supabaseClient';
import { isValidUuid } from '../lib/cartUtils';

/**
 * Aesthetic metadata lookup helpers based on denim silhouette/category
 */
const CATEGORY_METADATA = {
  'wide-leg': {
    fit: 'Architectural Wide Leg',
    badge: 'EDITORIAL PICK',
    color: 'Ozone Mid-Blue',
    colorHex: '#627D98',
    fabric: '13.5oz Organic Aegean Denim',
    wash: 'Zero-Water Ozone Enzyme',
    origin: 'Biella Crafted Hardware',
  },
  'straight-fit': {
    fit: 'Heritage Straight Fit',
    badge: 'CRAFT EDITION',
    color: 'Raw Kuroki Indigo',
    colorHex: '#16233B',
    fabric: '14.5oz Japanese Selvedge',
    wash: 'Unwashed Raw Indigo',
    origin: 'Kojima, Japan Weave',
  },
  'relaxed-fit': {
    fit: 'Slouch Tapered Leg',
    badge: 'BESTSELLER',
    color: 'Vintage Stonewash',
    colorHex: '#829AB1',
    fabric: '13oz Ring-Spun Twill',
    wash: 'Pumice-Free Laser Fade',
    origin: 'Reinforced Bar-Tack Stitch',
  },
  'limited-edition': {
    fit: 'Modern Slim-Straight',
    badge: 'LIMITED RELEASE',
    color: 'Stay-Black Sulfur',
    colorHex: '#1A1A1A',
    fabric: '13.8oz Dual-Core Weave',
    wash: 'Sulfur Overdye',
    origin: 'Hand-Finished Rivets',
  },
};

/**
 * Maps a single database product record into the shape expected by frontend UI components.
 *
 * @param {Object} dbProduct Raw database product record with joined product_variants and product_images
 * @returns {Object} Normalized product entity
 */
export function mapDatabaseProduct(dbProduct) {
  if (!dbProduct) return null;

  const categoryMeta = CATEGORY_METADATA[dbProduct.category] || {
    fit: `${dbProduct.category.replace('-', ' ').toUpperCase()} FIT`,
    badge: 'ATELIER EDITION',
    color: 'Selvedge Indigo',
    colorHex: '#1e293b',
    fabric: '14oz Premium Denim',
    wash: 'Specialist Rinse',
    origin: 'Master Tailored',
  };

  // 1. Explicitly filter out inactive variants and sort by size numerically
  const activeVariants = (dbProduct.product_variants || [])
    .filter((variant) => variant.is_active === true)
    .sort((a, b) => {
      const numA = parseFloat(a.size_label);
      const numB = parseFloat(b.size_label);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return String(a.size_label).localeCompare(String(b.size_label));
    });

  // 2. Deterministically sort images by display_order ASC
  const sortedImages = (dbProduct.product_images || []).sort(
    (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)
  );

  const imageUrls = sortedImages.map((img) => img.image_url).filter(Boolean);
  const primaryImgObj = sortedImages.find((img) => img.is_primary) || sortedImages[0];
  const primaryImage = primaryImgObj ? primaryImgObj.image_url : (imageUrls[0] || '/images/hero-campaign.jpg');
  const secondaryImage = imageUrls.length > 1 ? imageUrls[1] : primaryImage;

  // 3. Build variant map and size list
  const sizes = activeVariants.map((v) => v.size_label);
  const variantMap = {};
  let totalStock = 0;

  activeVariants.forEach((v) => {
    const qty = Math.max(0, parseInt(v.stock_quantity, 10) || 0);
    totalStock += qty;
    variantMap[v.size_label] = {
      id: v.id,
      sku: v.sku,
      size_label: v.size_label,
      stock_quantity: qty,
      inStock: qty > 0,
      waist_inches: v.waist_inches,
      hip_inches: v.hip_inches,
      price: v.price_override != null ? Number(v.price_override) : Number(dbProduct.base_price),
    };
  });

  const numericPrice = Number(dbProduct.base_price);
  const currencyCode = dbProduct.currency || 'LKR';

  return {
    id: dbProduct.id,
    slug: dbProduct.slug,
    name: dbProduct.name,
    category: dbProduct.category,
    fit: categoryMeta.fit,
    price: numericPrice,
    currency: currencyCode,
    priceFormatted: `${currencyCode} ${numericPrice.toLocaleString('en-US')}`,
    color: categoryMeta.color,
    colorHex: categoryMeta.colorHex,
    badge: categoryMeta.badge,
    image: primaryImage,
    altImage: secondaryImage,
    images: imageUrls.length > 0 ? imageUrls : [primaryImage],
    fabric: categoryMeta.fabric,
    wash: categoryMeta.wash,
    origin: categoryMeta.origin,
    details: dbProduct.description,
    sizes,
    variants: activeVariants,
    variantMap,
    totalStock,
    inStock: totalStock > 0,
    created_at: dbProduct.created_at,
  };
}

/**
 * Maps an array of database products to frontend entities
 */
export function mapDatabaseProducts(dbProducts) {
  if (!Array.isArray(dbProducts)) return [];
  return dbProducts.map(mapDatabaseProduct).filter(Boolean);
}

/**
 * Diagnostic test utility to verify read-only connection to Supabase database.
 * Attempts to retrieve active catalog products and measures round-trip latency.
 */
export async function testSupabaseConnection() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      configured: false,
      message: getInitializationError() || 'Supabase credentials not configured in .env.local.',
    };
  }

  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  try {
    const { data, error, count } = await supabase
      .from('products')
      .select('id, name, slug, category, base_price, currency, is_active', { count: 'exact' })
      .eq('is_active', true)
      .limit(5);

    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.round(endTime - startTime);

    if (error) {
      return {
        success: false,
        configured: true,
        error: error.message,
        code: error.code,
        latencyMs,
        message: `Connected to Supabase project, but query failed: ${error.message} (Code: ${error.code || 'UNKNOWN'})`,
      };
    }

    return {
      success: true,
      configured: true,
      count: count ?? data?.length ?? 0,
      sample: data || [],
      latencyMs,
      message: `Successfully connected to Supabase database. Verified ${count ?? data?.length ?? 0} active catalog products in ${latencyMs}ms.`,
    };
  } catch (err) {
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.round(endTime - startTime);

    return {
      success: false,
      configured: true,
      error: err.message,
      latencyMs,
      message: `Network or unexpected error while connecting to Supabase: ${err.message}`,
    };
  }
}

/**
 * Fetches all active products with explicitly active variants and deterministically ordered images.
 * Read-only, public endpoint guarded by PostgreSQL RLS.
 *
 * @returns {Promise<{ data: Array<any> | null, error: any | null }>}
 */
export async function fetchActiveProducts() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: new Error(
        getInitializationError() || 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'
      ),
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        id,
        name,
        slug,
        description,
        category,
        base_price,
        currency,
        is_active,
        created_at,
        product_variants (
          id,
          sku,
          size_label,
          waist_inches,
          hip_inches,
          stock_quantity,
          price_override,
          is_active
        ),
        product_images (
          id,
          image_url,
          display_order,
          alt_text,
          is_primary
        )
      `)
      .eq('is_active', true)
      .eq('product_variants.is_active', true)
      .order('created_at', { ascending: true })
      .order('display_order', { referencedTable: 'product_images', ascending: true });

    if (error) {
      return { data: null, error };
    }

    const mapped = mapDatabaseProducts(data);
    return { data: mapped, error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}

/**
 * Revalidates saved shopping bag items against the live Supabase database.
 *
 * Fetches current prices, stock quantities, and active status for each variant UUID
 * present in the saved cart. Variants that no longer exist or belong to inactive
 * products are marked unavailable. Product-level and variant-level active status
 * are both checked. Never throws — network errors are returned as an `error` field
 * so callers can distinguish connectivity failures from unavailable products.
 *
 * @param {string[]} variantIds  Array of database variant UUIDs from the saved cart
 * @returns {Promise<{
 *   data: Array<{
 *     variantId: string,
 *     currentPrice: number,
 *     currentStock: number,
 *     isAvailable: boolean,
 *     unavailableReason: 'deleted'|'product_inactive'|'variant_inactive'|'oos'|null
 *   }> | null,
 *   error: Error | null,
 *   isNetworkError: boolean
 * }>}
 */
export async function revalidateCartVariants(variantIds) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: new Error(getInitializationError() || 'Supabase is not configured.'),
      isNetworkError: false,
    };
  }

  if (!Array.isArray(variantIds) || variantIds.length === 0) {
    return { data: [], error: null, isNetworkError: false };
  }

  // Never send synthetic non-UUID mock IDs to PostgreSQL UUID columns
  const validUuidIds = variantIds.filter(isValidUuid);
  if (validUuidIds.length === 0) {
    return {
      data: variantIds.map((variantId) => ({
        variantId,
        currentPrice: null,
        currentStock: 0,
        isAvailable: false,
        unavailableReason: 'unavailable',
      })),
      error: null,
      isNetworkError: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('product_variants')
      .select(`
        id,
        stock_quantity,
        price_override,
        is_active,
        products (
          id,
          base_price,
          currency,
          is_active
        )
      `)
      .in('id', validUuidIds);

    if (error) {
      // Distinguish network/auth errors (the whole fetch failed) from logical errors
      const isNetworkError =
        error.message?.toLowerCase().includes('fetch') ||
        error.message?.toLowerCase().includes('network') ||
        error.code === 'PGRST301' || // JWT expired
        !error.code; // no code usually means connectivity issue

      return { data: null, error, isNetworkError };
    }

    // Build a lookup from the returned rows
    const rowById = {};
    for (const row of data || []) {
      rowById[row.id] = row;
    }

    // For every requested variantId, produce a revalidation result
    const results = variantIds.map((variantId) => {
      const row = rowById[variantId];

      if (!row) {
        return {
          variantId,
          currentPrice: null,
          currentStock: 0,
          isAvailable: false,
          unavailableReason: 'deleted',
        };
      }

      const product = row.products;

      if (!product || product.is_active === false) {
        return {
          variantId,
          currentPrice: null,
          currentStock: 0,
          isAvailable: false,
          unavailableReason: 'product_inactive',
        };
      }

      if (row.is_active === false) {
        return {
          variantId,
          currentPrice: null,
          currentStock: 0,
          isAvailable: false,
          unavailableReason: 'variant_inactive',
        };
      }

      const currentStock = Math.max(0, parseInt(row.stock_quantity, 10) || 0);
      const currentPrice = row.price_override != null
        ? Number(row.price_override)
        : Number(product.base_price);

      return {
        variantId,
        currentPrice,
        currentStock,
        currency: product.currency || 'LKR',
        isAvailable: currentStock > 0,
        unavailableReason: currentStock <= 0 ? 'oos' : null,
      };
    });

    return { data: results, error: null, isNetworkError: false };
  } catch (err) {
    return { data: null, error: err, isNetworkError: true };
  }
}

/**
 * Fetches a single active product by unique slug with its variants and gallery images.
 *
 * @param {string} slug
 * @returns {Promise<{ data: any | null, error: any | null }>}
 */
export async function fetchProductBySlug(slug) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: new Error(getInitializationError() || 'Supabase is not configured.'),
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        id,
        name,
        slug,
        description,
        category,
        base_price,
        currency,
        is_active,
        created_at,
        product_variants (
          id,
          sku,
          size_label,
          waist_inches,
          hip_inches,
          stock_quantity,
          price_override,
          is_active
        ),
        product_images (
          id,
          image_url,
          display_order,
          alt_text,
          is_primary
        )
      `)
      .eq('slug', slug)
      .eq('is_active', true)
      .eq('product_variants.is_active', true)
      .order('display_order', { referencedTable: 'product_images', ascending: true })
      .maybeSingle();

    if (error) {
      return { data: null, error };
    }

    const mapped = mapDatabaseProduct(data);
    return { data: mapped, error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}
