import StoreDialog from './StoreDialog';
import StoreImage from './StoreImage';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, ArrowRight } from 'lucide-react';

export default function SearchModal({ isOpen, onClose, trigger, afterClose, onSelectProduct, products, isLoading, hasCatalogError }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useLayoutEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  let catalogStatus;
  if (isLoading) {
    catalogStatus = 'Loading the collection…';
  } else if (hasCatalogError) {
    catalogStatus = 'We couldn’t load the collection. Please try again in a moment.';
  } else if (products.length === 0) {
    catalogStatus = 'New pieces are on the way. Please check back soon.';
  }

  const searchTerm = query.trim().toLowerCase();
  const filteredProducts = !catalogStatus && searchTerm
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(searchTerm) ||
          p.fit?.toLowerCase().includes(searchTerm) ||
          p.fabric?.toLowerCase().includes(searchTerm) ||
          p.color?.toLowerCase().includes(searchTerm) ||
          p.category?.toLowerCase().includes(searchTerm) ||
          p.details?.toLowerCase().includes(searchTerm)
      )
    : [];

  const popularSearches = ['Wide Leg', 'Selvedge Straight', 'Raw Kuroki', 'Ozone Wash', 'Noir Atelier'];

  return (
    <AnimatePresence>
      {isOpen && (
        <StoreDialog label="Search the collection" initialFocus={inputRef} trigger={trigger}
          onClose={onClose} afterClose={afterClose} className="flex-col items-center overflow-y-auto overscroll-contain">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#08090b]/95 backdrop-blur-xl"
          />

          {/* Search Header Container */}
          <motion.div
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-4xl px-6 sm:px-8 pt-12 pb-8 z-10"
          >
            {/* Close button */}
            <div className="flex justify-between items-center mb-6">
              <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
                SEARCH ATELIER ARCHIVE
              </span>
              <button
                onClick={onClose}
                className="p-2 text-white/60 hover:text-white transition-colors"
                aria-label="Close search"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Search Input Box */}
            <div className="relative border-b-2 border-white/30 focus-within:border-white transition-colors pb-3 flex items-center">
              <Search className="w-6 h-6 text-white/40 mr-4 stroke-[1.5]" />
              <input
                type="text"
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search the collection"
                placeholder="SEARCH SILHOUETTE, DENIM WEIGHT, WASH..."
                className="w-full bg-transparent text-xl sm:text-2xl font-light font-display tracking-widest text-white placeholder-white/30 focus:outline-none uppercase"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-white/40 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {catalogStatus && (
              <div role="status" className="mt-8 py-12 text-center text-white/50 font-mono text-xs tracking-wider">
                {catalogStatus}
              </div>
            )}

            {/* Trending / Popular Searches */}
            {!catalogStatus && !searchTerm && (
              <div className="mt-8">
                <span className="font-mono text-[10px] tracking-[0.25em] uppercase text-white/40 block mb-3">
                  POPULAR SEARCH TERMS
                </span>
                <div className="flex flex-wrap gap-2">
                  {popularSearches.map((term) => (
                    <button
                      key={term}
                      onClick={() => setQuery(term)}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono tracking-wider text-white/80 transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Search Results */}
            {!catalogStatus && searchTerm && (
              <div className="mt-8 max-h-[50vh] overflow-y-auto">
                <span role="status" className="font-mono text-[10px] tracking-[0.25em] uppercase text-white/40 block mb-4">
                  SEARCH RESULTS ({filteredProducts.length})
                </span>

                {filteredProducts.length === 0 ? (
                  <div className="py-12 text-center text-white/50 font-mono text-xs tracking-wider">
                    No pieces found for “{query.trim()}”.
                  </div>
                ) : (
                  <div className="divide-y divide-white/10">
                    {filteredProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onSelectProduct(p)}
                        className="w-full py-4 flex items-center justify-between text-left hover:bg-white/5 px-4 cursor-pointer transition-colors group"
                      >
                        <span className="flex items-center space-x-4">
                          <StoreImage sizes="48px"
                            src={p.image}
                            alt=""
                            className="w-12 h-16 object-cover object-center bg-charcoal border border-white/10"
                          />
                          <span>
                            <span className="font-mono text-[9px] tracking-widest text-denim-300 uppercase block">
                              {p.fit}
                            </span>
                            <span className="block font-display text-base uppercase text-white group-hover:text-denim-200 transition-colors">
                              {p.name}
                            </span>
                            <span className="font-mono text-xs text-white/60">
                              {p.priceFormatted}
                            </span>
                          </span>
                        </span>

                        <span className="flex items-center space-x-2 text-xs font-mono tracking-widest text-white/40 group-hover:text-white transition-colors uppercase">
                          <span>VIEW DETAILS</span>
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </StoreDialog>
      )}
    </AnimatePresence>
  );
}
