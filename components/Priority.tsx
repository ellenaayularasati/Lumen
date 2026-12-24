"use client";

import { useState } from "react";
import { DIMENSIONS, DIMENSION_LABELS, togglePick, type Dimension } from "@/lib/schemas";
import { ArrowLeftIcon } from "./Icons";

const RANK = ["1st", "2nd"] as const;

/** One last question before the career map: which two kinds of fit matter most, in order. */
export function Priority({
  selected,
  onChoose,
  onBack,
}: {
  selected: Dimension[];
  onChoose: (priority: Dimension | null, secondary: Dimension | null) => void;
  onBack: () => void;
}) {
  const [picks, setPicks] = useState<Dimension[]>(selected);

  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-5 pb-8 pt-8">
      <button className="btn-quiet -ml-3 self-start !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />Back to my profile
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">One last question</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">What matters most to you?</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        Your career map rates each path on seven kinds of fit. Pick the one you&rsquo;d least want to compromise on, then
        a second if you like. I&rsquo;ll sort your map by them.
      </p>

      <fieldset className="mt-6">
        <legend className="sr-only">Pick up to two kinds of fit, most important first</legend>
        <p className="mb-2.5 px-1 text-[13px] font-medium text-ink-soft" aria-live="polite">
          {picks.length === 0
            ? "Tap your most important first."
            : picks.length === 1
              ? `1st: ${DIMENSION_LABELS[picks[0]].short}. Now pick a 2nd, or continue.`
              : `1st: ${DIMENSION_LABELS[picks[0]].short} · 2nd: ${DIMENSION_LABELS[picks[1]].short}. Tap one to remove it.`}
        </p>
        <div className="flex flex-col gap-2.5">
          {DIMENSIONS.map((dimension) => {
            const rank = picks.indexOf(dimension);
            const isPrimary = rank === 0;
            const isSecondary = rank === 1;
            return (
              <label
                key={dimension}
                className={`flex cursor-pointer items-center gap-4 rounded-[22px] px-5 py-4 transition-all duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                  isPrimary
                    ? "bg-ink text-white shadow-lg"
                    : isSecondary
                      ? "bg-white text-ink shadow-md ring-2 ring-ink"
                      : "glass hover:-translate-y-0.5"
                }`}
              >
                <input
                  type="checkbox"
                  name="priority"
                  value={dimension}
                  checked={rank !== -1}
                  onChange={() => setPicks((p) => togglePick(p, dimension))}
                  aria-label={`${DIMENSION_LABELS[dimension].short}${rank !== -1 ? `, chosen ${RANK[rank]}` : ""}`}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                    isPrimary ? "bg-white text-ink" : isSecondary ? "bg-ink text-white" : "border-2 border-ink/25"
                  }`}
                >
                  {rank !== -1 && RANK[rank]}
                </span>
                <span>
                  <span className="block text-[17px] font-semibold tracking-[-0.01em]">{DIMENSION_LABELS[dimension].short}</span>
                  <span className={`mt-0.5 block text-[14.5px] leading-snug ${isPrimary ? "text-white/75" : "text-ink-soft"}`}>
                    {DIMENSION_LABELS[dimension].meaning}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-7 flex flex-col gap-2">
        <button className="btn-primary w-full" disabled={picks.length === 0} onClick={() => onChoose(picks[0] ?? null, picks[1] ?? null)}>
          Show my career map
        </button>
        <button className="btn-quiet w-full text-ink-soft" onClick={() => onChoose(null, null)}>
          I&rsquo;m not sure — skip
        </button>
      </div>
    </main>
  );
}
