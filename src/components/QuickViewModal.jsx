import StoreDialog from './StoreDialog';
import StoreImage from './StoreImage';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, ShieldCheck, Ruler, Sparkles, AlertCircle } from 'lucide-react';

export default function QuickViewModal({ product, isOpen, onClose, trigger, onAddToBag }) {
  const [selectedSize, setSelectedSize] = useState('30');
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);
  const [addError, setAddError] = useState(null);
  const closeButtonRef = useRef(null);

  // When product changes, automatically default to the first IN-STOCK size
  useEffect(() => {
    if (product && product.sizes && product.sizes.length > 0) {
      const firstAvailable = product.sizes.find(
        (size) => product.variantMap?.[size]?.stock_quantity > 0
      );
      setSelectedSize(firstAvailable || product.sizes[0]);
      setActiveImg(0);
      setAdded(false);
      setAddError(null);
    }
  }, [product]);

  useEffect(() => {
    if (!isOpen || !added) return;
    const timer = setTimeout(onClose, 1200);
    return () => clearTimeout(timer);
  }, [added, isOpen, onClose]);

  const images = product
    ? (product.images && product.images.length > 0
        ? product.images
        : [product.image, product.altImage].filter(Boolean))
    : [];

  const selectedVariant = product?.variantMap?.[selectedSize];
  const isSelectedSizeOos = selectedVariant ? selectedVariant.stock_quantity <= 0 : false;
  const isProductCompletelyOos = product ? !product.inStock : false;
  const activePrice = selectedVariant?.price ?? product?.price ?? 0;
  const activePriceFormatted = `${product?.currency || 'LKR'} ${Number(activePrice).toLocaleString('en-US')}`;

  const handleAdd = () => {
    if (!product || !onAddToBag || isSelectedSizeOos || isProductCompletelyOos) return;
    const error = onAddToBag({
      ...product,
      size: selectedSize,
      sku: selectedVariant?.sku,
      price: activePrice,
    });
    setAddError(error);
    if (!error) setAdded(true);
  };

  return (
    <AnimatePresence>
      {isOpen && product && (
        <StoreDialog key="quick-view-modal" label={product.name} initialFocus={closeButtonRef}
          trigger={trigger} onClose={onClose} className="items-center justify-center p-4 sm:p-6 md:p-10 max-md:p-2.5">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/85 backdrop-blur-md"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-4xl bg-[#0e1013] border border-white/20 text-ivory shadow-2xl z-10 overflow-hidden max-h-[90vh] max-md:max-w-md max-md:max-h-[calc(100dvh-1.25rem)] flex flex-col md:flex-row"
        >
          {/* Close button */}
          <button
            ref={closeButtonRef}
            onClick={onClose}
            className="absolute top-4 right-4 max-md:top-2 max-md:right-2 max-md:size-11 max-md:grid max-md:place-items-center z-20 p-2 bg-black/60 rounded-full hover:bg-white hover:text-black transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Left: Product Image & View switcher */}
          <div className="max-md:min-h-0 max-md:overflow-y-auto max-md:overscroll-contain md:contents">
            <div className="md:w-1/2 bg-charcoal relative flex flex-col justify-between">
              <div className="relative aspect-[3/4] max-md:aspect-auto max-md:h-[clamp(9rem,29dvh,15rem)] md:h-full w-full overflow-hidden">
                <StoreImage sizes="(min-width: 768px) 448px, (min-width: 468px) 448px, calc(100vw - 20px)"
                  src={images[activeImg] || product.image}
                  alt={product.name}
                  className="w-full h-full object-cover object-center filter brightness-95"
                />
                <div className="absolute top-4 left-4 max-md:top-2 max-md:left-2 z-10 flex flex-col gap-1.5 items-start">
                  <span className="font-mono text-[9px] tracking-[0.25em] uppercase px-2.5 py-1 bg-black/80 backdrop-blur-md border border-white/20 text-white">
                    {product.badge}
                  </span>
                  {isProductCompletelyOos && (
                    <span className="font-mono text-[9px] tracking-widest uppercase px-2.5 py-0.5 bg-red-950/80 border border-red-500/50 text-red-300">
                      ALL SIZES SOLD OUT
                    </span>
                  )}
                </div>
              </div>

              {images.length > 1 && (
                <div className="absolute bottom-4 left-4 max-md:bottom-2 max-md:left-2 flex space-x-2 z-10">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveImg(i)}
                      className={`w-10 h-10 max-md:size-11 border overflow-hidden ${
                        activeImg === i ? 'border-white ring-1 ring-white' : 'border-white/30 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <StoreImage sizes="(min-width: 768px) 40px, 44px" src={img} alt="thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Specifications & Size Selection */}
            <div className="md:w-1/2 p-6 sm:p-8 max-md:p-3.5 flex flex-col justify-between md:overflow-y-auto">
              <div>
                <div className="flex items-center space-x-2 text-[10px] font-mono tracking-widest uppercase text-denim-300 mb-2">
                  <span>{product.origin}</span>
                  <span>•</span>
                  <span>{product.wash}</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl max-md:text-xl max-md:leading-tight uppercase tracking-wider text-white mb-2">
                  {product.name}
                </h2>

                <div className="flex items-baseline space-x-3 mb-4 max-md:mb-2">
                  <p className="font-mono text-xl max-md:text-base tracking-widest text-white">
                    {activePriceFormatted}
                  </p>
                  {selectedVariant && selectedVariant.stock_quantity > 0 && selectedVariant.stock_quantity <= 5 && (
                    <span className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">
                      ONLY {selectedVariant.stock_quantity} LEFT IN SIZE {selectedSize}
                    </span>
                  )}
                </div>

                <p className="font-sans text-xs text-white/70 font-light leading-relaxed mb-6 max-md:mb-2.5">
                  {product.details}
                </p>

                {/* Specifications pills */}
                <div className="grid grid-cols-2 gap-3 mb-6 p-4 max-md:gap-2 max-md:mb-3 max-md:p-2 bg-charcoal/60 border border-white/10 text-xs font-mono">
                  <div>
                    <span className="text-white/40 block text-[9px] uppercase">FABRIC</span>
                    <span className="text-white truncate block max-md:whitespace-normal max-md:break-words">{product.fabric}</span>
                  </div>
                  <div>
                    <span className="text-white/40 block text-[9px] uppercase">COLORWAY</span>
                    <span className="text-white truncate block max-md:whitespace-normal max-md:break-words">{product.color}</span>
                  </div>
                </div>

                {/* Size Selector */}
                <div className="mb-6 max-md:mb-3">
                  <div className="flex items-center justify-between text-xs font-mono mb-2 max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-1">
                    <span className="uppercase text-white/70">SELECT WAIST (INCHES)</span>
                    <span className="text-denim-300 flex items-center space-x-1 cursor-pointer hover:underline text-[11px]">
                      <Ruler className="w-3 h-3" />
                      <span>FIT GUIDE</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 max-md:gap-1.5">
                    {product.sizes.map((size) => {
                      const variant = product.variantMap?.[size];
                      const isOos = variant ? variant.stock_quantity <= 0 : false;
                      const isSelected = selectedSize === size;

                      return (
                        <button
                          key={size}
                          disabled={isOos}
                          onClick={() => {
                            setSelectedSize(size);
                            setAddError(null);
                          }}
                          title={
                            isOos
                              ? `Waist ${size} - Sold Out`
                              : `Waist ${size}`
                          }
                          className={`h-10 max-md:h-11 text-xs font-mono tracking-wider transition-all duration-200 border flex items-center justify-center relative ${
                            isOos
                              ? 'bg-black/30 text-white/20 border-white/10 cursor-not-allowed line-through'
                              : isSelected
                              ? 'bg-white text-charcoal-dark border-white font-bold'
                              : 'bg-black/30 text-white/80 border-white/20 hover:border-white/50'
                          }`}
                        >
                          <span>{size}</span>
                        </button>
                      );
                    })}
                  </div>

                  {isSelectedSizeOos && (
                    <div className="mt-3 flex items-center space-x-1.5 text-xs font-mono text-red-400">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Size {selectedSize} is sold out. Please choose another size.</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-white/10 flex flex-col space-y-3 max-md:pt-2.5 max-md:space-y-2">
                <button
                  onClick={handleAdd}
                  disabled={added || isSelectedSizeOos || isProductCompletelyOos}
                  className={`w-full py-4 max-md:min-h-11 max-md:py-2.5 font-sans text-xs font-semibold tracking-[0.25em] uppercase flex items-center justify-center space-x-2 transition-all duration-300 ${
                    isProductCompletelyOos || isSelectedSizeOos
                      ? 'bg-white/10 text-white/30 border border-white/10 cursor-not-allowed'
                      : added
                      ? 'bg-denim-600 text-white'
                      : 'bg-white text-charcoal-dark hover:bg-ivory hover:shadow-[0_0_20px_rgba(255,255,255,0.25)]'
                  }`}
                >
                  {isProductCompletelyOos ? (
                      <span>SOLD OUT</span>
                  ) : isSelectedSizeOos ? (
                    <span>SIZE {selectedSize} SOLD OUT</span>
                  ) : added ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>ADDED TO BAG</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-denim-600" />
                      <span>ADD TO SHOPPING BAG</span>
                    </>
                  )}
                </button>

                <div role="status" className="!mt-0">
                  {addError && <p className="pt-2 text-xs text-denim-200">{addError}</p>}
                  {added && <span className="sr-only">Size {selectedSize} added to your bag.</span>}
                </div>

                <div className="flex items-center justify-center space-x-2 text-[10px] font-mono text-white/50 tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5 text-denim-400" />
                  <span>COMPLIMENTARY SHIPPING & 30-DAY BESPOKE EXCHANGES</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
        </StoreDialog>
      )}
    </AnimatePresence>
  );
}
