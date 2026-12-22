"use client";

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
import { DEFAULT_AVATAR, type Avatar as AvatarData } from "@/lib/avatar";
import { Avatar } from "./Avatar";
import { ChevronIcon } from "./Icons";
import { LinkedInExplore } from "./LinkedInExplore";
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
  Strong: "bg-[#2f7d5b] text-white",
  Good: "bg-[#a9dfc2] text-[#103d2a]",
  Mixed: "bg-[#f8e7b5] text-[#5c4a12]",
  Low: "bg-[#f5c9d8] text-[#6d1c3a]",
  Unknown: "bg-white/50 text-ink-soft border border-dashed border-ink/25",
};

/** Priority highlights: the pill at the top uses the same pastel as its column on every card. */
const PRIORITY_TINT = {
  // Lavender, because no rating colour uses it (pink would clash with "Low").
  first: "linear-gradient(120deg, #e2d9fb, #c9bcf5)",
  second: "linear-gradient(120deg, #a8d5f5, #b4e4cc)",
  firstColumn: "linear-gradient(180deg, rgba(214,204,249,0.8), rgba(196,184,244,0.8))",
  secondColumn: "linear-gradient(180deg, rgba(168,213,245,0.5), rgba(180,228,204,0.5))",
};

const LEVEL_MEANING: Record<Level, string> = {
  Strong: "Clear match with what you said",
  Good: "Mostly matches",
  Mixed: "Some fit, some tension",
  Low: "Likely conflict",
  Unknown: "Not enough to say yet",
};

const ROLE_TINTS = ["#f7c6d9", "#a8d5f5", "#b4e4cc", "#cfc2f7", "#fff3d6", "#a8d5f5", "#b4e4cc"];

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
  user?: { username: string; avatar: AvatarData | null } | null;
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
      <div className="flex items-center justify-between px-1">
        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your career map</p>
        <span className="flex items-center gap-1">
        {!sample && onProfile && (
          <button
            onClick={onProfile}
            className="btn-quiet !min-h-10 gap-2 !pl-1.5 !pr-3 !text-[13.5px]"
            aria-label={user ? `Your profile: ${user.username}. Edit` : "Create your profile"}
          >
            {user ? (
              <>
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white/80">
                  <Avatar avatar={user.avatar ?? DEFAULT_AVATAR} size={40} className="mt-2" title="" />
                </span>
                <span className="font-semibold">{user.username}</span>
              </>
            ) : (
              <span className="pl-1.5 font-medium text-ink-soft">✦ Create your profile</span>
            )}
          </button>
        )}
        <button className="btn-quiet !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onReset}>
          {sample ? "← Back" : "Start over"}
        </button>
        </span>
      </div>

      <div className="px-1">
        {sample && <SampleBanner />}
        <h1 className="mt-4 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Paths worth exploring</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{results.summary}</p>
        {first && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <p
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold text-ink"
              style={{ background: PRIORITY_TINT.first }}
            >
              <span aria-hidden="true">★</span> Matters most: {DIMENSION_LABELS[first].short}
            </p>
            {second && (
              <p
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold text-ink"
                style={{ background: PRIORITY_TINT.second }}
              >
                <span aria-hidden="true">☆</span> Then: {DIMENSION_LABELS[second].short}
              </p>
            )}
            <p className="w-full px-1 text-[13px] text-ink-soft">
              Sorted from best to weakest {DIMENSION_LABELS[first].short.toLowerCase()} fit
              {second ? `, then ${DIMENSION_LABELS[second].short.toLowerCase()} fit` : ""}. Unknown ratings go last.
            </p>
          </div>
        )}
      </div>

      {!sample && adaptation && (
        <section className="mt-5 rounded-[26px] bg-aura-lavender/45 p-5" aria-labelledby="adapted">
          <p id="adapted" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3d2f7a]">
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

      {/* Legend */}
      <div className="glass mt-6 rounded-[22px] p-4" role="group" aria-label="What the ratings mean">
        <ul className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
          {LEVELS.map((level) => (
            <li key={level} className="flex items-center gap-3 text-[13px] text-ink-soft">
              <LevelTile level={level} className="!h-7 w-[68px] shrink-0" />
              {LEVEL_MEANING[level]}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] leading-snug text-ink-soft">
          Ratings are rough estimates of fit from your conversation. They are not scores, and not a prediction of success or of getting hired.
        </p>
      </div>

      {/* Map */}
      <ol className="mt-4 flex flex-col gap-3" aria-label="Careers and how they fit">
        {ordered.map(({ career, index }) => (
          <li key={career.title}>
            <button
              onClick={() => setOpenIndex(index)}
              aria-haspopup="dialog"
              className="glass group relative w-full overflow-hidden rounded-[26px] p-4 text-left transition-transform duration-300 hover:-translate-y-0.5 sm:p-5"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full opacity-70 blur-3xl"
                style={{ background: ROLE_TINTS[index % ROLE_TINTS.length] }}
              />
              <span className="relative flex items-start justify-between gap-3">
                <span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[19px] font-semibold tracking-[-0.015em]">{career.title}</span>
                    {career.less_obvious && (
                      <span className="rounded-full bg-aura-lavender/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#3d2f7a]">
                        Less obvious
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-[14px] leading-snug text-ink-soft">{career.one_liner}</span>
                </span>
                <ChevronIcon className="mt-1 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" />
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
                          isFirst ? "font-bold text-ink" : isSecond ? "font-semibold text-ink" : "font-medium text-ink-soft"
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
        ))}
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
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { title: "Compare job offers", text: "See which one gives you a better life, not just a bigger salary.", action: onSimulator },
              { title: "Something changed?", text: "Update your map and plan, keeping what you've learned.", action: onCheckin },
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

      <ResearchNote />

      {sample ? (
        <div className="mt-7 flex">
          <button className="btn-primary flex-1" onClick={onReset}>
            ← Back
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

      {askSave && onSavePlan && (
        <Sheet title="Save your plan?" onClose={() => setAskSave(false)}>
          <p className="text-[15.5px] leading-relaxed text-ink-soft">
            Download your career map, roadmap and comparisons as a file, so you can pick up where you left off later, on
            any device.
            {user ? (
              <> It will be named after you, {user.username}.</>
            ) : (
              <> First you&rsquo;ll pick a username and avatar to put on it.</>
            )}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              className="btn-primary flex-1"
              onClick={() => {
                setAskSave(false);
                onSavePlan();
              }}
            >
              Yes, save my plan
            </button>
            <button
              className="btn-quiet glass flex-1 !min-h-[52px]"
              onClick={() => {
                setAskSave(false);
                onFeedback();
              }}
            >
              No thanks
            </button>
          </div>
        </Sheet>
      )}

      {open && (
        <RoleDetail
          career={open}
          onClose={() => setOpenIndex(null)}
          onPlan={!sample && onPlan ? () => onPlan(open.title) : undefined}
          sample={sample}
          jobLocation={sample ? "" : jobLocation}
        />
      )}
    </main>
  );
}

function RoleDetail({
  career,
  onClose,
  onPlan,
  sample,
  jobLocation,
}: {
  career: Career;
  onClose: () => void;
  onPlan?: () => void;
  sample: boolean;
  jobLocation: string;
}) {
  return (
    <Sheet title={career.title} onClose={onClose} wide>
      <p className="text-[15.5px] leading-relaxed text-ink-soft">{career.one_liner}</p>
      {onPlan && (
        <button className="btn-primary mt-4 w-full" onClick={onPlan}>
          Plan my path to this career
        </button>
      )}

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
              <li key={skill} className="rounded-full bg-aura-sky/45 px-3 py-1.5 text-[13.5px] font-medium text-[#12405f]">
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

      <LinkedInExplore key={career.title} career={career} defaultLocation={jobLocation} canDraft={!sample} />

      <p className="mt-7 text-[12.5px] leading-relaxed text-ink-soft">
        Income, workload and environment for this role vary by employer, region and seniority. Treat this as a starting point to explore, not a verdict.
      </p>
    </Sheet>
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

/** Where the seven kinds of fit come from. Honest about what is and isn't research-backed. */
function ResearchNote() {
  return (
    <details className="glass group mt-6 rounded-[22px] px-5 py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
        <span>
          <span aria-hidden="true">📚</span> The research behind your map
        </span>
        <ChevronIcon className="shrink-0 text-ink-soft transition-transform group-open:rotate-90" />
      </summary>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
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
    </details>
  );
}
