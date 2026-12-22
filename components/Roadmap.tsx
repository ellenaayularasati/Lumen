"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney, formatRange, parseAmount } from "@/lib/money";
import {
  CURRENCIES,
  RoadmapSchema,
  STAGE_OPTIONS,
  type Currency,
  type Profile,
  type Roadmap as RoadmapPlan,
  type RoadmapEntry,
  type RoadmapInputs,
} from "@/lib/schemas";
import { AuraOrb } from "./Aura";
import { Choice } from "./Choice";
import { LinkedInLearningLinks } from "./LinkedInExplore";

export type RoadmapCareer = { title: string; one_liner: string; skills_to_explore: string[] };

type Props = {
  career: RoadmapCareer;
  profile: Profile;
  /** The saved roadmap for this career, if there is one. */
  entry: RoadmapEntry | null;
  defaults: RoadmapInputs;
  /** Skills finished in an earlier plan, so they aren't taught again. */
  acquired: string[];
  onSave: (entry: RoadmapEntry) => void;
  onBack: () => void;
  onSimulator: () => void;
  onSavePlan: () => void;
};

const COST_STYLE: Record<string, string> = {
  Free: "bg-[#c9ecd9] text-[#103d2a]",
  "Free to audit": "bg-[#cfe6f8] text-[#12405f]",
  Paid: "bg-[#f7d7e3] text-[#6d1c3a]",
  Varies: "bg-[#fbefcc] text-[#5c4a12]",
};

export function Roadmap({ career, profile, entry, defaults, acquired, onSave, onBack, onSimulator, onSavePlan }: Props) {
  const [mode, setMode] = useState<"form" | "loading" | "plan">(entry && !entry.stale ? "plan" : "form");
  const [inputs, setInputs] = useState<RoadmapInputs>(entry?.inputs ?? defaults);
  const [budgetText, setBudgetText] = useState(String((entry?.inputs ?? defaults).budget));
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [mode]);

  const set = <K extends keyof RoadmapInputs>(key: K, value: RoadmapInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }));

  const generate = async () => {
    const budget = parseAmount(budgetText) ?? 0;
    const request = { ...inputs, budget };
    setInputs(request);
    setMode("loading");
    setError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          career: {
            title: career.title,
            one_liner: career.one_liner,
            skills_to_explore: career.skills_to_explore.slice(0, 12),
          },
          inputs: request,
          acquired: acquired.slice(0, 40),
        }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || "Couldn't make your roadmap. Please try again.");
      const plan = RoadmapSchema.parse(data);
      onSave({ career: career.title, inputs: request, plan, done: [], createdAt: Date.now(), stale: false });
      setMode("plan");
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Couldn't make your roadmap. Please try again.");
      setMode("form");
    }
  };

  if (mode === "loading") {
    return (
      <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[460px] flex-col items-center justify-center gap-9 px-7 text-center">
        <AuraOrb state="thinking" className="!w-[min(46vw,190px)]" />
        <div role="status">
          <h1 className="font-serif text-[30px] leading-tight">Mapping your path</h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[16px] leading-relaxed text-ink-soft">
            Fitting steps to your time and budget, and building on what you already have. About 20 seconds.
          </p>
        </div>
      </main>
    );
  }

  if (mode === "plan" && entry) {
    return (
      <PlanView
        entry={entry}
        skills={career.skills_to_explore}
        onToggle={(index) =>
          onSave({
            ...entry,
            done: entry.done.includes(index) ? entry.done.filter((i) => i !== index) : [...entry.done, index].sort(),
          })
        }
        onEdit={() => setMode("form")}
        onBack={onBack}
        onSimulator={onSimulator}
        onSavePlan={onSavePlan}
      />
    );
  }

  return (
    <main className="screen-enter mx-auto w-full max-w-[600px] px-5 pb-16 pt-8">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={entry && !entry.stale ? () => setMode("plan") : onBack}>
        ← {entry && !entry.stale ? "Back to my roadmap" : "My career map"}
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your roadmap</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Plan your path to {career.title}</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        Tell me what you have to work with. I&rsquo;ll suggest small steps that fit your time and budget, using free and
        low-cost learning from many providers.
      </p>
      {entry?.stale && (
        <p className="mt-4 rounded-2xl bg-aura-cream px-4 py-3 text-[14px] leading-snug text-[#5c4a12]">
          Your situation changed since this plan was made. Check the details below and make a fresh one.
        </p>
      )}

      <div className="mt-7 flex flex-col gap-4">
        <Field title="Where are you right now?">
          <Choice
            name="stage"
            label="Where are you right now?"
            options={STAGE_OPTIONS.map((s) => ({ value: s, label: s }))}
            value={inputs.stage}
            onChange={(v) => set("stage", v)}
            size="sm"
          />
        </Field>

        <Field title="What do you already have?" hint="Courses, certificates, projects, jobs or volunteering. I'll build on these.">
          <textarea
            aria-label="What do you already have?"
            rows={4}
            maxLength={3000}
            value={inputs.qualifications}
            onChange={(e) => set("qualifications", e.target.value)}
            placeholder="For example: Intro to Psychology, a group project redesigning an app, a part-time café job"
            className="w-full resize-none rounded-2xl bg-white/75 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/70"
          />
        </Field>

        <Field title="How much time can you give it?">
          <Choice
            name="hours"
            label="Hours per week"
            options={[2, 4, 6, 10, 15, 20].map((h) => ({ value: h, label: `${h} h / week` }))}
            value={inputs.hoursPerWeek}
            onChange={(v) => set("hoursPerWeek", v)}
            size="sm"
          />
          <div className="mt-3">
            <Choice
              name="months"
              label="Plan length"
              options={[3, 6, 9, 12].map((m) => ({ value: m, label: `${m} months` }))}
              value={inputs.months}
              onChange={(v) => set("months", v)}
              size="sm"
            />
          </div>
        </Field>

        <Field title="What can you spend in total?" hint="For the whole plan. Choose zero for free resources only.">
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="currency">
              Currency
            </label>
            <select
              id="currency"
              value={inputs.currency}
              onChange={(e) => set("currency", e.target.value as Currency)}
              className="min-h-11 rounded-full bg-white/75 px-3 text-[15px] font-medium outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="budget">
              Total budget
            </label>
            <input
              id="budget"
              inputMode="numeric"
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              className="min-h-11 w-full min-w-0 flex-1 rounded-full bg-white/75 px-4 text-[15.5px] outline-none"
            />
            <button
              type="button"
              onClick={() => setBudgetText("0")}
              aria-pressed={parseAmount(budgetText) === 0}
              className={`min-h-11 shrink-0 rounded-full px-4 text-[14px] font-medium ${
                parseAmount(budgetText) === 0 ? "bg-ink text-white" : "bg-white/75"
              }`}
            >
              Free only
            </button>
          </div>
        </Field>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-[#f7d7e3] px-4 py-3 text-[14px] text-[#6d1c3a]">
          {error}
        </p>
      )}

      <button className="btn-primary mt-7 w-full" onClick={generate}>
        {entry ? "Make a fresh roadmap" : "Create my roadmap"}
      </button>
    </main>
  );
}

function Field({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-[26px] p-5">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
      {hint && <p className="mt-1 text-[13.5px] leading-snug text-ink-soft">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function PlanView({
  entry,
  skills,
  onToggle,
  onEdit,
  onBack,
  onSimulator,
  onSavePlan,
}: {
  entry: RoadmapEntry;
  skills: string[];
  onToggle: (index: number) => void;
  onEdit: () => void;
  onBack: () => void;
  onSimulator: () => void;
  onSavePlan: () => void;
}) {
  const { plan, inputs, done } = entry;
  const range = formatRange(plan.budget_low, plan.budget_high, inputs.currency);
  const progress = plan.steps.length ? done.length / plan.steps.length : 0;

  return (
    <main className="screen-enter mx-auto w-full max-w-[640px] px-5 pb-16 pt-8">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        ← My career map
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your roadmap</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">{plan.headline}</h1>
      <ul className="mt-4 flex flex-wrap gap-2 text-[13px] font-medium text-ink-soft" aria-label="Plan details">
        {[inputs.stage, `${inputs.months}-month plan`, `${inputs.hoursPerWeek} h / week`, inputs.budget === 0 ? "Free only" : `Budget ${formatMoney(inputs.budget, inputs.currency)}`].map(
          (item) => (
            <li key={item} className="rounded-full bg-white/70 px-3 py-1">
              {item}
            </li>
          ),
        )}
      </ul>
      <p className="mt-4 text-[16.5px] leading-relaxed text-ink-soft">{plan.overview}</p>

      <section className="mt-6 rounded-[26px] bg-[#c9ecd9]/70 p-5" aria-labelledby="this-week">
        <h2 id="this-week" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#103d2a]">
          Start this week
        </h2>
        <p className="mt-2 text-[16px] leading-snug text-[#103d2a]">{plan.first_step_this_week}</p>
      </section>

      <div className="mt-7 flex items-center justify-between gap-3 px-1">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Step by step</h2>
        <span className="text-[13px] text-ink-soft">
          {done.length} of {plan.steps.length} done
        </span>
      </div>
      <div
        className="mx-1 mt-2 h-[3px] overflow-hidden rounded-full bg-ink/10"
        role="progressbar"
        aria-label="Steps done"
        aria-valuemin={0}
        aria-valuemax={plan.steps.length}
        aria-valuenow={done.length}
      >
        <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
      </div>

      <ol className="mt-4 flex flex-col gap-3">
        {plan.steps.map((step, index) => (
          <StepCard key={index} index={index} step={step} done={done.includes(index)} onToggle={() => onToggle(index)} />
        ))}
      </ol>

      <section className="glass mt-6 rounded-[26px] p-5" aria-labelledby="budget-title">
        <h2 id="budget-title" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          Illustrative total learning budget
        </h2>
        <p className="mt-2 font-serif text-[40px] leading-none tracking-[-0.02em]">{range ?? "Not estimated"}</p>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">{plan.budget_note}</p>
        <p className="mt-3 text-[14px] leading-relaxed">
          <span className="font-semibold">Doing it for free: </span>
          <span className="text-ink-soft">{plan.free_path}</span>
        </p>
      </section>

      <section className="glass mt-3 rounded-[26px] p-5">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Your week</h2>
        <p className="mt-2 text-[15px] leading-relaxed">{plan.weekly_rhythm}</p>
      </section>

      {plan.cautions.length > 0 && (
        <section className="mt-3 rounded-[26px] border border-dashed border-ink/20 p-5">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Good to know</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14.5px] leading-snug text-ink-soft">
            {plan.cautions.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </section>
      )}

      <LinkedInLearningLinks skills={skills.slice(0, 8)} />

      <p className="mt-5 px-1 text-[12.5px] leading-relaxed text-ink-soft">
        Suggestions come from general knowledge, not live course listings. Check each provider for current content and
        prices before you sign up.
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <button className="btn-primary w-full" onClick={onSimulator}>
          Compare job offers
        </button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onEdit}>
            Change time or budget
          </button>
          <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onSavePlan}>
            Save my plan
          </button>
        </div>
      </div>
    </main>
  );
}

function StepCard({
  index,
  step,
  done,
  onToggle,
}: {
  index: number;
  step: RoadmapPlan["steps"][number];
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <li className={`glass rounded-[26px] p-5 transition-opacity ${done ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-4">
        <button
          onClick={onToggle}
          aria-pressed={done}
          aria-label={done ? `Mark step ${index + 1} as not done` : `Mark step ${index + 1} as done`}
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold transition-colors ${
            done ? "bg-ink text-white" : "border-2 border-ink/20 bg-white text-ink hover:border-ink/50"
          }`}
        >
          {done ? "✓" : index + 1}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">{step.timeframe}</p>
          <h3 className={`mt-0.5 text-[18px] font-semibold leading-snug tracking-[-0.01em] ${done ? "line-through decoration-ink/30" : ""}`}>
            {step.title}
          </h3>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">{step.description}</p>
          {step.builds_on && (
            <p className="mt-2 inline-block rounded-full bg-aura-lavender/50 px-3 py-1 text-[12.5px] font-medium text-[#3d2f7a]">
              Builds on: {step.builds_on}
            </p>
          )}

          {step.resources.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2">
              {step.resources.map((resource, i) => (
                <li key={i} className="rounded-2xl bg-white/75 px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[14.5px] font-semibold leading-snug">{resource.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${COST_STYLE[resource.cost]}`}>
                      {resource.cost}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-ink-soft">
                    {resource.provider} · {resource.kind}
                  </p>
                  <p className="mt-1 text-[13.5px] leading-snug">{resource.note}</p>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${resource.name} ${resource.provider}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-block text-[13px] font-semibold text-[#3b5bd6] hover:underline"
                  >
                    Search for it ↗
                  </a>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-[13.5px] leading-snug">
            <span className="font-semibold">You&rsquo;ll have: </span>
            <span className="text-ink-soft">{step.outcome}</span>
          </p>
        </div>
      </div>
    </li>
  );
}
