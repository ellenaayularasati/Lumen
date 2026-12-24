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
  type StepFeeling,
} from "@/lib/schemas";
import { AuraOrb } from "./Aura";
import { Choice } from "./Choice";
import { LinkedInLearningLinks } from "./LinkedInExplore";
import { SavePlanSheet } from "./SavePlanSheet";
import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon, ChevronIcon, HeartIcon } from "./Icons";

/** A course or resource they took: "taken", or how it felt once they say. */
type ResourceTaken = NonNullable<RoadmapEntry["resourcesTaken"]>[string];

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
  /** Opens the check-in, to tell Lumen what's finished or changed. */
  onCheckin?: () => void;
  /** Re-check their matches using what they've finished and how it went. */
  onRefreshMatches?: () => void;
  /** "Finish" at the end of the roadmap: offer to save, then wrap up. */
  finish?: { user: { username: string } | null; onSave: () => void; onSkip: () => void };
  /** Shown as "My plan", the home screen after opening a saved plan: their profile on top, a way to the map below. */
  home?: { header: React.ReactNode; footer: React.ReactNode };
};

const COST_STYLE: Record<string, string> = {
  Free: "bg-mint-soft text-mint-ink",
  "Free to audit": "bg-sky-soft text-sky-ink",
  Paid: "bg-pink-soft text-pink-ink",
  Varies: "bg-cream-soft text-cream-ink",
};

export function Roadmap({ career, profile, entry, defaults, acquired, onSave, onBack, onSimulator, onSavePlan, onCheckin, onRefreshMatches, finish, home }: Props) {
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
        onToggle={(index) => {
          const undoing = entry.done.includes(index);
          // Un-ticking a step also forgets how it felt.
          const feelings = { ...(entry.feelings ?? {}) };
          if (undoing) delete feelings[String(index)];
          onSave({
            ...entry,
            done: undoing ? entry.done.filter((i) => i !== index) : [...entry.done, index].sort(),
            feelings,
          });
        }}
        onFeel={(index, feeling) => {
          const feelings = { ...(entry.feelings ?? {}) };
          if (feeling) feelings[String(index)] = feeling;
          else delete feelings[String(index)];
          onSave({ ...entry, feelings });
        }}
        onResource={(key, value) => {
          const resourcesTaken = { ...(entry.resourcesTaken ?? {}) };
          if (value) resourcesTaken[key] = value;
          else delete resourcesTaken[key];
          onSave({ ...entry, resourcesTaken });
        }}
        onCheckin={onCheckin}
        onRefreshMatches={onRefreshMatches}
        finish={finish}
        onEdit={() => setMode("form")}
        onBack={onBack}
        onSimulator={onSimulator}
        onSavePlan={onSavePlan}
        home={home}
      />
    );
  }

  return (
    <main className="screen-enter mx-auto w-full max-w-[600px] px-5 pb-16 pt-8">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={entry && !entry.stale ? () => setMode("plan") : onBack}>
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />{entry && !entry.stale ? "Back to my roadmap" : "My career map"}
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your roadmap</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Plan your path to {career.title}</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        Tell me what you have to work with. I&rsquo;ll suggest small steps that fit your time and budget, using free and
        low-cost learning from many providers.
      </p>
      {entry?.stale && (
        <p className="mt-4 rounded-2xl bg-aura-cream px-4 py-3 text-[14px] leading-snug text-cream-ink">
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
        <p role="alert" className="mt-5 rounded-2xl bg-pink-soft px-4 py-3 text-[14px] text-pink-ink">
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
  home,
  onFeel,
  onResource,
  onCheckin,
  onRefreshMatches,
  finish,
}: {
  onRefreshMatches?: () => void;
  finish?: Props["finish"];
  home?: Props["home"];
  onFeel: (index: number, feeling: StepFeeling | null) => void;
  onResource: (key: string, value: ResourceTaken | null) => void;
  onCheckin?: () => void;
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
  const [askSave, setAskSave] = useState(false);
  // One step open at a time: the first one not done yet.
  const [openStep, setOpenStep] = useState<number | null>(() => {
    const next = plan.steps.findIndex((_, i) => !done.includes(i));
    return next === -1 ? null : next;
  });
  // The item they just rated: we ask whether to stay on this path or look at others.
  const [pathAsk, setPathAsk] = useState<{ key: string; feeling: StepFeeling } | null>(null);
  const changePath = onRefreshMatches ?? onBack;
  const pathCheck = (key: string) =>
    pathAsk?.key === key ? (
      <PathCheck
        career={entry.career}
        feeling={pathAsk.feeling}
        canRefresh={Boolean(onRefreshMatches)}
        onStay={() => setPathAsk(null)}
        onChange={() => {
          setPathAsk(null);
          changePath();
        }}
      />
    ) : null;

  return (
    <main className="screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 pt-8 sm:px-5">
      {home ? (
        home.header
      ) : (
        <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
          <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />My career map
        </button>
      )}
      <p className={`${home ? "mt-8" : "mt-4"} text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft`}>Your roadmap</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">{plan.headline}</h1>
      <p className="mt-3 text-[14px] text-ink-soft">
        {[inputs.stage, `${inputs.months}-month plan`, `${inputs.hoursPerWeek} h / week`, inputs.budget === 0 ? "Free only" : `Budget ${formatMoney(inputs.budget, inputs.currency)}`].join(" · ")}
      </p>
      <p className="mt-4 text-[16.5px] leading-relaxed text-ink-soft">{plan.overview}</p>

      <section className="mt-6 rounded-[26px] bg-mint-soft/70 p-5" aria-labelledby="this-week">
        <h2 id="this-week" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-mint-ink">
          Start this week
        </h2>
        <p className="mt-2 text-[16px] leading-snug text-mint-ink">{plan.first_step_this_week}</p>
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
          <StepCard
            key={index}
            index={index}
            step={step}
            done={done.includes(index)}
            open={openStep === index}
            onOpen={() => setOpenStep(openStep === index ? null : index)}
            feeling={entry.feelings?.[String(index)] ?? null}
            resourcesTaken={entry.resourcesTaken ?? {}}
            onToggle={() => {
              // Ticking a step opens it, so they can say how it went.
              if (!done.includes(index)) setOpenStep(index);
              onToggle(index);
            }}
            onFeel={(feeling) => {
              onFeel(index, feeling);
              setPathAsk(feeling ? { key: `step:${index}`, feeling } : null);
            }}
            onResource={(key, value) => {
              onResource(key, value);
              setPathAsk(value && value !== "taken" ? { key: `res:${key}`, feeling: value } : null);
            }}
            pathCheck={pathCheck}
          />
        ))}
      </ol>

      {(onRefreshMatches || onCheckin) && (() => {
        const rated =
          Object.keys(entry.feelings ?? {}).length + Object.values(entry.resourcesTaken ?? {}).filter((v) => v !== "taken").length;
        const progressCount = done.length + Object.keys(entry.resourcesTaken ?? {}).length;
        return (
          <section className="mt-10" aria-labelledby="refresh-matches">
            <h2 id="refresh-matches" className="text-[19px] font-semibold tracking-[-0.01em]">
              Do your matches still fit?
            </h2>
            <p className="mt-1 text-[14.5px] leading-snug text-ink-soft">
              {progressCount === 0
                ? "Tick off what you finish and say how it went. Then refresh to see if your matches change."
                : `You've finished ${progressCount} ${progressCount === 1 ? "thing" : "things"}${rated ? ` and said how ${rated === 1 ? "one" : `${rated}`} went` : ""}.`}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              {onRefreshMatches && (
                <button className="btn-primary flex-1" disabled={progressCount === 0} onClick={onRefreshMatches}>
                  Refresh my matches
                </button>
              )}
              {onCheckin && (
                <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onCheckin}>
                  Something changed?
                </button>
              )}
            </div>
          </section>
        );
      })()}

      <details className="group mt-10 border-t border-ink/10">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
          More about this plan
          <ChevronIcon className="shrink-0 rotate-90 text-ink-soft transition-transform group-open:-rotate-90" />
        </summary>
        <div className="flex flex-col gap-6 pb-4">
          <div>
            <h3 className="text-[14px] font-semibold">Budget: {range ?? "not estimated"}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{plan.budget_note}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">For free: </span>
              {plan.free_path}
            </p>
          </div>
          <div>
            <h3 className="text-[14px] font-semibold">Your week</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{plan.weekly_rhythm}</p>
          </div>
          {plan.cautions.length > 0 && (
            <div>
              <h3 className="text-[14px] font-semibold">Good to know</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-[14px] leading-snug text-ink-soft">
                {plan.cautions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          <LinkedInLearningLinks skills={skills.slice(0, 8)} />
          <p className="text-[12.5px] leading-relaxed text-ink-soft">
            Suggestions come from general knowledge, not live course listings. Check each provider for current content and
            prices before you sign up.
          </p>
        </div>
      </details>

      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-ink/10 pt-3 text-[14px] font-semibold">
        <button className="min-h-11 hover:underline" onClick={onSavePlan}>
          Save my plan
        </button>
        <button className="min-h-11 hover:underline" onClick={onEdit}>
          Change time or budget
        </button>
        <button className="min-h-11 hover:underline" onClick={onSimulator}>
          Compare job offers
        </button>
      </div>

      {home?.footer}

      {finish && (
        <div className="mt-8 border-t border-ink/10 pt-6">
          <button className="btn-primary w-full" onClick={() => setAskSave(true)}>
            Finish
          </button>
          <p className="mt-2 text-center text-[12.5px] text-ink-soft">Wrap up here. You can save your plan first.</p>
        </div>
      )}
      {finish && askSave && (
        <SavePlanSheet
          user={finish.user}
          onSave={() => {
            setAskSave(false);
            finish.onSave();
          }}
          onSkip={() => {
            setAskSave(false);
            finish.onSkip();
          }}
          onClose={() => setAskSave(false)}
        />
      )}
    </main>
  );
}

/**
 * "Taken it" on a suggested course or resource. Once taken, asks how it went, so the plan
 * can lean towards what they liked.
 */
function ResourceTakenControl({
  name,
  value,
  onChange,
}: {
  name: string;
  value: ResourceTaken | null;
  onChange: (value: ResourceTaken | null) => void;
}) {
  return (
    <button
      aria-pressed={value !== null}
      aria-label={value ? `Taken: ${name}` : `I've taken ${name}`}
      onClick={() => onChange(value ? null : "taken")}
      className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
        value ? "bg-aura-mint text-mint-ink" : "bg-black/5 text-ink hover:bg-black/10"
      }`}
    >
      <CheckIcon width={14} height={14} className="shrink-0" />
      {value ? "Taken" : "I've taken this"}
    </button>
  );
}

/** Once a course is marked taken: did they like it? */
function ResourceFeeling({
  name,
  value,
  onChange,
}: {
  name: string;
  value: ResourceTaken;
  onChange: (value: ResourceTaken | null) => void;
}) {
  return (
    <div className="mt-2.5" role="group" aria-label={`Did you like ${name}?`}>
      <p className="text-[13px] font-medium text-ink-soft">{value === "taken" ? "Did you like it?" : "Thanks, noted."}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {FEELING_OPTIONS.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value}
              aria-pressed={on}
              onClick={() => onChange(on ? "taken" : o.value)}
              className={`min-h-8 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                on ? o.on : "bg-black/5 text-ink hover:bg-black/10"
              }`}
            >
              {o.value === "loved" && <HeartIcon width={13} height={13} className="mr-1 inline-block align-[-2px]" />}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** After they rate a step or course: keep going on this path, or see whether others fit better now. */
function PathCheck({
  career,
  feeling,
  canRefresh,
  onStay,
  onChange,
}: {
  career: string;
  feeling: StepFeeling;
  canRefresh: boolean;
  onStay: () => void;
  onChange: () => void;
}) {
  const question =
    feeling === "disliked"
      ? `That's useful to know. Do you still want to stay on the ${career} path?`
      : feeling === "okay"
        ? `Do you want to keep going with ${career}, or look at other paths?`
        : `Glad you enjoyed it! Keep going with ${career}?`;
  return (
    <div className="mt-3 rounded-2xl bg-sky-soft px-4 py-3" role="group" aria-label="Stay on this path or change?">
      <p className="text-[14px] font-semibold leading-snug text-sky-ink">{question}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          onClick={onStay}
          className="min-h-9 whitespace-nowrap rounded-full bg-ink px-4 text-[13px] font-semibold text-white"
        >
          Stay on this path
        </button>
        <button
          onClick={onChange}
          className="min-h-9 whitespace-nowrap rounded-full bg-white/80 px-4 text-[13px] font-semibold text-ink hover:bg-white"
        >
          {canRefresh ? "See if other paths fit better" : "Look at other paths"}
        </button>
      </div>
    </div>
  );
}

const FEELING_OPTIONS: { value: StepFeeling; label: string; on: string }[] = [
  { value: "loved", label: "Loved it", on: "bg-aura-pink text-pink-ink" },
  { value: "okay", label: "It was okay", on: "bg-aura-sky text-sky-ink" },
  { value: "disliked", label: "Didn't enjoy it", on: "bg-ink/80 text-white" },
];

function StepCard({
  index,
  step,
  done,
  open,
  onOpen,
  feeling,
  resourcesTaken,
  onToggle,
  onFeel,
  onResource,
  pathCheck,
}: {
  pathCheck: (key: string) => React.ReactNode;
  index: number;
  step: RoadmapPlan["steps"][number];
  done: boolean;
  /** Only one step is open at a time, to keep the list short. */
  open: boolean;
  onOpen: () => void;
  feeling: StepFeeling | null;
  resourcesTaken: Record<string, ResourceTaken>;
  onToggle: () => void;
  onFeel: (feeling: StepFeeling | null) => void;
  onResource: (key: string, value: ResourceTaken | null) => void;
}) {
  const feelingLabel = FEELING_OPTIONS.find((o) => o.value === feeling)?.label;
  return (
    <li className="glass rounded-[24px]">
      <div className="flex items-center gap-4 p-4 sm:px-5">
        <button
          onClick={onToggle}
          aria-pressed={done}
          aria-label={done ? `Mark step ${index + 1} as not done` : `Mark step ${index + 1} as done`}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold transition-colors ${
            done ? "bg-ink text-white" : "border-2 border-ink/20 bg-white text-ink hover:border-ink/50"
          }`}
        >
          {done ? <CheckIcon width={16} height={16} className="shrink-0" /> : index + 1}
        </button>
        <button onClick={onOpen} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
              {step.timeframe}
              {done && feelingLabel ? ` · ${feelingLabel}` : ""}
            </span>
            <span
              className={`mt-0.5 block text-[17px] font-semibold leading-snug tracking-[-0.01em] ${done ? "text-ink-soft line-through decoration-ink/30" : ""}`}
            >
              {step.title}
            </span>
          </span>
          <ChevronIcon className={`shrink-0 text-ink-soft transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
        </button>
      </div>

      {open && (
        <div className="px-4 pb-5 sm:px-5 sm:pl-[4.75rem]">
          {done && (
            <div className="mb-4 rounded-2xl bg-mint-soft/70 px-4 py-3" role="group" aria-label={`How did step ${index + 1} go?`}>
              <p className="text-[14px] font-semibold text-mint-ink">
                {feeling ? "Thanks, I'll use this to shape what comes next." : "Nice, you finished this! How did you find it?"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FEELING_OPTIONS.map((o) => {
                  const on = feeling === o.value;
                  return (
                    <button
                      key={o.value}
                      aria-pressed={on}
                      onClick={() => onFeel(on ? null : o.value)}
                      className={`min-h-9 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                        on ? o.on : "bg-white/80 text-ink hover:bg-white"
                      }`}
                    >
                      {o.value === "loved" && <HeartIcon width={14} height={14} className="mr-1 inline-block align-[-2px]" />}
                      {o.label}
                    </button>
                  );
                })}
              </div>
              {pathCheck(`step:${index}`)}
            </div>
          )}

          <p className="text-[15px] leading-relaxed text-ink-soft">{step.description}</p>
          {step.builds_on && <p className="mt-2 text-[13.5px] text-ink-soft">Builds on: {step.builds_on}</p>}

          {step.resources.length > 0 && (
            <ul className="mt-4 divide-y divide-ink/8 border-y border-ink/8">
              {step.resources.map((resource, i) => {
                const key = `${index}:${i}`;
                const taken = resourcesTaken[key] ?? null;
                return (
                  <li key={i} className="py-3.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[15px] font-semibold leading-snug">{resource.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${COST_STYLE[resource.cost]}`}>
                        {resource.cost}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13.5px] leading-snug text-ink-soft">
                      {resource.note} <span className="whitespace-nowrap">({resource.provider})</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <ResourceTakenControl name={resource.name} value={taken} onChange={(value) => onResource(key, value)} />
                      <a
                        href={`https://www.google.com/search?q=${encodeURIComponent(`${resource.name} ${resource.provider}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[13px] font-semibold text-link hover:underline"
                      >
                        Search for it <ArrowUpRightIcon width={14} height={14} className="inline-block shrink-0 align-[-3px]" />
                      </a>
                    </div>
                    {taken && <ResourceFeeling name={resource.name} value={taken} onChange={(value) => onResource(key, value)} />}
                    {pathCheck(`res:${key}`)}
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 text-[14px] leading-snug">
            <span className="font-semibold">You&rsquo;ll have: </span>
            <span className="text-ink-soft">{step.outcome}</span>
          </p>
        </div>
      )}
    </li>
  );
}
