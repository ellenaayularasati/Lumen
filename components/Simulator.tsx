"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney, formatRange } from "@/lib/money";
import { compare, FACTOR_LABELS, remaining, weeklyHours } from "@/lib/simulate";
import {
  CURRENCIES,
  LEVEL3,
  SIM_FACTORS,
  type Currency,
  type Dimension,
  type LivingCost,
  type SimOption,
  type SimulatorState,
} from "@/lib/schemas";
import { Choice } from "./Choice";
import { ArrowLeftIcon, CheckIcon, ChevronIcon, CloseIcon, PlusIcon } from "./Icons";

const LETTERS = ["A", "B", "C"];

/** New option card, pre-set to the next suggested career when there is one. */
export function blankOption(index: number, careers: string[] = []): SimOption {
  return {
    label: careers[index] ?? `Job ${LETTERS[index]}`,
    city: "",
    pay: "",
    costs: "",
    costsSource: "",
    costsNote: "",
    paySource: "",
    payNote: "",
    hours: "40",
    commute: "",
    stress: "",
    family: "",
    growth: "",
  };
}

/** Starting point, with importance nudged by what the person said matters most. */
export function defaultSimulator(priorities: (Dimension | null)[], currency: Currency, careers: string[] = []): SimulatorState {
  const matters = (...dims: Dimension[]) => dims.some((d) => priorities.includes(d));
  return {
    currency,
    options: [blankOption(0, careers), blankOption(1, careers)],
    weights: {
      money: matters("financial") ? "high" : "medium",
      time: matters("lifestyle") ? "high" : "medium",
      stress: matters("lifestyle") ? "high" : "medium",
      family: matters("life_vision") ? "high" : "medium",
      growth: matters("skills", "interest") ? "high" : "medium",
    },
  };
}

type Example = Pick<SimOption, "pay" | "paySource" | "payNote" | "commuteSource" | "commuteNote" | "costs" | "costsSource" | "costsNote" | "hours" | "commute" | "stress" | "family" | "growth">;
const EXAMPLE: Example[] = [
  { pay: "3200", costs: "1900", costsSource: "manual", costsNote: "", paySource: "manual", payNote: "", commuteSource: "manual", commuteNote: "", hours: "50", commute: "45", stress: "high", family: "no", growth: "high" },
  { pay: "2800", costs: "900", costsSource: "manual", costsNote: "", paySource: "manual", payNote: "", commuteSource: "manual", commuteNote: "", hours: "40", commute: "15", stress: "medium", family: "yes", growth: "medium" },
  { pay: "3000", costs: "1500", costsSource: "manual", costsNote: "", paySource: "manual", payNote: "", commuteSource: "manual", commuteNote: "", hours: "45", commute: "30", stress: "medium", family: "partly", growth: "high" },
];

/** Old sessions started with placeholder names like "City A"; treat those as empty. */
const isPlaceholderCity = (city: string) => /^city [abc]$/i.test(city.trim());

type Props = {
  state: SimulatorState;
  careers: string[];
  onChange: (state: SimulatorState) => void;
  onBack: () => void;
};

export function Simulator({ state, careers, onChange, onBack }: Props) {
  const { currency, options, weights } = state;
  const setOption = (index: number, patch: Partial<SimOption>) =>
    onChange({ ...state, options: options.map((o, i) => (i === index ? { ...o, ...patch } : o)) });

  const leftovers = options.map(remaining);
  const hours = options.map(weeklyHours);
  const result = compare(state);
  const name = (i: number) => options[i].label.trim() || `Job ${LETTERS[i]}`;

  return (
    <main className="screen-enter mx-auto w-full max-w-[860px] px-4 pb-16 pt-8 sm:px-5">
      <div className="mx-auto max-w-[640px]">
        <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
          <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />My career map
        </button>
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Lifestyle simulator</p>
        <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Which opportunity gives you a better life?</h1>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          Compare offers or ideas side by side. Not just the salary: what&rsquo;s left each month, and how each job
          fits the rest of your life.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <label htmlFor="sim-currency" className="text-[14px] font-medium text-ink-soft">
            Monthly amounts in
          </label>
          <select
            id="sim-currency"
            value={currency}
            onChange={(e) => onChange({ ...state, currency: e.target.value as Currency })}
            className="min-h-10 rounded-full bg-white/80 px-3 text-[14.5px] font-medium outline-none"
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            className="btn-quiet !min-h-10 !px-3 !text-[13.5px] text-ink-soft"
            onClick={() =>
              onChange({
                ...state,
                options: options.map((o, i) => ({ ...o, ...EXAMPLE[i] })),
              })
            }
          >
            Fill in example numbers
          </button>
        </div>
      </div>

      <div className={`mt-6 grid gap-3 ${options.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {options.map((option, index) => (
          <OptionCard
            key={index}
            index={index}
            option={option}
            currency={currency}
            careers={careers}
            onChange={(patch) => setOption(index, patch)}
            onRemove={options.length > 2 ? () => onChange({ ...state, options: options.filter((_, i) => i !== index) }) : undefined}
          />
        ))}
      </div>
      {options.length < 3 && (
        <button
          className="btn-quiet mx-auto mt-3 flex text-ink-soft"
          onClick={() => onChange({ ...state, options: [...options, blankOption(options.length, careers)] })}
        >
          <PlusIcon width={16} height={16} /> Add a third option
        </button>
      )}

      <div className="mx-auto mt-6 max-w-[640px]">
        {/* Money left over */}
        <section className="glass rounded-[26px] p-5" aria-labelledby="left-over">
          <h2 id="left-over" className="text-[17px] font-semibold tracking-[-0.01em]">
            Money left over each month
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-soft">Take-home pay minus living costs.</p>
          <LeftoverBars names={options.map((_, i) => name(i))} values={leftovers} currency={currency} />
          <p className="mt-4 text-[15px] leading-snug">{leftoverSentence(options.map((_, i) => name(i)), leftovers, currency)}</p>
        </section>

        {/* Importance */}
        <section className="glass mt-3 rounded-[26px] p-5" aria-labelledby="weights">
          <h2 id="weights" className="text-[17px] font-semibold tracking-[-0.01em]">
            How much does each matter to you?
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-soft">Set from what you told me. Change anything that&rsquo;s off.</p>
          <div className="mt-4 flex flex-col gap-3">
            {SIM_FACTORS.map((factor) => (
              <div key={factor} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-medium">{FACTOR_LABELS[factor].title}</p>
                  <p className="text-[12.5px] text-ink-soft">{FACTOR_LABELS[factor].help}</p>
                </div>
                <Choice
                  name={`weight-${factor}`}
                  label={`How much ${FACTOR_LABELS[factor].title} matters`}
                  options={LEVEL3.map((l) => ({ value: l, label: l[0].toUpperCase() + l.slice(1) }))}
                  value={weights[factor]}
                  onChange={(v) => onChange({ ...state, weights: { ...weights, [factor]: v } })}
                  size="sm"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Side by side */}
        <section className="glass mt-3 overflow-x-auto rounded-[26px] p-5" aria-labelledby="side-by-side">
          <h2 id="side-by-side" className="text-[17px] font-semibold tracking-[-0.01em]">
            Side by side
          </h2>
          <table className="mt-3 w-full min-w-[340px] border-separate border-spacing-y-1.5 text-left text-[14px]">
            <thead>
              <tr>
                <th scope="col" className="pb-1 font-medium text-ink-soft">
                  <span className="sr-only">Factor</span>
                </th>
                {options.map((_, i) => (
                  <th key={i} scope="col" className="pb-1 font-semibold">
                    {name(i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.factors.map(({ factor, winners }) => (
                <tr key={factor}>
                  <th scope="row" className="pr-3 font-medium text-ink-soft">
                    {FACTOR_LABELS[factor].title}
                  </th>
                  {options.map((option, i) => {
                    const best = winners.includes(i);
                    return (
                      <td key={i} className={`rounded-xl px-2.5 py-2 ${best ? "bg-mint-soft text-mint-ink" : "bg-white/60"}`}>
                        {cellText(factor, option, leftovers[i], hours[i], currency)}
                        {best && <span className="flex items-center gap-0.5 text-[11.5px] font-semibold"><CheckIcon width={13} height={13} className="shrink-0" />Better</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Overall */}
        <section className="mt-3 rounded-[26px] bg-feature p-5 text-on-feature" aria-labelledby="overall" aria-live="polite">
          <h2 id="overall" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-on-feature/60">
            Overall, for you
          </h2>
          <p className="mt-2 font-serif text-[26px] leading-tight">{overallHeadline(result, name)}</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-on-feature/75">{overallReason(result, name, weights)}</p>
          {result.missing.length > 0 && (
            <p className="mt-2 text-[13px] text-on-feature/55">
              Not compared yet: {result.missing.map((f) => FACTOR_LABELS[f].title.toLowerCase()).join(", ")}. Fill these in for
              every option to include them.
            </p>
          )}
        </section>

        <p className="mt-5 px-1 text-[12.5px] leading-relaxed text-ink-soft">
          Lumen doesn&rsquo;t look up salaries or living costs, so this only uses the numbers you enter. Use take-home pay
          (after tax) from real offers or job ads, and local cost-of-living figures. It&rsquo;s a prompt for reflection,
          not an answer.
        </p>
      </div>
    </main>
  );
}

function OptionCard({
  index,
  option,
  currency,
  careers,
  onChange,
  onRemove,
}: {
  index: number;
  option: SimOption;
  currency: Currency;
  careers: string[];
  onChange: (patch: Partial<SimOption>) => void;
  onRemove?: () => void;
}) {
  const left = remaining(option);
  const id = (field: string) => `opt-${index}-${field}`;
  const estimates = useEstimates(option, currency, onChange);
  return (
    <section className="glass rounded-[26px] p-5" aria-label={`Option ${LETTERS[index]}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <JobPicker id={id("label")} label={option.label} careers={careers} onChange={(label) => onChange({ label })} />
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            aria-label={`Remove ${option.label || "this option"}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-black/8"
          >
            <CloseIcon width={15} height={15} />
          </button>
        )}
      </div>

      <CityInput id={id("city")} option={option} onChange={onChange} onCommit={(city) => estimates.run({ city })} />
      {cityOf(option) && (
        <WhereInCity
          idPrefix={id("")}
          option={option}
          onChange={onChange}
          // Wait a tick so the picked area is saved before estimating with it.
          onCommit={() => window.setTimeout(() => estimates.run(), 0)}
        />
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <NumberField
          id={id("pay")}
          label="Take-home pay"
          suffix="/ month"
          value={option.pay}
          busy={estimates.pay.status === "loading"}
          onChange={(pay) => onChange({ pay, paySource: pay.trim() ? "manual" : "", payNote: "" })}
        />
        <NumberField
          id={id("costs")}
          label="Living costs"
          suffix="/ month"
          value={option.costs}
          busy={estimates.costs.status === "loading"}
          onChange={(costs) => onChange({ costs, costsSource: costs.trim() ? "manual" : "", costsNote: "" })}
        />
      </div>
      <EstimateHints option={option} estimates={estimates} />
      <p className="mt-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-[14px]">
        Left over:{" "}
        <span className="font-semibold">{left === null ? "—" : formatMoney(left, currency)}</span>
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <NumberField id={id("hours")} label="Work hours" suffix="/ week" value={option.hours} placeholder="Hours" onChange={(hours) => onChange({ hours })} />
        <NumberField
          id={id("commute")}
          label="Commute"
          suffix="min, one way"
          value={option.commute}
          placeholder="Minutes"
          busy={estimates.commute.status === "loading"}
          onChange={(commute) => onChange({ commute, commuteSource: commute.trim() ? "manual" : "", commuteNote: "" })}
        />
      </div>
      <div className="mt-1.5 px-1 text-[12px] leading-snug text-ink-soft" aria-live="polite">
        <Hint
          name="Commute"
          status={estimates.commute}
          source={option.commuteSource ?? ""}
          note={option.commuteNote ?? ""}
          idle={
            option.homeArea?.trim() && option.workArea?.trim()
              ? "Commute: door to door, one way."
              : cityOf(option)
                ? "Add where you'd live and work above and I'll estimate your commute."
                : "Commute: door to door, one way."
          }
          loading="Estimating your commute…"
          canEstimate={!!option.homeArea?.trim() && !!option.workArea?.trim()}
          action="Estimate my commute"
          onEstimate={() => estimates.run({ force: "commute" })}
        />
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <Rating label="Stress" name={id("stress")} value={option.stress} options={[["low", "Low"], ["medium", "Medium"], ["high", "High"]]} onChange={(stress) => onChange({ stress: stress as SimOption["stress"] })} />
        <Rating label="Near family & friends" name={id("family")} value={option.family} options={[["yes", "Yes"], ["partly", "Partly"], ["no", "No"]]} onChange={(family) => onChange({ family: family as SimOption["family"] })} />
        <Rating label="Career growth" name={id("growth")} value={option.growth} options={[["low", "Low"], ["medium", "Medium"], ["high", "High"]]} onChange={(growth) => onChange({ growth: growth as SimOption["growth"] })} />
      </div>
    </section>
  );
}

const CUSTOM = "__custom";

/** Dropdown of the careers from the person's map, plus "Something else" for typing any job. */
function JobPicker({
  id,
  label,
  careers,
  onChange,
}: {
  id: string;
  label: string;
  careers: string[];
  onChange: (label: string) => void;
}) {
  const [custom, setCustom] = useState(careers.length === 0 || !careers.includes(label));
  const textInput = (
    <input
      id={careers.length ? `${id}-custom` : id}
      value={label}
      maxLength={80}
      autoFocus={careers.length > 0}
      placeholder="Type a job title"
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-transparent text-[19px] font-semibold tracking-[-0.01em] outline-none placeholder:text-ink-soft/50"
    />
  );

  if (careers.length === 0) {
    return (
      <>
        <label htmlFor={id} className="sr-only">
          Job or role
        </label>
        {textInput}
      </>
    );
  }

  return (
    <>
      <label htmlFor={id} className="sr-only">
        Choose a job from your career map
      </label>
      <div className="relative">
        <select
          id={id}
          value={custom ? CUSTOM : label}
          onChange={(e) => {
            const value = e.target.value;
            if (value === CUSTOM) {
              setCustom(true);
              onChange("");
            } else {
              setCustom(false);
              onChange(value);
            }
          }}
          className="w-full cursor-pointer appearance-none truncate rounded-xl bg-transparent py-0.5 pr-8 text-[19px] font-semibold tracking-[-0.01em] outline-none focus-visible:outline-2 focus-visible:outline-[#5b7cf7]"
        >
          <optgroup label="From your career map">
            {careers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </optgroup>
          <option value={CUSTOM}>Something else…</option>
        </select>
        <ChevronIcon
          width={16}
          height={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 rotate-90 text-ink-soft"
        />
      </div>
      {custom && (
        <>
          <label htmlFor={`${id}-custom`} className="sr-only">
            Job title
          </label>
          <div className="mt-1.5 rounded-xl bg-white/70 px-2.5 py-1">{textInput}</div>
        </>
      )}
    </>
  );
}

function NumberField({
  id,
  label,
  suffix,
  value,
  busy = false,
  placeholder = "Type amount",
  onChange,
}: {
  id: string;
  label: string;
  suffix: string;
  value: string;
  busy?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label htmlFor={id} className="field block cursor-text rounded-2xl bg-white/70 px-3 py-2">
      <span className="block text-[12px] font-medium text-ink-soft">
        {label} <span className="font-normal">{suffix}</span>
      </span>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        maxLength={15}
        placeholder={busy ? "Estimating…" : placeholder}
        aria-busy={busy || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent text-[16px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft/50"
      />
    </label>
  );
}

type EstimateField = "pay" | "costs" | "commute";
type FieldStatus = { status: "idle" | "loading" | "done" | "unknown" | "error"; message: string };

type Estimates = {
  pay: FieldStatus;
  costs: FieldStatus;
  commute: FieldStatus;
  /** Estimate for a city (defaults to the card's). `force` replaces a number the person typed. */
  run: (opts?: { city?: string; force?: EstimateField }) => void;
};

const IDLE: FieldStatus = { status: "idle", message: "" };
const realRole = (label: string) => (/^job [abc]$/i.test(label.trim()) ? "" : label.trim());
const cityOf = (option: SimOption) => (isPlaceholderCity(option.city) ? "" : option.city.trim());

/**
 * Once a city is chosen, ask the server for rough estimates of living costs and of
 * take-home pay for this job there, and fill them in. A number the person typed is
 * never replaced unless they ask. Re-estimates when the currency or job changes.
 */
function useEstimates(option: SimOption, currency: Currency, onChange: (patch: Partial<SimOption>) => void): Estimates {
  const [pay, setPay] = useState<FieldStatus>(IDLE);
  const [costs, setCosts] = useState<FieldStatus>(IDLE);
  const [commute, setCommute] = useState<FieldStatus>(IDLE);
  const latest = useRef({ option, onChange, currency });
  latest.current = { option, onChange, currency };
  const request = useRef<AbortController | null>(null);

  const run = useRef((opts: { city?: string; force?: EstimateField } = {}) => {
    const { option: current, currency: cur } = latest.current;
    const city = (opts.city ?? cityOf(current)).trim();
    if (city.length < 2) return;
    const role = realRole(current.label);
    const wantCosts = current.costsSource !== "manual" || opts.force === "costs";
    const wantPay = !!role && (current.paySource !== "manual" || opts.force === "pay");
    const homeArea = current.homeArea?.trim() ?? "";
    const workArea = current.workArea?.trim() ?? "";
    const wantCommute = !!homeArea && !!workArea && (current.commuteSource !== "manual" || opts.force === "commute");
    if (!wantCosts && !wantPay && !wantCommute) return;

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (wantCosts) setCosts({ status: "loading", message: "" });
    if (wantPay) setPay({ status: "loading", message: "" });
    if (wantCommute) setCommute({ status: "loading", message: "" });

    fetch("/api/living-cost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city,
        currency: cur,
        role: wantPay ? role : null,
        homeArea: homeArea || null,
        workArea: workArea || null,
        transport: current.transport || null,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || "Couldn't get an estimate.");
        return data as LivingCost;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const now = latest.current.option;
        const patch: Partial<SimOption> = {};
        // A number typed while we waited wins, unless they asked for the estimate.
        if (wantCosts) {
          if (!data.known || data.typical === null) {
            setCosts({ status: "unknown", message: data.note || `I couldn't estimate living costs for "${city}". Try a clearer city name, or type your own number.` });
          } else if (now.costsSource !== "manual" || opts.force === "costs") {
            const range = formatRange(data.low, data.high, cur);
            Object.assign(patch, {
              costs: String(Math.round(data.typical)),
              costsSource: "estimate",
              costsNote: `${range ? `About ${range} in ${city}.` : ""} ${data.note}`.trim(),
            });
            setCosts({ status: "done", message: "" });
          } else setCosts(IDLE);
        }
        if (wantPay) {
          if (!data.pay_known || data.pay_typical === null) {
            setPay({ status: "unknown", message: data.pay_note || `I couldn't estimate pay for ${role} in ${city}. Type your own number.` });
          } else if (now.paySource !== "manual" || opts.force === "pay") {
            const range = formatRange(data.pay_low, data.pay_high, cur);
            Object.assign(patch, {
              pay: String(Math.round(data.pay_typical)),
              paySource: "estimate",
              payNote: `${range ? `About ${range} after tax, early career, in ${city}.` : ""} ${data.pay_note}`.trim(),
            });
            setPay({ status: "done", message: "" });
          } else setPay(IDLE);
        }
        if (wantCommute) {
          if (!data.commute_known || data.commute_minutes === null) {
            setCommute({ status: "unknown", message: data.commute_note || "I couldn't estimate this commute. Type your own minutes." });
          } else if (now.commuteSource !== "manual" || opts.force === "commute") {
            Object.assign(patch, {
              commute: String(Math.round(data.commute_minutes)),
              commuteSource: "estimate",
              commuteNote: data.commute_note,
            });
            setCommute({ status: "done", message: "" });
          } else setCommute(IDLE);
        }
        if (Object.keys(patch).length) latest.current.onChange(patch);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const failed: FieldStatus = { status: "error", message: error instanceof Error ? error.message : "Couldn't get an estimate." };
        if (wantCosts) setCosts(failed);
        if (wantPay) setPay(failed);
        if (wantCommute) setCommute(failed);
      });
  }).current;

  // Re-estimate when the currency, job or way of getting to work changes (not on first load).
  const role = realRole(option.label);
  const transport = option.transport ?? "";
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const timer = window.setTimeout(() => run(), 700);
    return () => window.clearTimeout(timer);
  }, [currency, role, transport, run]);

  useEffect(() => () => request.current?.abort(), []);

  return { pay, costs, commute, run };
}

function EstimateHints({ option, estimates }: { option: SimOption; estimates: Estimates }) {
  const city = cityOf(option);
  const role = realRole(option.label);
  return (
    <div className="mt-1.5 flex flex-col gap-1.5 px-1 text-[12px] leading-snug text-ink-soft" aria-live="polite">
      <Hint
        name="Pay"
        status={estimates.pay}
        source={option.paySource ?? ""}
        note={option.payNote ?? ""}
        idle={city ? (role ? "Take-home pay: after tax, per month." : "Pick a job to estimate pay.") : "Take-home pay: after tax. Add a city and I'll estimate it."}
        loading={`Estimating pay for ${role} in ${city}…`}
        canEstimate={!!city && !!role}
        action={`Estimate pay for ${role}`}
        onEstimate={() => estimates.run({ force: "pay" })}
      />
      <Hint
        name="Living costs"
        status={estimates.costs}
        source={option.costsSource ?? ""}
        note={option.costsNote ?? ""}
        idle={city ? "Living costs: rent, food, transport, bills." : "Living costs: rent, food, transport, bills. Add a city and I'll estimate them."}
        loading={`Estimating living costs in ${city}…`}
        canEstimate={!!city}
        action={`Estimate costs for ${city}`}
        onEstimate={() => estimates.run({ force: "costs" })}
      />
    </div>
  );
}

function Hint({
  name,
  status,
  source,
  note,
  idle,
  loading,
  canEstimate,
  action,
  onEstimate,
}: {
  name: string;
  status: FieldStatus;
  source: string;
  note: string;
  idle: string;
  loading: string;
  canEstimate: boolean;
  action: string;
  onEstimate: () => void;
}) {
  let text: React.ReactNode = idle;
  if (status.status === "loading") text = loading;
  else if (status.status === "unknown" || status.status === "error") text = status.message;
  else if (source === "estimate")
    text = (
      <>
        <span className="font-semibold text-ink">{name}: AI estimate, not live data.</span> {note}
      </>
    );
  else if (source === "manual") text = `${name}: your own number.`;

  const showAction = canEstimate && status.status !== "loading" && source !== "estimate";
  return (
    <p>
      {text}
      {showAction && (
        <>
          {" "}
          <button type="button" onClick={onEstimate} className="font-semibold text-link underline underline-offset-2">
            {status.status === "error" || status.status === "unknown" ? "Try again" : action}
          </button>
        </>
      )}
    </p>
  );
}

const TRANSPORT_OPTIONS = [
  { value: "transit", label: "Public transport" },
  { value: "car", label: "Car" },
  { value: "motorbike", label: "Motorbike" },
  { value: "walk_bike", label: "Walk or bike" },
] as const;

/** Lumen's follow-up once a city is picked: which part of town for home and for work. */
function WhereInCity({
  idPrefix,
  option,
  onChange,
  onCommit,
}: {
  idPrefix: string;
  option: SimOption;
  onChange: (patch: Partial<SimOption>) => void;
  onCommit: () => void;
}) {
  const place = cityOf(option).split(",")[0];
  return (
    <div className="mt-2 rounded-2xl bg-aura-lavender/35 p-3">
      <p className="text-[13.5px] font-semibold">Where in {place}?</p>
      <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
        Optional. A neighbourhood or area helps me estimate rent, pay and your commute.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <AreaField
          id={`${idPrefix}home`}
          kind="home"
          option={option}
          label="Home area"
          placeholder="Neighbourhood"
          value={option.homeArea ?? ""}
          onChange={(homeArea) => onChange({ homeArea })}
          onCommit={onCommit}
        />
        <AreaField
          id={`${idPrefix}work`}
          kind="work"
          option={option}
          label="Work area"
          placeholder="Area or workplace"
          value={option.workArea ?? ""}
          onChange={(workArea) => onChange({ workArea })}
          onCommit={onCommit}
        />
      </div>
      <p className="mb-1.5 mt-2.5 text-[12px] font-medium text-ink-soft">Getting to work</p>
      <Choice
        name={`${idPrefix}transport`}
        label="How you'd get to work"
        options={TRANSPORT_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
        value={option.transport || null}
        onChange={(transport) => onChange({ transport })}
        size="sm"
      />
    </div>
  );
}

type Suggestion = { key: string; value: string; title: string; detail: string | null; lat?: number; lon?: number };

/**
 * Text box with suggestions as you type (an ARIA combobox). Picking a suggestion,
 * pressing Enter, or leaving the box "commits" the value, which refreshes the estimates.
 * Typing something that isn't in the list is always allowed.
 */
function SuggestInput({
  id,
  label,
  placeholder,
  value,
  fetchSuggestions,
  listLabel,
  onChange,
  onPick,
  onCommit,
  size = "md",
  className = "",
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  fetchSuggestions: (q: string, signal: AbortSignal) => Promise<Suggestion[]>;
  listLabel: string;
  onChange: (value: string) => void;
  onPick?: (item: Suggestion) => void;
  onCommit: (value: string) => void;
  size?: "md" | "sm";
  className?: string;
}) {
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState("");
  const committed = useRef(value.trim());
  const fetcher = useRef(fetchSuggestions);
  fetcher.current = fetchSuggestions;
  const listId = `${id}-list`;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetcher.current(q, controller.signal)
        .then((list) => {
          setItems(list);
          setActive(-1);
        })
        .catch(() => undefined);
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const commit = (text: string) => {
    const t = text.trim();
    setOpen(false);
    setActive(-1);
    if (t.toLowerCase() !== committed.current.toLowerCase()) {
      committed.current = t;
      onCommit(t);
    }
  };
  const choose = (item: Suggestion) => {
    onChange(item.value);
    onPick?.(item);
    commit(item.value);
  };
  const showList = open && items.length > 0;

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className={`field block cursor-text rounded-2xl px-3 py-2 ${size === "sm" ? "bg-white/80" : "bg-white/70"}`}>
        <span className="block text-[12px] font-medium text-ink-soft">{label}</span>
        <input
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          maxLength={120}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e) => {
            onChange(e.target.value);
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => items.length > 0 && setOpen(true)}
          onBlur={() => commit(value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && items.length) {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % items.length);
            } else if (e.key === "ArrowUp" && items.length) {
              e.preventDefault();
              setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (showList && active >= 0) choose(items[active]);
              else commit(value);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className={`w-full bg-transparent font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft/50 ${
            size === "sm" ? "text-[15px]" : "text-[16px]"
          }`}
        />
      </label>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="absolute left-0 top-full z-20 mt-1 min-w-full overflow-hidden rounded-2xl bg-white py-1 shadow-[0_12px_40px_-12px_rgba(40,30,90,0.35)] ring-1 ring-ink/10 sm:min-w-[260px]"
        >
          {items.map((item, i) => (
            <li
              key={item.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input so blur doesn't commit the half-typed text first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(item)}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3.5 py-2 ${i === active ? "bg-lavender-soft" : ""}`}
            >
              <span className="block text-[14.5px] font-semibold">{item.title}</span>
              {item.detail && <span className="block text-[12px] text-ink-soft">{item.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type CityResult = { name: string; region: string | null; country: string | null; label: string; lat: number; lon: number };

async function fetchCities(q: string, signal: AbortSignal): Promise<Suggestion[]> {
  const res = await fetch(`/api/cities?q=${encodeURIComponent(q)}`, { signal });
  const data = (await res.json()) as { cities?: CityResult[] };
  return (data.cities ?? []).map((c, i) => ({
    key: `${c.label}-${c.region}-${i}`,
    value: c.label,
    title: c.name,
    detail: [c.region, c.country].filter(Boolean).join(", ") || null,
    lat: c.lat,
    lon: c.lon,
  }));
}

function CityInput({
  id,
  option,
  onChange,
  onCommit,
}: {
  id: string;
  option: SimOption;
  onChange: (patch: Partial<SimOption>) => void;
  onCommit: (city: string) => void;
}) {
  return (
    <SuggestInput
      id={id}
      label="City"
      placeholder="e.g. Surabaya"
      listLabel="Suggested cities"
      className="mt-4"
      value={isPlaceholderCity(option.city) ? "" : option.city}
      fetchSuggestions={fetchCities}
      // A typed city loses the old position; a picked one brings its own.
      onChange={(city) => onChange({ city, cityLat: undefined, cityLon: undefined })}
      onPick={(item) => onChange({ city: item.value, cityLat: item.lat, cityLon: item.lon })}
      onCommit={(city) => city.length >= 2 && onCommit(city)}
    />
  );
}

/** Neighbourhood (home) or place of work, suggested from inside the chosen city. */
function AreaField({
  id,
  kind,
  label,
  placeholder,
  value,
  option,
  onChange,
  onCommit,
}: {
  id: string;
  kind: "home" | "work";
  label: string;
  placeholder: string;
  value: string;
  option: SimOption;
  onChange: (value: string) => void;
  onCommit: () => void;
}) {
  const fetchAreas = async (q: string, signal: AbortSignal): Promise<Suggestion[]> => {
    const params = new URLSearchParams({ q, kind, city: cityOf(option) });
    if (option.cityLat !== undefined && option.cityLon !== undefined) {
      params.set("lat", String(option.cityLat));
      params.set("lon", String(option.cityLon));
    }
    const res = await fetch(`/api/areas?${params}`, { signal });
    const data = (await res.json()) as { areas?: { name: string; detail: string | null }[] };
    return (data.areas ?? []).map((a, i) => ({ key: `${a.name}-${a.detail}-${i}`, value: a.name, title: a.name, detail: a.detail }));
  };
  return (
    <SuggestInput
      id={id}
      label={label}
      placeholder={placeholder}
      listLabel={kind === "home" ? "Suggested neighbourhoods" : "Suggested work areas"}
      size="sm"
      value={value}
      fetchSuggestions={fetchAreas}
      onChange={onChange}
      onCommit={() => onCommit()}
    />
  );
}

function Rating({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink-soft">{label}</p>
      <Choice name={name} label={label} options={options.map(([v, l]) => ({ value: v, label: l }))} value={value || null} onChange={onChange} size="sm" />
    </div>
  );
}

/** One bar per option, measured from zero. Values are labelled directly, so colour carries no meaning. */
function LeftoverBars({ names, values, currency }: { names: string[]; values: (number | null)[]; currency: Currency }) {
  const max = Math.max(1, ...values.map((v) => (v !== null && v > 0 ? v : 0)));
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {names.map((n, i) => {
        const v = values[i];
        const width = v !== null && v > 0 ? Math.max(2, (v / max) * 100) : 0;
        return (
          <li key={i} title={v === null ? `${n}: not filled in` : `${n}: ${formatMoney(v, currency)} left each month`}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="font-medium">{n}</span>
              <span className="font-semibold tabular-nums">
                {v === null ? "Not filled in" : v < 0 ? `Short by ${formatMoney(-v, currency)}` : formatMoney(v, currency)}
              </span>
            </div>
            <div className="mt-1.5 h-3 w-full rounded-full bg-ink/8">
              <div className="h-full rounded-r-[4px] rounded-l-full bg-[#6f86e8] transition-[width] duration-500" style={{ width: `${width}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function leftoverSentence(names: string[], values: (number | null)[], currency: Currency): string {
  const filled = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v !== null);
  if (filled.length < 2) return "Add take-home pay and living costs for at least two options to compare them.";
  const sorted = [...filled].sort((a, b) => b.v - a.v);
  const [top, next] = sorted;
  if (top.v === next.v) return `${names[top.i]} and ${names[next.i]} leave you the same amount each month.`;
  return `${names[top.i]} leaves you ${formatMoney(top.v - next.v, currency)} more each month than ${names[next.i]}.`;
}

function cellText(
  factor: (typeof SIM_FACTORS)[number],
  option: SimOption,
  left: number | null,
  weekly: number | null,
  currency: Currency,
): string {
  const dash = "—";
  switch (factor) {
    case "money":
      return left === null ? dash : formatMoney(left, currency);
    case "time":
      return weekly === null ? dash : `${weekly} h / week`;
    case "stress":
      return option.stress ? `${option.stress[0].toUpperCase()}${option.stress.slice(1)}` : dash;
    case "family":
      return option.family ? `${option.family[0].toUpperCase()}${option.family.slice(1)}` : dash;
    case "growth":
      return option.growth ? `${option.growth[0].toUpperCase()}${option.growth.slice(1)}` : dash;
  }
}

function overallHeadline(result: ReturnType<typeof compare>, name: (i: number) => string): string {
  if (result.leader !== null) return `Leaning toward ${name(result.leader)}`;
  if (result.close) return "Too close to call";
  return "Fill in a few details to compare";
}

function overallReason(
  result: ReturnType<typeof compare>,
  name: (i: number) => string,
  weights: SimulatorState["weights"],
): string {
  const decided = result.factors.filter((f) => f.winners.length > 0);
  if (decided.length === 0) return "Once the options differ on something, I'll show which one fits your priorities better.";
  const label = (f: (typeof decided)[number]) => FACTOR_LABELS[f.factor].title.toLowerCase();
  if (result.leader !== null) {
    const leader = result.leader;
    const wins = decided.filter((f) => f.winners.includes(leader));
    const losses = decided.filter((f) => !f.winners.includes(leader));
    const important = wins.filter((f) => weights[f.factor] === "high");
    let text = `It comes out ahead on ${list(wins.map(label))}`;
    text += important.length
      ? `, including ${list(important.map(label))}, which you said ${important.length === 1 ? "matters" : "matter"} most.`
      : ".";
    if (losses.length) {
      const other = losses.map((f) => `${name(f.winners[0])} is better for ${label(f)}`);
      text += ` ${list(other)}.`;
    }
    return text;
  }
  return `Each option wins on different things that matter to you. It comes down to ${list(decided.map(label))}. Try changing how much each one matters and see if it tips.`;
}

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
