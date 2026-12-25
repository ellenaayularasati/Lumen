"use client";

import { OutlookTag } from "./OutlookTag";
import { useState } from "react";
import {
  DIMENSIONS,
  DIMENSION_LABELS,
  LEVELS,
  type Adaptation,
  type Career,
  type CareerResults,
  type CheckinRecord,
  type Dimension,
  type Level,
  type RoadmapEntry,
} from "@/lib/schemas";
import { MATCH_DISCLAIMER, matchBand, matchFor, type Match } from "@/lib/match";
import { MatchRing } from "./MatchRing";
import { ProfilePhoto } from "./ProfilePhoto";
import { ArrowLeftIcon, ChevronIcon, StarIcon, StarOutlineIcon, UserIcon } from "./Icons";
import { LinkedInExplore } from "./LinkedInExplore";
import { SavePlanSheet } from "./SavePlanSheet";
import { SampleBanner } from "./ProfileReview";
import { Sheet } from "./Sheet";

const LEVEL_RANK: Record<Level, number> = { Strong: 0, Good: 1, Mixed: 2, Low: 3, Unknown: 4 };

/**
 * Best to weakest on the top priority, then the second priority. Ties keep the AI's original order.
 * Each entry keeps its original index so details and colours stay attached to the right career.
 */
export function sortCareers(careers: Career[], first: Dimension | null, second: Dimension | null) {
  const entries = careers.map((career, index) => ({ career, index }));
  if (!first) return entries;
  const rank = (c: Career, d: Dimension | null) => (d ? LEVEL_RANK[c.ratings[d].level] : 0);
  return entries.sort(
    (a, b) => rank(a.career, first) - rank(b.career, first) || rank(a.career, second) - rank(b.career, second) || a.index - b.index,
  );
}

// Colour is always paired with the word, so the map never relies on colour alone.
const LEVEL_STYLE: Record<Level, string> = {
  Strong: "bg-[#2f7d5b] text-[#fff]",
  Good: "bg-[#a9dfc2] text-[#103d2a]",
  Mixed: "bg-[#f8e7b5] text-[#5c4a12]",
  Low: "bg-[#f5c9d8] text-[#6d1c3a]",
  Unknown: "bg-white/50 text-ink-soft border border-dashed border-ink/25",
};

/** Priority highlights: the pill at the top uses the same pastel as its column on every card. */
const PRIORITY_TINT = {
  // Lavender, because no rating colour uses it (pink would clash with "Low").
  first: "linear-gradient(120deg, #e2d9fb, #c9bcf5)",
  second: "linear-gradient(120deg, #d9edfc, #a8d5f5)",
  firstColumn: "linear-gradient(180deg, rgba(214,204,249,0.8), rgba(196,184,244,0.8))",
  secondColumn: "linear-gradient(180deg, rgba(210,233,251,0.7), rgba(168,213,245,0.7))",
};

const LEVEL_MEANING: Record<Level, string> = {
  Strong: "Clear match with what you said",
  Good: "Mostly matches",
  Mixed: "Some fit, some tension",
  Low: "Likely conflict",
  Unknown: "Not enough to say yet",
};

/** Top bar of the results: a label, the person's photo and name (opens their profile), and Start over. */
export function ResultsHeader({
  label,
  sample = false,
  user,
  onProfile,
  onReset,
}: {
  label: string;
  sample?: boolean;
  user: { username: string; photo: string | null } | null;
  onProfile?: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-1">
      <p className="min-w-0 truncate text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-soft sm:text-[13px] sm:tracking-[0.22em]">{label}</p>
      <span className="flex items-center gap-1">
        {!sample && onProfile && (
          <button
            onClick={onProfile}
            className="btn-quiet !min-h-10 gap-2 !pl-1.5 !pr-3 !text-[13.5px]"
            aria-label={user ? `Your profile: ${user.username}` : "Your profile"}
          >
            {user ? (
              <>
                <ProfilePhoto photo={user.photo} username={user.username} size={36} className="!ring-1" />
                <span className="font-semibold">{user.username}</span>
              </>
            ) : (
              <span className="flex items-center gap-1.5 pl-1.5 font-medium text-ink-soft">
                <UserIcon width={16} height={16} className="shrink-0" />
                Your profile
              </span>
            )}
          </button>
        )}
        {/* Sample mode keeps a way back to the welcome screen. Otherwise refreshing the page starts over. */}
        {sample && (
          <button className="btn-quiet !min-h-9 whitespace-nowrap !px-3 !text-[13px] text-ink-soft" onClick={onReset}>
            <ArrowLeftIcon width={15} height={15} className="mr-1 inline-block shrink-0 align-[-3px]" />
            Back
          </button>
        )}
      </span>
    </div>
  );
}

function LevelTile({ level, className = "" }: { level: Level; className?: string }) {
  return (
    <span
      className={`flex h-9 items-center justify-center rounded-xl px-1 text-[10.5px] font-semibold tracking-[-0.01em] sm:text-[12px] ${LEVEL_STYLE[level]} ${className}`}
    >
      {level}
    </span>
  );
}

type Props = {
  results: CareerResults;
  sample: boolean;
  priority: Dimension | null;
  secondary?: Dimension | null;
  user?: { username: string; photo: string | null } | null;
  onProfile?: () => void;
  onAdjust: () => void;
  onFeedback: () => void;
  onReset: () => void;
  roadmap?: RoadmapEntry | null;
  adaptation?: Adaptation | null;
  checkins?: CheckinRecord[];
  onPlan?: (title: string) => void;
  onSimulator?: () => void;
  onCheckin?: () => void;
  onSavePlan?: () => void;
  /** A city the person already typed elsewhere, to pre-fill the LinkedIn job links. */
  jobLocation?: string;
  /** Match % before "Refresh my matches", to show what moved. */
  matchesBefore?: { title: string; percent: number | null }[] | null;
  onDismissChanges?: () => void;
  /** What they do for work now, shown under the summary with a way to change it. */
  workNote?: string | null;
  onChangeWork?: () => void;
  /** "Your major and this job" in a role's details. */
  majorFit?: (career: Career) => React.ReactNode;
};

const DIRECTION_LABEL = { stay: "Stay the course", adjust: "Adjust your course", pivot: "Time for a new direction" } as const;

export function Heatmap({
  results,
  sample,
  priority,
  secondary = null,
  user = null,
  onProfile,
  onAdjust,
  onFeedback,
  onReset,
  roadmap,
  adaptation,
  checkins = [],
  onPlan,
  onSimulator,
  onCheckin,
  onSavePlan,
  jobLocation = "",
  matchesBefore = null,
  onDismissChanges,
  workNote = null,
  onChangeWork,
  majorFit,
}: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [askSave, setAskSave] = useState(false);
  const open = openIndex !== null ? results.careers[openIndex] : null;
  // Sample data isn't about this person, so their priorities don't apply to it.
  const first = sample ? null : priority;
  const second = sample || secondary === priority ? null : secondary;
  const ordered = sortCareers(results.careers, first, second);

  return (
    <main className="screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 pt-8 sm:px-5">
      <ResultsHeader label="Your career map" sample={sample} user={user} onProfile={onProfile} onReset={onReset} />

      <div className="px-1">
        {sample && <SampleBanner />}
        <h1 className="mt-4 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Paths worth exploring</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{results.summary}</p>
        {!sample && workNote && (
          <p className="mt-3 text-[14px] text-ink-soft">
            <span className="font-semibold text-ink">Your work now:</span> {workNote}
            {onChangeWork && (
              <>
                {" · "}
                <button onClick={onChangeWork} className="font-medium underline underline-offset-2 hover:text-ink">
                  Change
                </button>
              </>
            )}
          </p>
        )}
        {first && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <p
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold text-[#1d1d1f]"
              style={{ background: PRIORITY_TINT.first }}
            >
              <StarIcon width={14} height={14} className="shrink-0" /> Matters most: {DIMENSION_LABELS[first].short}
            </p>
            {second && (
              <p
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold text-[#1d1d1f]"
                style={{ background: PRIORITY_TINT.second }}
              >
                <StarOutlineIcon width={14} height={14} className="shrink-0" /> Then: {DIMENSION_LABELS[second].short}
              </p>
            )}
          </div>
        )}
      </div>

      {!sample && matchesBefore && (
        <MatchChanges
          before={matchesBefore}
          after={ordered.map(({ career }) => ({ title: career.title, percent: matchFor(career, first, second).percent }))}
          roadmapCareer={roadmap?.career ?? null}
          onDismiss={onDismissChanges}
        />
      )}

      {!sample && adaptation && (
        <section className="mt-5 rounded-[26px] bg-sky-soft p-5" aria-labelledby="adapted">
          <p id="adapted" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-sky-ink">
            Updated after your check-in · {DIRECTION_LABEL[adaptation.direction]}
          </p>
          <p className="mt-2 text-[15.5px] font-medium leading-snug">{adaptation.summary}</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">{adaptation.advice}</p>
          {adaptation.carried_skills.length > 0 && (
            <>
              <p className="mt-3 text-[13px] font-semibold">What you carry forward</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {adaptation.carried_skills.map((c, i) => (
                  <li key={i} className="rounded-2xl bg-white/70 px-3.5 py-2 text-[13.5px] leading-snug">
                    <span className="font-semibold">{c.skill}</span>
                    <span className="text-ink-soft"> → {c.transfers_to}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {!sample && roadmap && onPlan && (
        <button
          onClick={() => onPlan(roadmap.career)}
          className="glass mt-4 flex w-full items-center justify-between gap-3 rounded-[22px] p-4 text-left transition-transform hover:-translate-y-0.5"
        >
          <span>
            <span className="block text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Your roadmap</span>
            <span className="mt-0.5 block text-[16px] font-semibold">{roadmap.career}</span>
            <span className="block text-[13.5px] text-ink-soft">
              {roadmap.stale
                ? "Your situation changed. Refresh this plan."
                : `${roadmap.done.length} of ${roadmap.plan.steps.length} steps done`}
            </span>
          </span>
          <ChevronIcon className="shrink-0 text-ink-soft" />
        </button>
      )}

      {/* Legend: folded away until they want it. */}
      <details className="group mt-6 px-1">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-[14px] font-semibold text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          What do the colours mean?
          <ChevronIcon width={16} height={16} className="shrink-0 rotate-90 transition-transform group-open:-rotate-90" />
        </summary>
        <div className="mt-2 pb-2" role="group" aria-label="What the ratings mean">
          <ul className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
            {LEVELS.map((level) => (
              <li key={level} className="flex items-center gap-3 text-[13px] text-ink-soft">
                <LevelTile level={level} className="!h-7 w-[68px] shrink-0" />
                {LEVEL_MEANING[level]}
              </li>
            ))}
          </ul>
          {first && (
            <p className="mt-3 text-[12.5px] leading-snug text-ink-soft">
              Sorted from best to weakest {DIMENSION_LABELS[first].short.toLowerCase()} fit
              {second ? `, then ${DIMENSION_LABELS[second].short.toLowerCase()} fit` : ""}. Unknown ratings go last.
            </p>
          )}
          <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">
            Ratings are rough estimates of fit from your conversation, not a prediction of success or of getting hired.
          </p>
          <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">{MATCH_DISCLAIMER}</p>
          <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">
            Tags like &ldquo;Growing field&rdquo; or &ldquo;Shrinking demand&rdquo; are general trends from AI, not live
            job data, and vary by country. Paths with no tag just have no clear trend.
          </p>
        </div>
      </details>

      {/* Map */}
      <ol className="mt-4 flex flex-col gap-3" aria-label="Careers and how they fit">
        {ordered.map(({ career, index }) => {
          const match = matchFor(career, first, second);
          return (
          <li key={career.title}>
            <button
              onClick={() => setOpenIndex(index)}
              aria-haspopup="dialog"
              className="glass group relative w-full overflow-hidden rounded-[26px] p-4 text-left transition-transform duration-300 hover:-translate-y-0.5 sm:p-5"
            >
              <span className="relative flex items-start justify-between gap-3">
                <span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[19px] font-semibold tracking-[-0.015em]">{career.title}</span>
                    {career.less_obvious && (
                      <span className="rounded-full bg-aura-sky/70 px-2.5 py-0.5 text-[11px] font-semibold text-sky-ink">
                        Less obvious
                      </span>
                    )}
                    <OutlookTag outlook={career.outlook} />
                  </span>
                  <span className="mt-1 block text-[14px] leading-snug text-ink-soft">{career.one_liner}</span>
                </span>
                <span className="flex items-start gap-1.5">
                  <MatchRing percent={match.percent} />
                  <ChevronIcon className="mt-5 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>

              <span className="relative mt-4 grid grid-cols-7 gap-1 sm:gap-1.5">
                {DIMENSIONS.map((dimension) => {
                  const isFirst = first === dimension;
                  const isSecond = second === dimension;
                  return (
                    <span
                      key={dimension}
                      className="flex min-w-0 flex-col gap-1 rounded-[12px] p-[3px] pt-1"
                      style={isFirst ? { background: PRIORITY_TINT.firstColumn } : isSecond ? { background: PRIORITY_TINT.secondColumn } : undefined}
                    >
                      <span
                        className={`text-center text-[10px] tracking-[-0.02em] sm:text-[12px] sm:tracking-normal ${
                          isFirst ? "font-bold text-[#1d1d1f]" : isSecond ? "font-semibold text-[#1d1d1f]" : "font-medium text-ink-soft"
                        }`}
                        aria-hidden="true"
                      >
                        {DIMENSION_LABELS[dimension].short}
                      </span>
                      <LevelTile
                        level={career.ratings[dimension].level}
                      />
                      <span className="sr-only">
                        {DIMENSION_LABELS[dimension].full}
                        {isFirst ? " (matters most to you)" : isSecond ? " (your second priority)" : ""}: {career.ratings[dimension].level}.
                      </span>
                    </span>
                  );
                })}
              </span>
            </button>
          </li>
          );
        })}
      </ol>

      <p className="mt-5 px-1 text-[13px] leading-relaxed text-ink-soft">
        {results.disclaimer} Income, workload and working environment vary a lot by employer, region and seniority.
      </p>

      {!sample && (
        <section className="mt-7" aria-labelledby="next-tools">
          <h2 id="next-tools" className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
            Keep going
          </h2>
          <p className="mt-1 px-1 text-[13.5px] text-ink-soft">Tap any path above to plan your route to it.</p>
          <div className={`mt-3 grid gap-2 ${roadmap ? "" : "sm:grid-cols-2"}`}>
            {[
              { title: "Compare job offers", text: "See which one gives you a better life, not just a bigger salary.", action: onSimulator },
              // With a roadmap, this lives under the roadmap instead.
              ...(roadmap ? [] : [{ title: "Something changed?", text: "Update your map and plan, keeping what you've learned.", action: onCheckin }]),
            ].map((tool) => (
              <button
                key={tool.title}
                onClick={tool.action}
                className="glass rounded-[22px] p-4 text-left transition-transform hover:-translate-y-0.5"
              >
                <span className="block text-[15.5px] font-semibold">{tool.title}</span>
                <span className="mt-1 block text-[13px] leading-snug text-ink-soft">{tool.text}</span>
              </button>
            ))}
          </div>
          {checkins.length > 0 && (
            <div className="mt-4 rounded-[22px] border border-dashed border-ink/20 p-4">
              <p className="text-[13px] font-semibold">Your journey</p>
              <ol className="mt-2 flex flex-col gap-1.5">
                {checkins.map((c, i) => (
                  <li key={i} className="text-[13px] leading-snug text-ink-soft">
                    <span className="font-medium text-ink">
                      {new Date(c.date).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}
                    </span>{" "}
                    · {c.summary}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {sample ? (
        <div className="mt-7 flex">
          <button className="btn-primary flex-1" onClick={onReset}>
            <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />Back
          </button>
        </div>
      ) : (
        <div className="mt-7 flex flex-col gap-2 sm:flex-row">
          <button className="btn-primary flex-1" onClick={() => (onSavePlan ? setAskSave(true) : onFeedback())}>
            I&rsquo;m done exploring
          </button>
          <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onAdjust}>
            Something&rsquo;s off — adjust my profile
          </button>
        </div>
      )}

      <ResearchFooter />

      {askSave && onSavePlan && (
        <SavePlanSheet
          user={user}
          onSave={() => {
            setAskSave(false);
            onSavePlan();
          }}
          onSkip={() => {
            setAskSave(false);
            onFeedback();
          }}
          onClose={() => setAskSave(false)}
        />
      )}

      {open && (
        <RoleDetail
          career={open}
          match={matchFor(open, first, second)}
          onClose={() => setOpenIndex(null)}
          onPlan={!sample && onPlan ? () => onPlan(open.title) : undefined}
          sample={sample}
          jobLocation={sample ? "" : jobLocation}
          majorFit={majorFit?.(open)}
        />
      )}
    </main>
  );
}

function RoleDetail({
  career,
  match,
  onClose,
  onPlan,
  sample,
  jobLocation,
  majorFit,
}: {
  majorFit?: React.ReactNode;
  career: Career;
  match: Match;
  onClose: () => void;
  onPlan?: () => void;
  sample: boolean;
  jobLocation: string;
}) {
  return (
    <Sheet title={career.title} onClose={onClose} wide>
      {career.outlook && (
        <p className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-soft">
          <OutlookTag outlook={career.outlook} />
          General trend, not live job data.
        </p>
      )}
      <p className="text-[15.5px] leading-relaxed text-ink-soft">{career.one_liner}</p>
      <MatchExplainer match={match} />
      {onPlan && (
        <button className="btn-primary mt-4 w-full" onClick={onPlan}>
          Plan my path to this career
        </button>
      )}

      {majorFit}
      <DetailList title="Why it might fit" items={career.why_fit} />
      <DetailList title="From what you said" items={career.evidence} />

      <h3 className="mt-7 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">How it fits, piece by piece</h3>
      <dl className="mt-3 flex flex-col gap-2.5">
        {DIMENSIONS.map((dimension) => {
          const rating = career.ratings[dimension];
          return (
            <div key={dimension} className="flex items-start gap-3">
              <dd className="order-1 shrink-0">
                <LevelTile level={rating.level} className="!h-8 w-[72px] !text-[12px]" />
              </dd>
              <dt className="order-2 text-[14.5px] leading-snug">
                <span className="font-semibold">{DIMENSION_LABELS[dimension].full}.</span>{" "}
                <span className="text-ink-soft">{rating.reason}</span>
              </dt>
            </div>
          );
        })}
      </dl>

      <DetailList title="Trade-offs to weigh" items={career.trade_offs} />
      <DetailList title="Still unknown" items={career.uncertainties} />

      {career.skills_to_explore.length > 0 && (
        <>
          <h3 className="mt-7 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Skills to explore</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {career.skills_to_explore.map((skill) => (
              <li key={skill} className="rounded-full bg-aura-sky/45 px-3 py-1.5 text-[13.5px] font-medium text-sky-ink">
                {skill}
              </li>
            ))}
          </ul>
        </>
      )}

      {career.next_steps.length > 0 && (
        <>
          <h3 className="mt-7 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Small next steps</h3>
          <ol className="mt-3 flex flex-col gap-2">
            {career.next_steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3 rounded-2xl bg-aura-mint/40 px-4 py-3 text-[14.5px] leading-snug">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[12px] font-semibold">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </>
      )}

      <LinkedInExplore key={career.title} career={career} defaultLocation={jobLocation} />

      <p className="mt-7 text-[12.5px] leading-relaxed text-ink-soft">
        Income, workload and environment for this role vary by employer, region and seniority. Treat this as a starting point to explore, not a verdict.
      </p>
    </Sheet>
  );
}

/** The match % with its working shown, so nobody reads it as a hiring probability. */
export function MatchExplainer({ match }: { match: Match }) {
  return (
    <details className="group mt-4 rounded-2xl bg-black/[0.035] px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <MatchRing percent={match.percent} size={64} showBand={false} />
        <span className="min-w-0 flex-1">
          <span className="text-[16px] font-semibold">{matchBand(match.percent)}</span>
          <span className="block text-[12.5px] text-ink-soft">
            Based on {match.rated} of {match.total} areas
            {match.rated < match.total ? ` (${match.total - match.rated} still unknown)` : ""}. How is this worked out?
          </span>
        </span>
        <ChevronIcon className="shrink-0 text-ink-soft transition-transform group-open:rotate-90" />
      </summary>
      <p className="mt-3 text-[13px] leading-snug text-ink-soft">
        Each area scores Strong 100, Good 75, Mixed 45, Low 15. What matters most to you counts double and your second
        priority counts one and a half times. Unknown areas are left out. The average is rounded to the nearest 5.
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {match.parts.map((p) => (
          <li key={p.dimension} className="rounded-full bg-white/75 px-2.5 py-1 text-[12px]">
            <span className="font-semibold">{DIMENSION_LABELS[p.dimension].short}</span> {p.level}
            {p.weight > 1 ? <span className="text-ink-soft"> ×{p.weight}</span> : null}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12.5px] leading-snug text-ink-soft">
        This is not your chance of being hired or accepted. That depends on things Lumen can&rsquo;t see, like the
        employer, the competition and your applications.
      </p>
    </details>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h3 className="mt-7 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">{title}</h3>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14.5px] leading-snug marker:text-ink-soft/50">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </>
  );
}

/** Small print at the bottom of the map, linking to where the seven kinds of fit come from. */
function ResearchFooter() {
  const [open, setOpen] = useState(false);
  return (
    <footer className="mt-10 border-t border-ink/10 px-1 pt-4 text-center text-[11.5px] leading-relaxed text-ink-soft">
      <p>
        Lumen&rsquo;s seven kinds of fit draw on published career research.{" "}
        <button onClick={() => setOpen(true)} className="font-medium underline underline-offset-2 hover:text-ink" aria-haspopup="dialog">
          See the research
        </button>
      </p>
      <p className="mt-1">Lumen is a student prototype for exploring careers, not a validated assessment.</p>
      {open && (
        <Sheet title="The research behind your map" onClose={() => setOpen(false)}>
          <div className="text-left">
          <p className="text-[14px] leading-relaxed text-ink-soft">
            Lumen&rsquo;s seven kinds of fit draw on decades of published research in career psychology. Studies have found
            that people tend to be more satisfied and more likely to stay in work that matches their interests, abilities,
            values and preferred environment, not just their skills or pay.
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-[13px] leading-snug text-ink-soft">
            <li>
              <span className="font-semibold text-ink">Interests and work environments:</span> Holland, J. L. (1997).{" "}
              <em>Making Vocational Choices</em> (3rd ed.). Psychological Assessment Resources.
            </li>
            <li>
              <span className="font-semibold text-ink">Fit between people and their work:</span> Kristof-Brown, A. L.,
              Zimmerman, R. D., &amp; Johnson, E. C. (2005). Consequences of individuals&rsquo; fit at work: A meta-analysis.{" "}
              <em>Personnel Psychology, 58</em>(2), 281&ndash;342.
            </li>
            <li>
              <span className="font-semibold text-ink">Confidence, goals and career choice:</span> Lent, R. W., Brown, S. D.,
              &amp; Hackett, G. (1994). Toward a unifying social cognitive theory of career and academic interest, choice,
              and performance. <em>Journal of Vocational Behavior, 45</em>(1), 79&ndash;122.
            </li>
          </ul>
          <p className="mt-3 text-[12.5px] leading-snug text-ink-soft">
            Lumen is a student prototype. It uses these ideas but hasn&rsquo;t been scientifically validated itself, and it
            isn&rsquo;t endorsed by these authors or publishers. Treat your map as a starting point for exploring.
          </p>
          </div>
        </Sheet>
      )}
    </footer>
  );
}

/**
 * After "Refresh my matches": how each match changed. Careers are matched by title, so a career
 * the AI renamed shows as new (and the old name as no longer on the map).
 */
function MatchChanges({
  before,
  after,
  roadmapCareer,
  onDismiss,
}: {
  before: { title: string; percent: number | null }[];
  after: { title: string; percent: number | null }[];
  roadmapCareer: string | null;
  onDismiss?: () => void;
}) {
  const norm = (t: string) => t.trim().toLowerCase();
  const old = new Map(before.map((b) => [norm(b.title), b.percent]));
  const now = new Set(after.map((a) => norm(a.title)));
  const rows = [...after]
    .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1))
    .map((a) => ({ ...a, was: old.has(norm(a.title)) ? (old.get(norm(a.title)) ?? null) : undefined }));
  const dropped = before.filter((b) => !now.has(norm(b.title)));
  const roadmapRank = roadmapCareer ? rows.findIndex((r) => norm(r.title) === norm(roadmapCareer)) : -1;
  const changed = rows.some((r) => r.was === undefined || r.was !== r.percent) || dropped.length > 0;

  return (
    <section className="mt-5 rounded-[26px] bg-sky-soft p-5" aria-labelledby="match-changes">
      <div className="flex items-start justify-between gap-3">
        <h2 id="match-changes" className="text-[17px] font-semibold tracking-[-0.01em]">
          {changed ? "Your matches after your progress" : "Your matches stayed the same"}
        </h2>
        {onDismiss && (
          <button onClick={onDismiss} className="shrink-0 text-[13px] font-medium text-ink-soft underline underline-offset-2">
            Got it
          </button>
        )}
      </div>
      {roadmapCareer && (
        <p className="mt-1 text-[14px] leading-snug text-ink-soft">
          {roadmapRank >= 0
            ? `Your roadmap career, ${roadmapCareer}, is now your #${roadmapRank + 1} match.`
            : `Your roadmap career, ${roadmapCareer}, is no longer on your map. Look at the new matches below.`}
        </p>
      )}
      <ul className="mt-3 flex flex-col gap-1.5">
        {rows.map((r) => {
          const delta = r.was !== undefined && r.was !== null && r.percent !== null ? r.percent - r.was : null;
          return (
            <li key={r.title} className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 px-3.5 py-2.5 text-[14px]">
              <span className="min-w-0 font-medium leading-snug">{r.title}</span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums">
                {r.was === undefined ? (
                  <span className="rounded-full bg-mint-soft px-2 py-0.5 text-mint-ink">New · {r.percent ?? "?"}%</span>
                ) : delta === null || delta === 0 ? (
                  <span className="text-ink-soft">{r.percent ?? "?"}% · same</span>
                ) : (
                  <span className={delta > 0 ? "text-success" : "text-danger"}>
                    {r.was}% → {r.percent}% {delta > 0 ? "▲" : "▼"}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {dropped.length > 0 && (
        <p className="mt-3 text-[13px] leading-snug text-ink-soft">
          No longer on your map: {dropped.map((d) => d.title).join(", ")}.
        </p>
      )}
    </section>
  );
}
