import StoreImage from './StoreImage';
import React, { useState, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import BagConfirmation from './BagConfirmation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Trash2,
  ArrowRight,
  ShieldCheck,
  ShoppingBag,
  Plus,
  Minus,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

export default function BagDrawer({
  isOpen,
  onClose,
  triggerRef,
  items = [],
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  updateMessages = {},
  isRevalidating = false,
  isVerified = false,
  hasUnavailableItems = false,
  revalidationError = null,
  onRetryRevalidation,
}) {
  const [confirmation, setConfirmation] = useState(null);
  const [showCheckoutNotice, setShowCheckoutNotice] = useState(false);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);

  useLayoutEffect(() => {
    if (!isOpen) {
      setConfirmation(null);
      setShowCheckoutNotice(false);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleDrawerKeyDown = (event) => {
    if (!isOpen || confirmation || event.defaultPrevented) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) onClose();
    }

    if (event.key === 'Tab') {
      const buttons = drawerRef.current.querySelectorAll('button:not(:disabled)');
      const first = buttons[0];
      const last = buttons[buttons.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const availableItems = items.filter((item) => !item.isUnavailable);
  const unavailableItems = items.filter((item) => item.isUnavailable);

  const totalCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const subtotal = availableItems.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
  const currency = items[0]?.currency || 'LKR';
  const subtotalFormatted = `${currency} ${subtotal.toLocaleString()}`;

  const dismissConfirmation = () => setConfirmation(null);
  const restoreDrawerFocus = () => {
    if (!isOpen && triggerRef?.current?.isConnected) {
      triggerRef.current.focus({ preventScroll: true });
    }
  };
  const confirmAction = () => {
    if (confirmation.item) {
      onRemoveItem?.(confirmation.item.variantId);
    } else {
      onClearBag?.();
    }
    dismissConfirmation();
  };

  return (
    <>
      <AnimatePresence onExitComplete={restoreDrawerFocus}>
        {isOpen && (
        <div
          key="bag-drawer-root"
          ref={drawerRef}
          onKeyDown={handleDrawerKeyDown}
          className="fixed inset-0 z-[55] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />

        {/* Drawer panel */}
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md bg-[#0d0e12] border-l border-white/10 text-ivory h-full shadow-2xl flex flex-col justify-between z-10 [@media(max-height:600px)]:overflow-y-auto [@media(max-height:600px)]:overscroll-contain"
        >
          {/* Header */}
          <div className="p-6 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShoppingBag className="w-5 h-5 text-denim-300 stroke-[1.5]" />
              <span id="shopping-bag-count" role="status" className="font-display text-lg uppercase tracking-wider text-white">
                SHOPPING BAG ({totalCount})
              </span>
              {isRevalidating && (
                <Loader2 className="w-3.5 h-3.5 text-white/40 animate-spin ml-1" aria-label="Verifying prices…" />
              )}
            </div>
            <button
              ref={closeButtonRef}
              onClick={onClose}
              aria-describedby="shopping-bag-count"
              className="p-1.5 text-white/60 hover:text-white transition-colors"
              aria-label="Close Bag"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Complimentary courier notification bar */}
          <div className="bg-charcoal px-6 py-2.5 border-b border-white/5 flex items-center justify-between text-[10px] font-mono tracking-wider text-denim-300">
            <span>COMPLIMENTARY GLOBAL COURIER</span>
            <span className="text-white/60">INCLUDED</span>
          </div>

          <div role="status" aria-atomic="true">
            {Object.values(updateMessages).length > 0 && items.length > 0 && (
              <div className="px-5 py-3 bg-white/5 border-b border-white/10 text-xs text-denim-200">
                {Object.values(updateMessages).map((message) => <p key={message}>{message}</p>)}
              </div>
            )}
          </div>

          {/* Unavailable items warning banner */}
          <div role="status">
            {!revalidationError && unavailableItems.length > 0 && (
              <div className="px-5 py-3 bg-red-950/40 border-b border-red-500/20 flex items-start space-x-2.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                <p className="font-mono text-[10px] text-red-300/90 tracking-wide leading-relaxed">
                  {unavailableItems.length === 1
                    ? 'One item is unavailable. Please remove it before checkout.'
                    : `${unavailableItems.length} items are unavailable. Please remove them before checkout.`}
                </p>
              </div>
            )}
          </div>

          {/* Revalidation error panel — shown inside the bag, never clears cart */}
          {revalidationError && (
            <div className="mx-5 my-3 px-4 py-3.5 bg-[#0e0f12] border border-white/10 flex items-start justify-between space-x-3">
              <div className="flex items-start space-x-2.5 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400/80 mt-0.5 shrink-0" />
                <p role="alert" className="font-sans text-[11px] text-white/75 font-light leading-relaxed">
                  {revalidationError}
                </p>
              </div>
              {onRetryRevalidation && (
                <button
                  onClick={onRetryRevalidation}
                  disabled={isRevalidating}
                  className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-denim-300 hover:text-white border border-white/15 hover:border-white/30 px-2.5 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  RETRY
                </button>
              )}
            </div>
          )}

          {/* Items list */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 divide-y divide-white/10 [@media(max-height:600px)]:flex-none">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 text-white/50">
                <ShoppingBag className="w-12 h-12 stroke-[1] mb-4 text-white/30" />
                <p className="font-display uppercase tracking-widest text-sm text-white/70 mb-2">
                  YOUR BAG IS CURRENTLY EMPTY
                </p>
                <p className="font-sans text-xs text-white/40 max-w-xs font-light">
                  Explore our curated collection of architectural denim silhouettes to begin.
                </p>
                <button
                  onClick={onClose}
                  className="mt-6 px-6 py-2.5 border border-white/20 text-xs font-mono uppercase tracking-widest text-white hover:bg-white hover:text-black transition-colors"
                >
                  EXPLORE ARCHIVE
                </button>
              </div>
            ) : (
              items.map((item) => {
                const isUnavailable = Boolean(item.isUnavailable);
                const lineTotal = (item.price || 0) * (item.quantity || 1);
                const itemCurrency = item.currency || currency;
                const isMaxStock =
                  !isUnavailable &&
                  item.stockQuantity !== undefined &&
                  item.quantity >= item.stockQuantity;

                const unavailableLabel = item.unavailableReason === 'oos'
                  ? 'Sold out'
                  : 'Unavailable';

                return (
                  <div
                    key={item.variantId}
                    className={`py-5 flex flex-col space-y-3 ${isUnavailable ? 'opacity-50' : ''}`}
                  >
                    <div className="flex space-x-4 items-start">
                      <StoreImage sizes="64px"
                        src={item.image}
                        alt={item.name}
                        className={`w-16 h-20 object-cover object-center bg-charcoal border shrink-0 ${
                          isUnavailable ? 'border-red-500/30 grayscale' : 'border-white/10'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-mono text-[9px] tracking-widest text-denim-300 uppercase block">
                              WAIST: {item.size} • {item.fit}
                            </span>
                            <h4 className="font-display text-sm uppercase text-white truncate">
                              {item.name}
                            </h4>
                          </div>
                          <button
                            onClick={(event) => setConfirmation({ item, trigger: event.currentTarget })}
                            className="text-white/40 hover:text-red-400 p-1.5 transition-colors ml-2"
                            title="Remove item"
                            aria-label={`Remove ${item.name} size ${item.size} from bag`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {isUnavailable ? (
                          <div className="flex items-center space-x-1.5 mt-1">
                            <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
                            <span className="font-mono text-[10px] text-red-400 uppercase tracking-wider">
                              {unavailableLabel}
                            </span>
                          </div>
                        ) : (
                          <div className="font-mono text-xs text-white/60 mt-1">
                            {itemCurrency} {Number(item.price).toLocaleString()}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quantity Controls & Line Total — hidden for unavailable items */}
                    {!isUnavailable && (
                      <div className="flex items-center justify-between pt-2 border-t border-white/5">
                        <div className="flex items-center space-x-1">
                          <span className="font-mono text-[10px] uppercase text-white/40 mr-2">
                            QTY:
                          </span>
                          <div className="flex items-center bg-white/5 border border-white/15">
                            <button
                              onClick={() => onUpdateQuantity?.(item.variantId, -1)}
                              disabled={item.quantity <= 1}
                              className={`p-1.5 text-white/70 hover:text-white transition-colors ${
                                item.quantity <= 1 ? 'opacity-25 cursor-not-allowed' : 'hover:bg-white/10'
                              }`}
                              title={item.quantity <= 1 ? 'Minimum quantity is 1' : 'Decrease quantity'}
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>

                            <span role="status" aria-atomic="true" className="font-mono text-xs text-white px-3 min-w-[28px] text-center font-medium">
                              <span className="sr-only">{item.name}, quantity </span>{item.quantity}
                            </span>

                            <button
                              onClick={() => onUpdateQuantity?.(item.variantId, 1)}
                              disabled={isMaxStock}
                              className={`p-1.5 text-white/70 hover:text-white transition-colors ${
                                isMaxStock ? 'opacity-25 cursor-not-allowed' : 'hover:bg-white/10'
                              }`}
                              title={
                                isMaxStock
                                  ? `Only ${item.stockQuantity} available`
                                  : 'Increase quantity'
                              }
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Line Total Price & Stock Warning */}
                        <div className="text-right">
                          <span className="font-mono text-xs font-semibold text-white tracking-wider block">
                            {itemCurrency} {lineTotal.toLocaleString()}
                          </span>
                          {isMaxStock && (
                            <span className="text-[11px] text-denim-200 block">
                              All available stock is in your bag
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout button */}
          {items.length > 0 && (
            <div className="p-4 sm:p-6 border-t border-white/10 bg-charcoal-dark flex flex-col space-y-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-white/60 tracking-widest uppercase">
                  {availableItems.length > 0 ? 'BAG SUBTOTAL' : 'SUBTOTAL'}
                </span>
                <span className="text-white font-bold text-base tracking-widest">
                  {availableItems.length > 0 ? subtotalFormatted : '—'}
                </span>
              </div>

              <button
                onClick={() => setShowCheckoutNotice(true)}
                disabled={!isVerified || hasUnavailableItems || isRevalidating || Boolean(revalidationError)}
                title={
                  isRevalidating
                    ? 'Verifying your bag…'
                    : revalidationError
                    ? 'Try checking your bag again'
                    : hasUnavailableItems
                    ? 'Remove unavailable items before proceeding'
                    : undefined
                }
                className={`w-full py-4 font-sans text-xs font-semibold tracking-[0.25em] uppercase flex items-center justify-center space-x-2 transition-all ${
                  !isVerified || hasUnavailableItems || isRevalidating || revalidationError
                    ? 'bg-white/10 text-white/30 border border-white/10 cursor-not-allowed'
                    : 'bg-white text-charcoal-dark hover:bg-ivory'
                }`}
              >
                {isRevalidating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white/40" />
                    <span>CHECKING YOUR BAG…</span>
                  </>
                ) : revalidationError ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-400/60" />
                    <span>CHECK YOUR BAG AGAIN</span>
                  </>
                ) : hasUnavailableItems ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-red-400/60" />
                    <span>REMOVE UNAVAILABLE ITEMS FIRST</span>
                  </>
                ) : (
                  <>
                    <span>CHECKOUT</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Clear Shopping Bag Button */}
              <button
                onClick={(event) => setConfirmation({ trigger: event.currentTarget })}
                className="w-full py-2.5 text-[11px] font-mono tracking-widest uppercase text-white/50 hover:text-red-400 hover:border-red-500/30 border border-white/10 transition-colors flex items-center justify-center space-x-2 bg-black/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>CLEAR SHOPPING BAG</span>
              </button>

              <div className="flex items-center justify-center space-x-2 text-[10px] font-mono text-white/40 tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-denim-400" />
                <span role="status">{showCheckoutNotice ? 'Checkout is currently unavailable.' : 'Checkout preview'}</span>
              </div>
            </div>
          )}
        </motion.div>

        </div>
        )}
      </AnimatePresence>
      {createPortal(
        <AnimatePresence>
          {isOpen && confirmation && (
            <BagConfirmation
              key="bag-confirmation"
              item={confirmation.item}
              trigger={confirmation.trigger}
              fallbackFocus={closeButtonRef}
              onDismiss={dismissConfirmation}
              onConfirm={confirmAction}
            />
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
