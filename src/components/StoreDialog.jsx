import React, { useLayoutEffect, useRef } from 'react';
import { useIsPresent } from 'framer-motion';

export default function StoreDialog({ children, initialFocus, trigger, onClose, afterClose, label, className }) {
  const ref = useRef(null);
  const present = useIsPresent();

  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = trigger.current || document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    initialFocus.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      afterClose?.();
    };
  }, [initialFocus, trigger, afterClose]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (present && !event.repeat) onClose();
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href]'))
      .filter((element) => element.getClientRects().length);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog ref={ref} role="dialog" aria-modal="true" aria-label={label}
      className={`fixed inset-0 m-0 w-full h-full max-w-none max-h-none bg-transparent text-ivory backdrop:bg-transparent open:flex ${className}`}
      onKeyDown={handleKeyDown}
      onClickCapture={(event) => { if (!present) event.stopPropagation(); }}
      onCancel={(event) => { event.preventDefault(); if (present) onClose(); }}>
      {children}
    </dialog>
  );
}
