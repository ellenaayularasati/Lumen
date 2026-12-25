"use client";

import { EDUCATION_LABELS, type CareerResults, type Dimension, type Education, type Profile } from "@/lib/schemas";
import { ProfilePhoto } from "./ProfilePhoto";
import { ChevronIcon, GraduationIcon } from "./Icons";
import { MatchList, ProfileKnowledge } from "./YouProfile";
import { MATCH_DISCLAIMER, matchFor } from "@/lib/match";
import { sortCareers } from "./Heatmap";

/**
 * Top of "My plan", the home screen when someone opens a saved plan: who they are and what
 * matters to them, above the roadmap they already chose.
 */
export function PlanHomeHeader({
  user,
  profile,
  education,
  onProfile,
  onEditProfile,
  onReset,
}: {
  user: { username: string; photo: string | null } | null;
  profile: Profile;
  education: Education | null;
  onProfile: () => void;
  onEditProfile: () => void;
  onReset: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between px-1">
        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">My plan</p>
        <button className="btn-quiet !min-h-9 whitespace-nowrap !px-3 !text-[13px] text-ink-soft" onClick={onReset}>
          Start over
        </button>
      </div>

      <section className="glass mt-3 rounded-[30px] p-5 sm:p-6" aria-label="Your profile">
        <div className="flex items-center gap-4">
          <ProfilePhoto photo={user?.photo ?? null} username={user?.username ?? null} size={64} />
          <div className="min-w-0">
            <p className="text-[13px] text-ink-soft">Welcome back</p>
            <p className="truncate font-serif text-[28px] leading-tight tracking-[-0.02em]">{user?.username ?? "You"}</p>
          </div>
        </div>
        <p className="mt-4 text-[15.5px] leading-relaxed">{profile.summary}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {education && (
            <span className="rounded-full bg-white/80 px-3 py-1.5 text-[13px] font-medium">
              <GraduationIcon width={15} height={15} className="mr-1 inline-block align-[-3px]" />
              {EDUCATION_LABELS[education.stage]}
              {education.field ? ` · ${education.field}` : ""}
            </span>
          )}
        </div>
        <button
          onClick={onProfile}
          className="mt-4 text-[13.5px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
        >
          Photo, courses and more
        </button>
      </section>

      <ProfileKnowledge profile={profile} onEdit={onEditProfile} className="mt-6" collapsed />
    </>
  );
}

/**
 * Bottom of "My plan": their other matches (each can get its own roadmap) and the way into the
 * full career map.
 */
export function PlanHomeFooter({
  results,
  priority,
  secondary,
  roadmapCareer,
  onPlan,
  onExplore,
}: {
  results: CareerResults;
  priority: Dimension | null;
  secondary: Dimension | null;
  roadmapCareer: string;
  onPlan: (title: string) => void;
  onExplore: () => void;
}) {
  const second = secondary === priority ? null : secondary;
  const others = sortCareers(results.careers, priority, second)
    .map(({ career }) => ({ career, match: matchFor(career, priority, second) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1))
    .filter(({ career }) => career.title !== roadmapCareer);
  return (
    <section className="mt-10" aria-labelledby="other-matches">
      <h2 id="other-matches" className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
        Your other matches
      </h2>
      <p className="mt-1 px-1 text-[13.5px] leading-snug text-ink-soft">
        Tap one to see a roadmap for it. A new roadmap replaces this one, so save your plan first if you want to keep it.
      </p>
      {others.length > 0 && <MatchList matches={others} roadmapCareer={null} onPick={onPlan} />}
      <button
        onClick={onExplore}
        className="glass mt-4 flex w-full items-center justify-between gap-3 rounded-[24px] p-5 text-left transition-transform hover:-translate-y-0.5"
      >
        <span>
          <span className="block text-[17px] font-semibold tracking-[-0.01em]">See your full career map</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-ink-soft">
            Every path worth exploring, how each one fits, and the majors that lead there.
          </span>
        </span>
        <ChevronIcon className="shrink-0 text-ink-soft" />
      </button>
    </section>
  );
}

/**
 * "My plan" (Jobs) before they've picked a path: their matches to pick one from, or a nudge to
 * update a roadmap a check-in made out of date. Their profile sits above it.
 */
export function PlanHomeStart({
  results,
  priority,
  secondary,
  staleCareer,
  onPlan,
  onExplore,
}: {
  results: CareerResults;
  priority: Dimension | null;
  secondary: Dimension | null;
  /** A roadmap that a check-in made out of date. */
  staleCareer: string | null;
  onPlan: (title: string) => void;
  onExplore: () => void;
}) {
  const second = secondary === priority ? null : secondary;
  const matches = sortCareers(results.careers, priority, second)
    .map(({ career }) => ({ career, match: matchFor(career, priority, second) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1));
  return (
    <main className="screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 pt-8 sm:px-5">
      <section aria-labelledby="pick-path">
        <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Your roadmap</p>
        {staleCareer ? (
          <>
            <h2 id="pick-path" className="mt-2 px-1 font-serif text-[28px] leading-tight tracking-[-0.02em]">
              Your roadmap needs an update
            </h2>
            <p className="mt-2 px-1 text-[15px] leading-relaxed text-ink-soft">
              Your roadmap for {staleCareer} was made before your last check-in. Make a fresh one, or pick another path
              below.
            </p>
            <button className="btn-primary mt-4 w-full" onClick={() => onPlan(staleCareer)}>
              Update my roadmap for {staleCareer}
            </button>
          </>
        ) : (
          <>
            <h2 id="pick-path" className="mt-2 px-1 font-serif text-[28px] leading-tight tracking-[-0.02em]">
              You haven&rsquo;t picked a path yet
            </h2>
            <p className="mt-2 px-1 text-[15px] leading-relaxed text-ink-soft">
              Pick a job from your matches and I&rsquo;ll make you a step-by-step roadmap for it.
            </p>
          </>
        )}
        {matches.length > 0 && <MatchList matches={matches} roadmapCareer={null} onPick={onPlan} />}
        <p className="mt-2 px-1 text-[12.5px] leading-snug text-ink-soft">{MATCH_DISCLAIMER}</p>
      </section>

      <button
        onClick={onExplore}
        className="glass mt-10 flex w-full items-center justify-between gap-3 rounded-[24px] p-5 text-left transition-transform hover:-translate-y-0.5"
      >
        <span>
          <span className="block text-[17px] font-semibold tracking-[-0.01em]">See your full career map</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-ink-soft">
            Every path worth exploring and how each one fits.
          </span>
        </span>
        <ChevronIcon className="shrink-0 text-ink-soft" />
      </button>
    </main>
  );
}
