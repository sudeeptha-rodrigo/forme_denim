import React, { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import StorefrontShell from './components/StorefrontShell';
import ShopByCollection from './components/ShopByCollection';
import FeaturedDenim from './components/FeaturedDenim';
import { fetchActiveProducts, revalidateCartVariants } from './services/productsApi';
import { isSupabaseConfigured, isMockModeEnabled, supabaseProjectUrl } from './lib/supabaseClient';
import {
  getCartStorageKey,
  loadAndMigrateCart,
  persistCart,
  incrementBagLine,
  applyRevalidationResults,
} from './lib/cartUtils';
import { createVerificationQueue } from './lib/verificationQueue';
import { getBagUpdateMessages } from './lib/bagFeedback';

// Code-split below-the-fold editorial sections and on-demand modals
const DenimAnatomy = lazy(() => import('./components/DenimAnatomy'));
const BrandStatement = lazy(() => import('./components/BrandStatement'));
const Footer = lazy(() => import('./components/Footer'));
const QuickViewModal = lazy(() => import('./components/QuickViewModal'));
const SearchModal = lazy(() => import('./components/SearchModal'));
const BagDrawer = lazy(() => import('./components/BagDrawer'));

const CART_STORAGE_KEY = getCartStorageKey({
  isSupabaseConfigured,
  supabaseUrl: supabaseProjectUrl,
  isMockModeEnabled,
});

/**
 * Loads persisted cart items from environment-isolated browser localStorage
 * with one-time safe migration and cleanup of the legacy unscoped key.
 */
function getInitialBagItems() {
  if (typeof window === 'undefined') return [];
  try {
    return loadAndMigrateCart(window.localStorage, {
      storageKey: CART_STORAGE_KEY,
      requireUuid: isSupabaseConfigured,
    });
  } catch (err) {
    console.warn('[FORME DENIM] Failed to restore cart from localStorage:', err);
  }
  return [];
}

// Keep each dialog mounted after first use so its exit animation can finish.
function DeferredOverlay({ open, children }) {
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    if (open) setVisited(true);
  }, [open]);
  return (open || visited) ? <Suspense fallback={null}>{children}</Suspense> : null;
}

export default function App() {
  // Hydrate the build-time campaign first, then mount the personalized storefront.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [highlightedProductId, setHighlightedProductId] = useState(null);
  const [pendingSearchProductId, setPendingSearchProductId] = useState(null);

  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState(getInitialBagItems);
  const [bagUpdateMessages, setBagUpdateMessages] = useState({});

  // Cart revalidation state
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [revalidationError, setRevalidationError] = useState(null);

  const bagItemsRef = useRef(bagItems);
  const searchTrigger = useRef(null);
  const quickViewTrigger = useRef(null);
  const selectedSearchResult = useRef(null);
  const bagTriggerRef = useRef(null);
  const [verifiedItems, setVerifiedItems] = useState(null);

  const commitBag = useCallback((items) => {
    bagItemsRef.current = items;
    setBagItems(items);
    try {
      persistCart(window.localStorage, CART_STORAGE_KEY, items);
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }, []);

  const revalidateCart = useMemo(() => createVerificationQueue(async () => {
    const snapshot = bagItemsRef.current;
    if (!isSupabaseConfigured || !snapshot.length) return;
    setVerifiedItems(null);
    setRevalidationError(null);
    const ids = snapshot.map((item) => item.variantId);
    let response;
    try {
      response = await revalidateCartVariants(ids);
    } catch (error) {
      if (snapshot === bagItemsRef.current) throw error;
      return;
    }
    // Every edit replaces the snapshot and queues a fresh pass.
    if (snapshot !== bagItemsRef.current) return;
    if (response.error) {
      setRevalidationError(response.isNetworkError
        ? 'We couldn’t check your bag. Check your connection and try again.'
        : 'We couldn’t check your bag. Please try again.');
      return;
    }
    const changes = applyRevalidationResults(snapshot, response.data, new Set(ids));
    commitBag(changes.nextItems);
    setVerifiedItems(changes.nextItems);
    const messages = getBagUpdateMessages(changes);
    if (Object.keys(messages).length) {
      setBagUpdateMessages((previous) => ({ ...previous, ...messages }));
    }
  }, setIsRevalidating, () => setRevalidationError('We couldn’t check your bag. Please try again.')), [commitBag]);

  const editBag = useCallback((items) => {
    commitBag(items);
    setRevalidationError(null);
    if (isSupabaseConfigured && items.length) revalidateCart();
  }, [commitBag, revalidateCart]);

  useEffect(() => {
    const timer = setTimeout(revalidateCart, 1500);
    return () => clearTimeout(timer);
  }, [revalidateCart]);

  // Fetch catalog from Supabase or explicitly enabled development mock mode
  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setCatalogError(false);

    if (isSupabaseConfigured) {
      const { data, error } = await fetchActiveProducts();
      if (error) {
        // Never silently substitute mock data when database is configured
        setCatalogError(true);
        setProducts([]);
      } else {
        setProducts(data || []);
      }
    } else {
      // Supabase is unconfigured — dynamically load prototype mock data only when explicitly enabled
      if (isMockModeEnabled) {
        const { mockProducts } = await import('./data/mockProducts');
        setProducts(mockProducts);
      } else {
        setProducts([]);
        setCatalogError(true);
      }
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  /**
   * Add to Shopping Bag:
   * Identifies cart entries by database variant UUID.
   * Increments quantity if the item and size already exist up to variant stock limit.
   * Existing lines retain their last verified price and availability.
   */
  const handleAddToBag = useCallback((product) => {
    const selectedSize = product.size || (product.sizes && product.sizes[0]) || '30';
    const variant =
      product.variantMap?.[selectedSize] ||
      product.variants?.find((v) => v.size_label === selectedSize);

    const variantId = variant?.id || `${product.id}-${selectedSize}`;
    const stockQuantity = variant
      ? Math.max(0, parseInt(variant.stock_quantity, 10))
      : (product.totalStock ?? 10);

    const latestPrice = Number(variant?.price ?? product.price);
    const latestCurrency = product.currency || 'LKR';
    const currentItems = bagItemsRef.current;
    const existingItem = currentItems.find((item) => item.variantId === variantId);

    if (existingItem) {
      const next = incrementBagLine(existingItem);
      if (next === existingItem) {
        if (isSupabaseConfigured) revalidateCart();
        return existingItem.isUnavailable ? 'This size is currently unavailable.'
          : `All available stock in size ${selectedSize} is already in your bag.`;
      }
      editBag(currentItems.map((item) => item === existingItem ? next : item));
    } else {
      if (stockQuantity <= 0) return `Size ${selectedSize} is sold out.`;
      editBag([
        ...currentItems,
        {
          variantId,
          productId: product.id,
          name: product.name,
          fit: product.fit,
          size: selectedSize,
          sku: variant?.sku || '',
          price: latestPrice,
          currency: latestCurrency,
          image: product.image,
          stockQuantity,
          isUnavailable: false,
          unavailableReason: null,
          quantity: 1,
        },
      ]);
    }

    return null;
  }, [editBag, revalidateCart]);

  const handleUpdateQuantity = useCallback((variantId, delta) => {
    const items = bagItemsRef.current;
    const target = items.find((item) => item.variantId === variantId);
    if (!target || target.isUnavailable) return;
    const quantity = target.quantity + delta;
    if (quantity < 1 || quantity > target.stockQuantity) return;
    editBag(items.map((item) => item === target ? { ...item, quantity } : item));
  }, [editBag]);

  const handleRemoveFromBag = useCallback((variantId) => {
    const remaining = bagItemsRef.current.filter((item) => item.variantId !== variantId);
    editBag(remaining);
    if (!remaining.length) setBagUpdateMessages({});
  }, [editBag]);

  const handleClearBag = useCallback(() => {
    editBag([]);
    setBagUpdateMessages({});
  }, [editBag]);

  const handleSelectCollection = useCallback((collectionId) => {
    setSelectedCategory(collectionId);
    const el = document.getElementById('featured');
    if (el) {
      const prefersReducedMotion =
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }, []);

  const handleOpenSearch = useCallback((event) => {
    searchTrigger.current = event.currentTarget;
    setHighlightedProductId(null);
    setIsSearchOpen(true);
  }, []);

  const handleCloseSearch = useCallback(() => setIsSearchOpen(false), []);
  const handleOpenBag = useCallback((event) => {
    bagTriggerRef.current = event.currentTarget;
    setIsBagOpen(true);
    revalidateCart();
  }, [revalidateCart]);
  const handleCloseBag = useCallback(() => setIsBagOpen(false), []);
  const handleClearCategory = useCallback(() => setSelectedCategory(null), []);
  const handleQuickView = useCallback((product, trigger) => {
    quickViewTrigger.current = trigger;
    setQuickViewProduct(product);
  }, []);
  const handleCloseQuickView = useCallback(() => setQuickViewProduct(null), []);

  const handleSelectProductFromSearch = useCallback((product) => {
    if (!isSearchOpen || isLoading || catalogError || !products.some((p) => p.id === product.id)) return;

    setIsSearchOpen(false);

    // If an active category filter would conceal this product, reset to show all
    if (selectedCategory && selectedCategory !== product.category) {
      setSelectedCategory(null);
    }

    selectedSearchResult.current = product.id;
  }, [isSearchOpen, isLoading, catalogError, products, selectedCategory]);

  const handleSearchExit = useCallback(() => {
    if (selectedSearchResult.current !== null) {
      setPendingSearchProductId(selectedSearchResult.current);
      selectedSearchResult.current = null;
    }
  }, []);

  // Clearing the category filter can add the target card in this render.
  useEffect(() => {
    if (pendingSearchProductId === null) return;
    setPendingSearchProductId(null);

    const product = products.find((p) => p.id === pendingSearchProductId);
    const cardElement = document.getElementById(`product-${pendingSearchProductId}`);
    if (!product || !cardElement) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    cardElement.focus({ preventScroll: true });
    cardElement.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
    setHighlightedProductId(product.id);
  }, [pendingSearchProductId, products]);

  useEffect(() => {
    if (highlightedProductId === null) return;
    const timer = setTimeout(() => setHighlightedProductId(null), 3000);
    return () => clearTimeout(timer);
  }, [highlightedProductId]);

  const totalBagItemsCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
    [bagItems]
  );
  const hasUnavailableItems = useMemo(
    () => bagItems.some((item) => item.isUnavailable),
    [bagItems]
  );

  /** Manual retry — queues follow-up if in flight, otherwise revalidates immediately */
  const retryRevalidation = useCallback(() => {
    setRevalidationError(null);
    revalidateCart();
  }, [revalidateCart]);

  return (
    <StorefrontShell
      onOpenSearch={handleOpenSearch}
      onOpenBag={handleOpenBag}
      bagCount={ready ? totalBagItemsCount : 0}
      belowHero={ready && (
        <>
          {/* Section 3: Shop By Collection */}
          <ShopByCollection onSelectCollection={handleSelectCollection} />

          {/* Section 4: Featured Denim Showcase */}
          <FeaturedDenim
            products={products}
            isLoading={isLoading}
            error={catalogError}
            onRetry={loadCatalog}
            selectedCategory={selectedCategory}
            onClearCategory={handleClearCategory}
            onQuickView={handleQuickView}
            onAddToBag={handleAddToBag}
            highlightedProductId={highlightedProductId}
          />

          {/* Bonus Luxury Feature: The Anatomy & Craft of Denim */}
          <Suspense fallback={null}>
            <DenimAnatomy />
          </Suspense>

          {/* Section 5: Brand Statement & Manifesto */}
          <Suspense fallback={null}>
            <BrandStatement />
          </Suspense>
        </>
      )}
    >
      {ready && (
        <>
          {/* Section 6: Footer */}
          <Suspense fallback={null}>
            <Footer />
          </Suspense>

          {/* Quick View Modal */}
          <DeferredOverlay open={Boolean(quickViewProduct)}>
            <QuickViewModal
              product={quickViewProduct}
              isOpen={Boolean(quickViewProduct)}
              onClose={handleCloseQuickView}
              trigger={quickViewTrigger}
              onAddToBag={handleAddToBag}
            />
          </DeferredOverlay>

          {/* Search Modal */}
          <DeferredOverlay open={isSearchOpen}>
            <SearchModal
              isOpen={isSearchOpen}
              onClose={handleCloseSearch}
              trigger={searchTrigger}
              afterClose={handleSearchExit}
              products={products}
              isLoading={isLoading}
              hasCatalogError={Boolean(catalogError)}
              onSelectProduct={handleSelectProductFromSearch}
            />
          </DeferredOverlay>

          {/* Shopping Bag Drawer */}
          <DeferredOverlay open={isBagOpen}>
            <BagDrawer
              isOpen={isBagOpen}
              onClose={handleCloseBag}
              triggerRef={bagTriggerRef}
              items={bagItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveFromBag}
              onClearBag={handleClearBag}
              updateMessages={bagUpdateMessages}
              isRevalidating={isRevalidating}
              isVerified={isSupabaseConfigured && verifiedItems === bagItems}
              hasUnavailableItems={hasUnavailableItems}
              revalidationError={revalidationError}
              onRetryRevalidation={retryRevalidation}
            />
          </DeferredOverlay>
        </>
      )}
    </StorefrontShell>
  );
}
