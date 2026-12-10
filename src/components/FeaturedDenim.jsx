import StoreImage from './StoreImage';
import React, { useEffect, useState, memo } from 'react';
import { motion } from 'framer-motion';
import { Eye, Plus, Check, RefreshCw, AlertCircle, Archive, X } from 'lucide-react';

function FeaturedDenim({
  products = [],
  isLoading = false,
  error = false,
  onRetry,
  selectedCategory = null,
  onClearCategory,
  onQuickView,
  onAddToBag,
  highlightedProductId = null,
}) {
  const [addFeedback, setAddFeedback] = useState(null);

  useEffect(() => {
    if (!addFeedback || addFeedback.error) return;
    const timer = setTimeout(() => setAddFeedback(null), 1800);
    return () => clearTimeout(timer);
  }, [addFeedback]);

  // Filter products by selected collection category if set
  const displayedProducts = selectedCategory
    ? products.filter((p) => p.category === selectedCategory)
    : products;

  const handleQuickAdd = (product, e) => {
    e.stopPropagation();
    if (!product.inStock) return;

    // Pick first in-stock size or default
    const firstInStockSize = product.sizes.find(
      (s) => product.variantMap?.[s]?.stock_quantity > 0
    ) || product.sizes[0] || '30';

    if (!onAddToBag) return;
    const error = onAddToBag({ ...product, size: firstInStockSize });
    setAddFeedback({ productId: product.id, error });
  };

  return (
    <section id="featured" className="py-24 sm:py-32 max-md:py-14 bg-[#08090a] text-ivory relative border-b border-white/5 scroll-mt-12">
      {/* Background grain texture */}
      <div className="absolute inset-0 bg-grain opacity-40 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 max-md:px-4 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-8 max-md:mb-6 max-md:pb-5 border-b border-white/10">
          <div>
            <div className="flex items-center space-x-3 mb-3">
              <span className="w-8 h-[1px] bg-denim-400" />
              <span className="font-mono text-xs tracking-[0.3em] uppercase text-denim-300">
                ATELIER SHOWCASE
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-light uppercase tracking-wider text-white">
              FEATURED <span className="font-editorial italic font-normal text-denim-200">DENIM</span>
            </h2>
          </div>

          <div className="mt-4 md:mt-0 flex items-center space-x-6 text-xs font-mono text-white/50 tracking-widest uppercase">
            <span>CURATED SELECTION</span>
            <span>•</span>
            <span>PRICED IN LKR</span>
          </div>
        </div>

        {/* Active Category Filter Pill (if user filtered by collection) */}
        {selectedCategory && (
          <div className="mb-8 flex items-center justify-between p-3 max-md:flex-wrap max-md:gap-x-3 bg-white/5 border border-white/10 text-xs font-mono">
            <div role="status" className="flex items-center space-x-2">
              <span className="text-white/40 uppercase">ACTIVE FILTER:</span>
              <span className="text-white font-semibold uppercase tracking-wider">
                {selectedCategory.replace('-', ' ')}
              </span>
              <span className="text-white/40">({displayedProducts.length} garments)</span>
            </div>
            <button
              onClick={onClearCategory}
              className="flex items-center space-x-1 max-md:min-h-11 text-denim-300 hover:text-white uppercase tracking-widest transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>SHOW ALL SILHOUETTES</span>
            </button>
          </div>
        )}

        {/* STATE 1: LOADING SKELETON */}
        {isLoading && (
          <div className="grid grid-cols-1 min-[350px]:max-sm:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12 max-md:gap-x-3 max-md:gap-y-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex flex-col animate-pulse">
                <div className="aspect-[3/4] max-md:aspect-[4/5] max-[349px]:aspect-square w-full bg-[#12141a] border border-white/10 mb-5 max-md:mb-2.5 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />
                </div>
                <div className="h-3 w-1/3 bg-white/10 rounded mb-2" />
                <div className="h-5 w-3/4 bg-white/15 rounded mb-2" />
                <div className="h-4 w-1/2 bg-white/10 rounded mb-1" />
                <div className="h-3 w-2/3 bg-white/5 rounded mt-1" />
              </div>
            ))}
          </div>
        )}

        {/* STATE 2: ERROR STATE */}
        {!isLoading && error && (
          <div className="p-12 sm:p-16 border border-red-500/30 bg-[#140b0f] text-center my-8 shadow-2xl relative overflow-hidden">
            <div className="max-w-md mx-auto flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-red-950/60 border border-red-500/40 flex items-center justify-center mb-4 text-red-400">
                <AlertCircle className="w-6 h-6 stroke-[1.5]" />
              </div>
              <h3 role="alert" className="font-display text-xl uppercase tracking-wider text-white mb-2">
                We couldn’t load the collection
              </h3>
              <p className="font-sans text-xs text-white/60 font-light leading-relaxed mb-6">
                Please try again in a moment.
              </p>
              <button
                onClick={onRetry}
                className="inline-flex items-center space-x-2 px-6 py-3 bg-white text-black hover:bg-ivory font-mono text-xs uppercase tracking-widest transition-all duration-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>TRY AGAIN</span>
              </button>
            </div>
          </div>
        )}

        {/* STATE 3: EMPTY CATALOG STATE */}
        {!isLoading && !error && displayedProducts.length === 0 && (
          <div className="p-16 sm:p-20 border border-white/10 bg-[#0c0d10] text-center my-8 shadow-2xl">
            <div className="max-w-md mx-auto flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-white/5 border border-white/15 flex items-center justify-center mb-4 text-white/40">
                <Archive className="w-6 h-6 stroke-[1.5]" />
              </div>
              <h3 className="font-display text-xl uppercase tracking-wider text-white mb-2">
                {selectedCategory ? 'No pieces in this collection' : 'New pieces are on the way'}
              </h3>
              <p className="font-sans text-xs text-white/50 font-light leading-relaxed mb-6">
                {selectedCategory
                  ? 'Explore the full collection to find your fit.'
                  : 'Please check back soon.'}
              </p>
              <div className="flex flex-wrap gap-3 justify-center">
                {selectedCategory && (
                  <button
                    onClick={onClearCategory}
                    className="px-5 py-2.5 border border-white/30 hover:border-white font-mono text-xs uppercase tracking-widest text-white transition-colors"
                  >
                    VIEW ALL SILHOUETTES
                  </button>
                )}
                <button
                  onClick={onRetry}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 bg-white text-black hover:bg-ivory font-mono text-xs uppercase tracking-widest transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>REFRESH CATALOG</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STATE 4: DYNAMIC PRODUCT GRID */}
        {!isLoading && !error && displayedProducts.length > 0 && (
          <div className="grid grid-cols-1 min-[350px]:max-sm:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12 max-md:gap-x-3 max-md:gap-y-6">
            {displayedProducts.map((product, idx) => {
              const isHighlighted = highlightedProductId === product.id;
              const feedback = addFeedback?.productId === product.id ? addFeedback : null;
              const wasAdded = feedback && !feedback.error;

              return (
                <motion.div
                  key={product.id}
                  id={`product-${product.id}`}
                  tabIndex={-1}
                  aria-label={product.name}
                  initial={{ opacity: 0, y: 35 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  animate={isHighlighted ? { opacity: 1, y: 0 } : undefined}
                  viewport={{ once: true, margin: '-20px' }}
                  transition={{ duration: 0.7, delay: Math.min(idx, 3) * 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className="group flex flex-col cursor-pointer"
                  onClick={(event) => onQuickView?.(product, event.currentTarget)}
                >
                  {/* Image Container with Elegant Hover & Search Highlight Effects */}
                  <div
                    className={`relative aspect-[3/4] max-md:aspect-[4/5] max-[349px]:aspect-square w-full overflow-hidden bg-charcoal mb-5 max-md:mb-2.5 border transition-colors duration-500 ${
                      isHighlighted
                        ? 'border-ivory/80 ring-2 ring-denim-300/80 ring-offset-4 ring-offset-[#08090a] search-highlight-card'
                        : 'border-white/10 group-hover:border-white/30'
                    }`}
                  >
                    <StoreImage sizes="(min-width: 1280px) 280px, (min-width: 1024px) 24vw, (min-width: 768px) 48vw, (min-width: 350px) calc((100vw - 44px) / 2), calc(100vw - 32px)"
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover object-center filter brightness-[0.92] group-hover:scale-105 group-hover:brightness-100 transition-all duration-700 ease-out"
                      loading="lazy"
                      decoding="async"
                    />

                    {/* Badge Tag / Out of Stock Banner */}
                    <div className="absolute top-3 left-3 max-md:top-2 max-md:left-2 z-10 flex flex-col gap-1.5 items-start">
                      <span className="font-mono text-[9px] tracking-[0.2em] uppercase px-2 py-1 bg-black/70 backdrop-blur-md border border-white/15 text-white/90">
                        {product.badge}
                      </span>
                      {!product.inStock && (
                        <span className="font-mono text-[9px] tracking-[0.2em] uppercase px-2 py-0.5 bg-red-950/80 border border-red-500/50 text-red-300">
                          SOLD OUT
                        </span>
                      )}
                    </div>

                    {/* Quick Action Overlay (Slide-Up on Hover) */}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent translate-y-full group-hover:translate-y-0 group-focus-within:translate-y-0 max-md:translate-y-0 max-md:p-1.5 max-md:gap-1 transition-transform duration-300 ease-out flex items-center justify-between gap-2 z-20">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickView?.(product, e.currentTarget);
                        }}
                        className="flex-1 py-2 px-3 max-md:min-h-11 max-md:px-1 max-md:tracking-normal bg-white/10 hover:bg-white text-white hover:text-charcoal-dark backdrop-blur-md text-[10px] font-mono tracking-widest uppercase transition-all duration-200 flex items-center justify-center space-x-1.5 border border-white/20"
                      >
                        <Eye className="w-3.5 h-3.5 max-md:hidden" />
                        <span>QUICK VIEW</span>
                      </button>

                      <button
                        onClick={(e) => handleQuickAdd(product, e)}
                        disabled={!product.inStock}
                        className={`py-2 px-3 max-md:size-11 max-md:shrink-0 max-md:px-0 backdrop-blur-md text-[10px] font-mono tracking-widest uppercase transition-all duration-200 flex items-center justify-center border ${
                          !product.inStock
                            ? 'bg-black/60 text-white/30 border-white/10 cursor-not-allowed'
                            : wasAdded
                            ? 'bg-denim-600 border-denim-400 text-white'
                            : 'bg-white text-charcoal-dark border-white hover:bg-ivory'
                        }`}
                        title={product.inStock ? 'Quick Add to Bag' : 'Sold Out'}
                        aria-label={`Add ${product.name} to bag`}
                      >
                        {wasAdded ? (
                          <Check className="w-3.5 h-3.5 text-white animate-scale-up" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Product Information */}
                  <div className="flex flex-col space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-white/50">
                        {product.fit}
                      </span>
                      <div className="flex items-center space-x-1.5" title={product.color}>
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/30"
                          style={{ backgroundColor: product.colorHex }}
                        />
                      </div>
                    </div>

                    <h3 className="font-display text-base max-md:text-sm max-md:leading-snug max-md:tracking-wide uppercase tracking-wider text-white group-hover:text-denim-200 transition-colors">
                      {product.name}
                    </h3>

                    <div className="flex items-center justify-between pt-0.5 max-md:flex-wrap max-md:gap-x-2">
                      <p className="font-mono text-sm tracking-widest text-white/90">
                        {product.priceFormatted}
                      </p>
                      {product.totalStock > 0 && product.totalStock <= 5 && (
                        <span className="font-mono text-[9px] text-amber-400 uppercase tracking-wider">
                          Only {product.totalStock} left
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] font-sans text-white/40 tracking-wide pt-1 line-clamp-1">
                      {product.fabric || product.details}
                    </p>
                    <div role="status" className="!mt-0">
                      {feedback?.error && <p className="pt-1 text-xs text-denim-200">{feedback.error}</p>}
                      {wasAdded && <span className="sr-only">{product.name} added to your bag.</span>}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Bottom Editorial Callout */}
        <div className="mt-20 pt-8 max-md:mt-10 max-md:pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs font-mono text-white/60 tracking-wider">
          <p className="uppercase">ALL FORME DENIM GARMENTS ARE NUMBERED & INDIVIDUALLY INSPECTED</p>
          <a
            href="#manifesto"
            className="mt-3 sm:mt-0 uppercase text-white hover:text-denim-300 underline underline-offset-4 tracking-widest transition-colors"
          >
            LEARN ABOUT RAW JAPANESE SELVEDGE →
          </a>
        </div>
      </div>
    </section>
  );
}

export default memo(FeaturedDenim);
