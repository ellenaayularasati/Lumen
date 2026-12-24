"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A button that only fires after being held down, for choices that shouldn't happen by accident
 * (like skipping saving the plan). A fill sweeps across while held; letting go early cancels.
 * Works with mouse, touch, and keyboard (hold Space or Enter).
 */
export function HoldButton({
  onConfirm,
  children,
  holdingLabel = "Keep holding…",
  hint = "Press and hold to confirm",
  idleHint = "Press and hold",
  seconds = 1.5,
  className = "",
}: {
  onConfirm: () => void;
  children: React.ReactNode;
  holdingLabel?: string;
  /** Shown under the button after a tap that was too short, and read out to screen readers. */
  hint?: string;
  /** Shown under the button before they try. */
  idleHint?: string;
  seconds?: number;
  className?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [tooShort, setTooShort] = useState(false);
  const frame = useRef(0);
  const startedAt = useRef(0);
  const done = useRef(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const start = () => {
    if (holding) return;
    done.current = false;
    setHolding(true);
    setTooShort(false);
    startedAt.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - startedAt.current) / (seconds * 1000), 1);
      setProgress(p);
      if (p >= 1) {
        done.current = true;
        setHolding(false);
        navigator.vibrate?.(12);
        onConfirm();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (!holding) return;
    cancelAnimationFrame(frame.current);
    setHolding(false);
    if (!done.current) {
      setProgress(0);
      setTooShort(true);
    }
  };

  return (
    <div className={`flex flex-col items-stretch ${className}`}>
      <button
        type="button"
        aria-label={typeof children === "string" ? `${children}. ${hint}` : undefined}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") stop();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="btn-quiet glass relative w-full touch-none select-none overflow-hidden !min-h-[52px] [-webkit-touch-callout:none]"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-black/10"
          style={{ width: `${progress * 100}%`, transition: holding ? "none" : "width 250ms ease" }}
        />
        <span className="relative">{holding ? holdingLabel : children}</span>
      </button>
      <p aria-live="polite" className="mt-1.5 min-h-[18px] text-center text-[12.5px] text-ink-soft">
        {tooShort ? <span className="font-medium text-ink">{hint}</span> : idleHint}
      </p>
    </div>
  );
}
