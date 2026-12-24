"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./Icons";

/** iOS-style bottom sheet dialog. Closes on Escape or backdrop click. */
export function Sheet({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Render into <body> so the sheet always covers the whole viewport, even when
  // an ancestor (e.g. an animated screen with a transform) would otherwise trap
  // `position: fixed` inside itself.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    if (mounted) panelRef.current?.focus();
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="fade-in absolute inset-0 bg-[#0b0a12]/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`sheet-enter relative flex max-h-[88dvh] w-full flex-col rounded-t-[32px] bg-white text-ink shadow-2xl outline-none sm:rounded-[32px] ${
          wide ? "sm:max-w-[640px]" : "sm:max-w-[460px]"
        }`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
          <h2 className="font-serif text-[26px] leading-tight tracking-[-0.01em]">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/6 text-ink-soft hover:bg-black/10"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>
        <div className="no-scrollbar min-h-0 overflow-y-auto overscroll-contain px-6 pb-8 pt-2">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
