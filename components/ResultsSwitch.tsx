"use client";

import { GraduationIcon, SuitcaseIcon } from "./Icons";

export type ResultsView = "majors" | "jobs";

const OPTIONS: { value: ResultsView; Icon: typeof GraduationIcon; title: string; text: string }[] = [
  {
    value: "majors",
    Icon: GraduationIcon,
    title: "Majors",
    text: "What you could study, ranked by how well it matches you.",
  },
  {
    value: "jobs",
    Icon: SuitcaseIcon,
    title: "Jobs",
    text: "Careers that fit you, with a match % and why.",
  },
];

/** Shown once when the results are ready: majors on the left, jobs on the right. */
export function ResultsChooser({ onChoose, sample = false }: { onChoose: (view: ResultsView) => void; sample?: boolean }) {
  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center px-5 py-10">
      <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">
        {sample ? "Sample results" : "Your results are ready"}
      </p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">What would you like to explore first?</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
        {sample
          ? "These are for a made-up student, so you can see how Lumen works. You can switch between them any time."
          : "You can switch between them any time."}
      </p>
      <div className="mt-7 grid grid-cols-2 gap-3">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => onChoose(o.value)}
            className="glass group relative flex min-h-[200px] flex-col items-start overflow-hidden rounded-[28px] p-5 text-left transition-transform hover:-translate-y-1"
          >
            <o.Icon width={34} height={34} className="relative text-ink" />
            <span className="relative mt-8 block font-serif text-[28px] leading-tight tracking-[-0.01em]">{o.title}</span>
            <span className="relative mt-1.5 block text-[13.5px] leading-snug text-ink-soft">{o.text}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

/** A two-part switch at the top of the results. */
export function ResultsTabs({
  view,
  onChange,
  bare = false,
}: {
  view: ResultsView;
  onChange: (view: ResultsView) => void;
  /** Inside a page that already sets its width and padding. */
  bare?: boolean;
}) {
  return (
    <div className={bare ? "mt-8" : "mx-auto w-full max-w-[720px] px-4 pt-5 sm:px-5"}>
      <div role="tablist" aria-label="Show majors or jobs" className="grid grid-cols-2 gap-1 rounded-full bg-black/[0.05] p-1">
        {OPTIONS.map((o) => {
          const on = view === o.value;
          return (
            <button
              key={o.value}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors ${
                on ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
              }`}
            >
              <o.Icon width={18} height={18} className="shrink-0" />
              {o.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
