import React, { useLayoutEffect, useRef } from 'react';
import { motion, useIsPresent } from 'framer-motion';
import { Trash2 } from 'lucide-react';

export default function BagConfirmation({ item, onDismiss, onConfirm, trigger, fallbackFocus }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const isPresent = useIsPresent();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    cancelRef.current.focus({ preventScroll: true });

    return () => {
      dialog.close();
      const focusTarget = trigger?.isConnected ? trigger : fallbackFocus.current;
      focusTarget?.focus({ preventScroll: true });
    };
  }, [trigger, fallbackFocus]);

  const dismiss = () => {
    if (isPresent) onDismiss();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) dismiss();
    }

    if (event.key === 'Tab') {
      const last = event.shiftKey ? cancelRef.current : confirmRef.current;
      if (document.activeElement === last) {
        event.preventDefault();
        const next = event.shiftKey ? confirmRef.current : cancelRef.current;
        next.focus();
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="bag-confirmation-title"
      aria-describedby="bag-confirmation-description"
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center overflow-hidden bg-transparent p-4 text-ivory backdrop:bg-transparent open:flex sm:p-6"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={dismiss}
        className="absolute inset-0 bg-black/85 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-h-full w-full max-w-md overflow-y-auto overscroll-contain bg-[#0e1014] border border-white/15 p-8 sm:p-9 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)]"
      >
        <div className="flex flex-col items-center text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center text-white/60 mb-1">
            <Trash2 className="w-5 h-5 stroke-[1.5]" />
          </div>

          <h3 id="bag-confirmation-title" className="font-display text-2xl sm:text-[26px] tracking-wide text-white uppercase">
            {item ? 'Remove this item?' : 'Clear your shopping bag?'}
          </h3>

          <p id="bag-confirmation-description" className="font-sans text-sm sm:text-[15px] text-white/80 font-light leading-relaxed max-w-sm">
            {item ? (
              <>
                Remove <span className="text-white font-medium">{item.name}</span>{' '}
                ({item.size?.startsWith('Waist') ? item.size : `Waist ${item.size}`}) from your bag?
              </>
            ) : 'All items will be removed from your bag.'}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 w-full pt-3">
            <button
              ref={cancelRef}
              onClick={dismiss}
              className="flex-1 py-3.5 px-4 border border-white/20 text-white hover:bg-white/10 hover:border-white/40 font-mono text-xs uppercase tracking-[0.2em] transition-all duration-200"
            >
              {item ? 'Keep Item' : 'Keep Shopping'}
            </button>
            <button
              ref={confirmRef}
              onClick={() => {
                if (isPresent) onConfirm();
              }}
              className="flex-1 py-3.5 px-4 bg-red-600 hover:bg-red-500 text-white font-mono text-xs uppercase tracking-[0.2em] font-medium transition-all duration-200 hover:shadow-[0_0_20px_rgba(239,68,68,0.35)]"
            >
              {item ? 'Remove Item' : 'Clear Bag'}
            </button>
          </div>
        </div>
      </motion.div>
    </dialog>
  );
}
