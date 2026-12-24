"use client";

import { useEffect, useRef, useState } from "react";
import {
  AdaptResultSchema,
  CHANGE_KINDS,
  CHANGE_LABELS,
  DIMENSIONS,
  togglePick,
  DIMENSION_LABELS,
  type AdaptResult,
  type CheckinInput,
  type Dimension,
  type Profile,
} from "@/lib/schemas";
import { Choice, MultiChoice } from "./Choice";
import { ArrowLeftIcon } from "./Icons";

type Props = {
  profile: Profile;
  priority: Dimension | null;
  secondary?: Dimension | null;
  currentPath: string | null;
  completedSteps: string[];
  onDone: (result: AdaptResult, input: CheckinInput) => void;
  onBack: () => void;
};

/** Feature 5: tell Lumen what changed, and it adapts the profile, map and plan. */
export function Checkin({ profile, priority, secondary = null, currentPath, completedSteps, onDone, onBack }: Props) {
  const [input, setInput] = useState<CheckinInput>({
    changes: completedSteps.length ? ["learned"] : [],
    newPriority: priority,
    newSecondary: priority ? secondary : null,
    gained: completedSteps.map((s) => (s.startsWith("Took ") ? s : `Completed: ${s}`)).join("\n"),
    pathFeeling: null,
    details: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const set = <K extends keyof CheckinInput>(key: K, value: CheckinInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const nothingEntered =
    input.changes.length === 0 &&
    !input.gained.trim() &&
    !input.details.trim() &&
    input.newPriority === priority &&
    (input.newSecondary ?? null) === (priority ? secondary : null) &&
    input.pathFeeling === null;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, previousPriority: priority, previousSecondary: secondary, currentPath, completedSteps, checkin: input }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || "Couldn't update your plan. Please try again.");
      onDone(AdaptResultSchema.parse(data), input);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Couldn't update your plan. Please try again.");
      setBusy(false);
    }
  };

  return (
    <main className="screen-enter mx-auto w-full max-w-[600px] px-5 pb-16 pt-8">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />My career map
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Check-in</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">What&rsquo;s changed?</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        Life moves, and so can your plan. Tell me what&rsquo;s different and I&rsquo;ll update your map and roadmap,
        keeping everything you&rsquo;ve already learned.
      </p>

      <div className="mt-7 flex flex-col gap-4">
        <Card title="What’s different?" hint="Pick any that apply.">
          <MultiChoice
            label="What's different?"
            options={CHANGE_KINDS.map((c) => ({ value: c, label: CHANGE_LABELS[c] }))}
            values={input.changes}
            onChange={(v) => set("changes", v)}
          />
        </Card>

        {currentPath && (
          <Card title={`How do you feel about ${currentPath} now?`}>
            <Choice
              name="path-feeling"
              label={`How do you feel about ${currentPath} now?`}
              options={[
                { value: "still_keen", label: "Still keen" },
                { value: "unsure", label: "Not sure" },
                { value: "want_change", label: "Want something different" },
              ]}
              value={input.pathFeeling}
              onChange={(v) => set("pathFeeling", v)}
              size="sm"
            />
          </Card>
        )}

        <Card
          title="What matters most to you now?"
          hint={
            priority
              ? `Before, you chose ${DIMENSION_LABELS[priority].short}${secondary ? `, then ${DIMENSION_LABELS[secondary].short}` : ""}. Pick up to two, most important first.`
              : "Pick up to two, most important first."
          }
        >
          <RankedPicker
            picks={[input.newPriority, input.newSecondary ?? null].filter((d): d is Dimension => d !== null)}
            onChange={(picks) => setInput((current) => ({ ...current, newPriority: picks[0] ?? null, newSecondary: picks[1] ?? null }))}
          />
          {input.newPriority && (
            <p className="mt-2 text-[13px] text-ink-soft" aria-live="polite">
              <span className="font-semibold text-ink">1st:</span> {DIMENSION_LABELS[input.newPriority].meaning}
              {input.newSecondary && (
                <>
                  <br />
                  <span className="font-semibold text-ink">2nd:</span> {DIMENSION_LABELS[input.newSecondary].meaning}
                </>
              )}
            </p>
          )}
        </Card>

        <Card title="New skills or experience" hint="Courses, certificates, projects, jobs. These carry forward.">
          <textarea
            aria-label="New skills or experience"
            rows={3}
            maxLength={3000}
            value={input.gained}
            onChange={(e) => set("gained", e.target.value)}
            placeholder="For example: finished an intro to UX course, started a part-time job at a design agency"
            className="w-full resize-none rounded-2xl bg-white/75 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/70"
          />
        </Card>

        <Card title="Anything else?" hint="Optional. Share only what you're comfortable with.">
          <textarea
            aria-label="Anything else?"
            rows={3}
            maxLength={3000}
            value={input.details}
            onChange={(e) => set("details", e.target.value)}
            placeholder="For example: I'd like more flexible hours now, or I'm thinking of moving back home"
            className="w-full resize-none rounded-2xl bg-white/75 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/70"
          />
        </Card>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-pink-soft px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}

      <button className="btn-primary mt-7 w-full" disabled={busy || nothingEntered} onClick={submit}>
        {busy ? "Updating your map…" : "Update my map"}
      </button>
      {busy && <p className="mt-2 text-center text-[13px] text-ink-soft">This takes about 30 seconds.</p>}
    </main>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-[26px] p-5">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
      {hint && <p className="mt-1 text-[13.5px] leading-snug text-ink-soft">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Up to two dimensions as pills, numbered in the order they were tapped. */
function RankedPicker({ picks, onChange }: { picks: Dimension[]; onChange: (picks: Dimension[]) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">What matters most to you now? Pick up to two, most important first.</legend>
      <div className="flex flex-wrap gap-2">
        {DIMENSIONS.map((d) => {
          const rank = picks.indexOf(d);
          return (
            <label
              key={d}
              className={`flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                rank === 0 ? "bg-ink text-white" : rank === 1 ? "bg-white text-ink ring-2 ring-ink" : "bg-white/75 text-ink hover:bg-white"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={rank !== -1}
                onChange={() => onChange(togglePick(picks, d))}
                aria-label={`${DIMENSION_LABELS[d].short}${rank === 0 ? ", chosen 1st" : rank === 1 ? ", chosen 2nd" : ""}`}
              />
              {rank !== -1 && (
                <span
                  aria-hidden="true"
                  className={`rounded-full px-1.5 text-[11px] font-bold ${rank === 0 ? "bg-white text-ink" : "bg-ink text-white"}`}
                >
                  {rank === 0 ? "1st" : "2nd"}
                </span>
              )}
              {DIMENSION_LABELS[d].short}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
