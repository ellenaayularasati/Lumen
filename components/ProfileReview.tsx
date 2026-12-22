"use client";

import {
  PROFILE_SECTIONS,
  PROFILE_SECTION_LABELS,
  type Profile,
  type ProfileItem,
  type ProfileSection,
} from "@/lib/schemas";
import {
  EXPERIENCE_DETAIL,
  PICKED_BY_YOU,
  PAY_FREEDOM_STEPS,
  PAY_FREEDOM_TEXT,
  SUGGESTIONS,
  sliderItem,
  sliderValue,
} from "@/lib/profileSuggestions";
import { CloseIcon, PlusIcon } from "./Icons";

/** Aura pastel per section, so the chips match the rest of the app. */
const SECTION_TINT: Partial<Record<ProfileSection, string>> = {
  interests: "#f7c6d9",
  strengths: "#e3c4ec",
  experience: "#cfc2f7",
  dislikes: "#bccbf6",
  work_environment: "#a8d5f5",
  values: "#aedcdf",
  financial_priorities: "#b4e4cc",
  sustainability: "#d9ecd1",
  life_vision: "#fff3d6",
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Props = {
  profile: Profile;
  corrections: string;
  sample: boolean;
  hasResults: boolean;
  onChange: (profile: Profile) => void;
  onCorrections: (text: string) => void;
  onContinue: () => void;
  onBackToChat?: () => void;
  onReset: () => void;
};

export function ProfileReview({
  profile,
  corrections,
  sample,
  hasResults,
  onChange,
  onCorrections,
  onContinue,
  onBackToChat,
  onReset,
}: Props) {
  const setSection = (section: ProfileSection, items: ProfileItem[]) => onChange({ ...profile, [section]: items });

  return (
    <main className="screen-enter mx-auto w-full max-w-[640px] px-5 pb-36 pt-8">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">What I heard</p>
        <button className="btn-quiet !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onReset}>
          Start over
        </button>
      </div>

      {sample && <SampleBanner />}

      <h1 className="mt-4 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Does this sound like you?</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{profile.summary}</p>
      <p className="mt-3 text-[14px] text-ink-soft">
        Edit anything that&rsquo;s off, remove what doesn&rsquo;t fit, or add what&rsquo;s missing. Your changes shape the career map.
      </p>

      <div className="mt-7 flex flex-col gap-4">
        {PROFILE_SECTIONS.map((section) => {
          const items = profile[section];
          if (section === "constraints" && items.length === 0) return null;
          const label = PROFILE_SECTION_LABELS[section];
          const listed = items.filter((it) => sliderValue(it.evidence) === null);
          const suggestions = SUGGESTIONS[section];
          const toggleChip = (chip: string) =>
            setSection(
              section,
              items.some((it) => same(it.value, chip))
                ? items.filter((it) => !same(it.value, chip))
                : [...items, { value: chip, evidence: PICKED_BY_YOU, confidence: "high" }],
            );
          return (
            <section key={section} className="glass rounded-[26px] p-5" aria-labelledby={`sec-${section}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <h2 id={`sec-${section}`} className="text-[17px] font-semibold tracking-[-0.01em]">
                  {label.title}
                </h2>
                <span className="shrink-0 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft">{label.hint}</span>
              </div>

              {listed.length === 0 && !(section === "financial_priorities" && listed.length < items.length) && (
                  <p className="mt-3 text-[14px] text-ink-soft">
                    {suggestions ? "Not discussed yet. Tap any that fit you below, or add your own." : "Not discussed yet."}
                  </p>
                )}

              <ul className="mt-3 flex flex-col gap-2 empty:hidden">
                {items.map((item, i) => sliderValue(item.evidence) !== null ? null : (
                  <li key={i} className="flex items-start gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <input
                        value={item.value}
                        aria-label={`${label.title}, item ${i + 1}`}
                        placeholder="Type here…"
                        autoFocus={item.value === ""}
                        onChange={(e) =>
                          setSection(
                            section,
                            items.map((it, j) =>
                              j === i
                                ? {
                                    value: e.target.value,
                                    // Keep a role or detail they typed; otherwise mark it as their edit.
                                    evidence:
                                      EXPERIENCE_DETAIL[it.value] && it.evidence !== PICKED_BY_YOU ? it.evidence : "Edited by you",
                                    confidence: "high",
                                  }
                                : it,
                            ),
                          )
                        }
                        className="w-full bg-transparent text-[15.5px] font-medium outline-none placeholder:text-ink-soft/60"
                      />
                      {section === "experience" && EXPERIENCE_DETAIL[item.value] ? (
                        <input
                          value={item.evidence === PICKED_BY_YOU ? "" : item.evidence}
                          aria-label={`${item.value}: details`}
                          placeholder={EXPERIENCE_DETAIL[item.value]}
                          autoFocus={item.evidence === PICKED_BY_YOU}
                          onChange={(e) =>
                            setSection(
                              section,
                              items.map((it, j) => (j === i ? { ...it, evidence: e.target.value || PICKED_BY_YOU } : it)),
                            )
                          }
                          className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white/80 px-3 py-2 text-[14px] outline-none placeholder:text-ink-soft/60 focus:border-ink/30"
                        />
                      ) : (
                        item.evidence && <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{item.evidence}</p>
                      )}
                    </div>
                    <button
                      aria-label={`Remove "${item.value || "empty item"}"`}
                      onClick={() => setSection(section, items.filter((_, j) => j !== i))}
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-black/8"
                    >
                      <CloseIcon width={14} height={14} />
                    </button>
                  </li>
                ))}
              </ul>

              <button
                className="btn-quiet mt-2 !min-h-9 !px-3 !text-[13.5px] text-ink-soft"
                onClick={() => setSection(section, [...items, { value: "", evidence: "Added by you", confidence: "high" }])}
              >
                <PlusIcon width={15} height={15} /> Add your own
              </button>

              {section === "financial_priorities" && (
                <PayFreedomSlider
                  value={items.map((it) => sliderValue(it.evidence)).find((v) => v !== null) ?? null}
                  onChange={(n) => {
                    const rest = items.filter((it) => sliderValue(it.evidence) === null);
                    if (n === null) return setSection(section, rest);
                    // Once set, pay vs freedom is no longer unknown.
                    onChange({
                      ...profile,
                      [section]: [...rest, sliderItem(n)],
                      unknowns: profile.unknowns.filter((u) => !/\b(pay|money|salary|income|financ)/i.test(u)),
                    });
                  }}
                />
              )}

              {suggestions && (
                <div className="mt-4 border-t border-ink/8 pt-4">
                  <p className="text-[12.5px] font-medium text-ink-soft">
                    {section === "financial_priorities" ? "Anything else that matters?" : "Common ones. Tap any that fit you:"}
                  </p>
                  <ul className="mt-2.5 flex flex-wrap gap-2">
                    {suggestions.map((chip) => {
                      const on = items.some((it) => same(it.value, chip));
                      return (
                        <li key={chip}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleChip(chip)}
                            className="chip"
                            style={{ "--tint": SECTION_TINT[section] ?? "#cfc2f7" } as React.CSSProperties}
                          >
                            {on ? "✓ " : "+ "}
                            {chip}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          );
        })}

        {profile.unknowns.length > 0 && (
          <section className="rounded-[26px] border border-dashed border-ink/20 p-5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Still unknown</h2>
            <p className="mt-1 text-[13.5px] text-ink-soft">These will show as &ldquo;Unknown&rdquo; on your map rather than guesses.</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[14.5px] text-ink-soft">
              {profile.unknowns.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="glass rounded-[26px] p-5">
          <label htmlFor="corrections" className="text-[17px] font-semibold tracking-[-0.01em]">
            Anything to correct or add?
          </label>
          <textarea
            id="corrections"
            value={corrections}
            onChange={(e) => onCorrections(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="For example: I'd actually prefer working outdoors, or I'm studying biology."
            className="mt-3 w-full resize-none rounded-2xl bg-white/70 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/70"
          />
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 flex justify-center px-5 pb-5 pt-10 [background:linear-gradient(to_top,rgba(246,244,251,0.95)_55%,transparent)]">
        <div className="flex w-full max-w-[640px] items-center gap-2">
          {onBackToChat && (
            <button className="btn-quiet text-ink-soft" onClick={onBackToChat}>
              Back to chat
            </button>
          )}
          <button className="btn-primary flex-1" onClick={onContinue}>
            Continue
          </button>
        </div>
      </div>
    </main>
  );
}

export function SampleBanner() {
  return (
    <p role="note" className="mt-4 rounded-2xl bg-aura-cream px-4 py-3 text-[13.5px] leading-snug text-[#5c4a12]">
      <strong>Sample data.</strong> This is a made-up student, not based on anything you said. Start a conversation to get your own.
    </p>
  );
}

function PayFreedomSlider({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  return (
    <div className="mt-4 rounded-2xl bg-white/70 px-4 pb-4 pt-3.5">
      <label htmlFor="pay-freedom" className="text-[15px] font-semibold">
        Pay or freedom?
      </label>
      <p className="text-[13px] text-ink-soft">Slide towards whichever matters more to you.</p>
      <div className="mt-4 flex items-center gap-3">
        <span className="w-[56px] text-[13px] font-semibold" aria-hidden="true">
          💰 Pay
        </span>
        <div className="relative flex-1">
          <input
            id="pay-freedom"
            type="range"
            min={1}
            max={PAY_FREEDOM_STEPS}
            step={1}
            value={value ?? 3}
            data-unset={value === null}
            onChange={(e) => onChange(Number(e.target.value))}
            onClick={(e) => value === null && onChange(Number((e.target as HTMLInputElement).value))}
            aria-valuetext={value === null ? "Not set" : `${value} of ${PAY_FREEDOM_STEPS}: ${PAY_FREEDOM_TEXT[value].short}`}
            className="pay-slider w-full"
          />
          <div className="mt-1 flex justify-between px-[9px]" aria-hidden="true">
            {Array.from({ length: PAY_FREEDOM_STEPS }, (_, i) => (
              <span key={i} className={`w-[8px] text-center text-[11px] tabular-nums ${value === i + 1 ? "font-bold text-ink" : "text-ink-soft/70"}`}>
                {i + 1}
              </span>
            ))}
          </div>
        </div>
        <span className="w-[76px] text-right text-[13px] font-semibold" aria-hidden="true">
          Freedom 🌿
        </span>
      </div>
      <p className="mt-3 min-h-[40px] text-[14.5px] leading-snug" aria-live="polite">
        {value === null ? (
          <span className="text-ink-soft">Not set yet. Drag or tap the bar to choose.</span>
        ) : (
          <>
            <strong>
              {value} of {PAY_FREEDOM_STEPS} · {PAY_FREEDOM_TEXT[value].short}.
            </strong>{" "}
            {PAY_FREEDOM_TEXT[value].long.split(". ").slice(1).join(". ") || PAY_FREEDOM_TEXT[value].long}
          </>
        )}
      </p>
      {value !== null && (
        <button className="btn-quiet !min-h-8 !px-2 !text-[12.5px] text-ink-soft" onClick={() => onChange(null)}>
          Clear
        </button>
      )}
    </div>
  );
}
