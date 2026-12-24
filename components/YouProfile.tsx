"use client";

import { useState } from "react";
import { sortCareers } from "./Heatmap";
import { ProfilePhoto } from "./ProfilePhoto";
import { ArrowLeftIcon, CheckIcon, ChevronIcon, GraduationIcon, HeartIcon, StarIcon, StarOutlineIcon } from "./Icons";
import { MATCH_DISCLAIMER, matchBand, matchFor } from "@/lib/match";
import { MatchRing } from "./MatchRing";
import {
  DIMENSION_LABELS,
  EDUCATION_LABELS,
  type CareerResults,
  type CourseReaction,
  type Dimension,
  type Education,
  type Profile,
  type ProfileSection,
  type RoadmapEntry,
} from "@/lib/schemas";

/** The profile sections worth showing on a one-page summary, in reading order. */
export const SECTIONS: { key: ProfileSection; title: string; tint: string }[] = [
  { key: "interests", title: "What you enjoy", tint: "bg-aura-pink/45" },
  { key: "strengths", title: "Your strengths", tint: "bg-aura-sky/45" },
  { key: "experience", title: "What you've done", tint: "bg-aura-mint/50" },
  { key: "values", title: "What makes work worthwhile", tint: "bg-aura-lavender/55" },
  { key: "work_environment", title: "Your ideal working day", tint: "bg-aura-cream/80" },
  { key: "life_vision", title: "Life in ten years", tint: "bg-aura-pink/35" },
  { key: "financial_priorities", title: "Money and time", tint: "bg-aura-mint/40" },
  { key: "sustainability", title: "Under pressure", tint: "bg-aura-sky/30" },
  { key: "dislikes", title: "What drains you", tint: "bg-black/5" },
  { key: "constraints", title: "Practical constraints", tint: "bg-black/5" },
];

/** Everything Lumen knows about them, section by section. Shared by the profile page and "My plan". */
export function ProfileKnowledge({
  profile,
  onEdit,
  className = "mt-7",
  collapsed = false,
}: {
  profile: Profile;
  onEdit: () => void;
  className?: string;
  /** Show just the first few topics, with "Show all" for the rest. */
  collapsed?: boolean;
}) {
  const [showAll, setShowAll] = useState(!collapsed);
  const sections = SECTIONS.filter(({ key }) => profile[key].some((it) => it.value.trim()));
  const shown = showAll ? sections : sections.slice(0, 3);
  return (
    <section className={className} aria-labelledby="about-you">
      <div className="flex items-baseline justify-between px-1">
        <h2 id="about-you" className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          What Lumen knows about you
        </h2>
        <button onClick={onEdit} className="text-[13px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
          Edit
        </button>
      </div>
      <dl className="glass mt-3 divide-y divide-ink/8 rounded-[24px] px-4 sm:px-5">
        {shown.map(({ key, title, tint }) => (
          <div key={key} className="py-3.5">
            <dt className="text-[13px] font-semibold text-ink-soft">{title}</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {profile[key]
                .filter((it) => it.value.trim())
                .map((item, i) => (
                  <span key={i} className={`rounded-full px-3 py-1 text-[13.5px] leading-snug ${tint}`}>
                    {item.value}
                  </span>
                ))}
            </dd>
          </div>
        ))}
        {sections.length > 3 && (
          <div className="py-1">
            <button
              onClick={() => setShowAll(!showAll)}
              aria-expanded={showAll}
              className="flex min-h-11 w-full items-center justify-between text-[14px] font-semibold"
            >
              {showAll ? "Show less" : `Show all ${sections.length} topics`}
              <ChevronIcon className={`shrink-0 text-ink-soft transition-transform ${showAll ? "-rotate-90" : "rotate-90"}`} />
            </button>
          </div>
        )}
      </dl>
      {showAll && profile.unknowns.length > 0 && (
        <p className="mt-3 px-1 text-[13px] leading-snug text-ink-soft">Not covered yet: {profile.unknowns.join(", ")}.</p>
      )}
    </section>
  );
}

/**
 * Careers ranked by match %. With onPick, each row is a button (e.g. to plan a roadmap for it).
 */
export function MatchList({
  matches,
  roadmapCareer,
  onPick,
  startAt = 1,
}: {
  matches: { career: CareerResults["careers"][number]; match: ReturnType<typeof matchFor> }[];
  roadmapCareer: string | null;
  onPick?: (title: string) => void;
  startAt?: number;
}) {
  return (
    <ol className="glass mt-3 flex flex-col gap-1 rounded-[26px] p-3">
      {matches.map(({ career, match }, i) => {
        const body = (
          <>
            <MatchRing percent={match.percent} size={56} showBand={false} />
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px] font-semibold leading-snug">
                <span className="mr-1.5 text-ink-soft">{i + startAt}.</span>
                {career.title}
                {roadmapCareer === career.title && (
                  <span className="ml-2 rounded-full bg-aura-mint/70 px-2 py-0.5 text-[11px] font-semibold">Your roadmap</span>
                )}
              </p>
              <p className="mt-0.5 text-[12.5px] text-ink-soft">
                {matchBand(match.percent)} · based on {match.rated} of {match.total} areas
              </p>
            </div>
            {onPick && <ChevronIcon className="shrink-0 text-ink-soft" />}
          </>
        );
        return (
          <li key={career.title}>
            {onPick ? (
              <button
                onClick={() => onPick(career.title)}
                className="flex w-full items-center gap-4 rounded-2xl p-2 text-left transition-colors hover:bg-black/[0.04]"
              >
                {body}
              </button>
            ) : (
              <div className="flex items-center gap-4 p-2">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

type Props = {
  profile: Profile;
  results: CareerResults;
  priority: Dimension | null;
  secondary: Dimension | null;
  user: { username: string; photo: string | null } | null;
  education: Education | null;
  courseReactions: Record<string, CourseReaction>;
  roadmap: RoadmapEntry | null;
  onEditIdentity: () => void;
  onEditProfile: () => void;
  onStudy: () => void;
  onBack: () => void;
  onSavePlan: () => void;
};

export function YouProfile({
  profile,
  results,
  priority,
  secondary,
  user,
  education,
  courseReactions,
  roadmap,
  onEditIdentity,
  onEditProfile,
  onStudy,
  onBack,
  onSavePlan,
}: Props) {
  const second = secondary === priority ? null : secondary;
  const matches = sortCareers(results.careers, priority, second)
    .map(({ career }) => ({ career, match: matchFor(career, priority, second) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1));

  const liked = Object.entries(courseReactions).filter(([, r]) => r.interest === "interested").map(([c]) => c);
  const taken = Object.entries(courseReactions).filter(([, r]) => r.taken).map(([c]) => c);

  return (
    <main className="screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 pt-8 sm:px-5">
      <button onClick={onBack} className="px-1 text-[13.5px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />My career map
      </button>

      {/* Identity */}
      <section className="glass relative mt-5 overflow-hidden rounded-[30px] p-5 sm:p-6">
        <div className="relative flex items-center gap-4">
          <ProfilePhoto photo={user?.photo ?? null} username={user?.username ?? null} size={80} />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Your profile</p>
            <h1 className="truncate font-serif text-[32px] leading-tight tracking-[-0.02em]">{user?.username ?? "You"}</h1>
            <button onClick={onEditIdentity} className="text-[13px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
              {user ? "Change photo or username" : "Add a photo and username"}
            </button>
          </div>
        </div>
        <p className="relative mt-5 text-[16px] leading-relaxed">{profile.summary}</p>
        <div className="relative mt-4 flex flex-wrap gap-2">
          {education && (
            <span className="rounded-full bg-white/80 px-3 py-1.5 text-[13px] font-medium">
              <GraduationIcon width={15} height={15} className="inline-block align-[-3px] mr-1" />{EDUCATION_LABELS[education.stage]}
              {education.field ? ` · ${education.field}` : ""}
            </span>
          )}
          {priority && (
            <span className="rounded-full bg-[#d9cffa] px-3 py-1.5 text-[13px] font-semibold text-[#1d1d1f]">
              <StarIcon width={14} height={14} className="inline-block align-[-2px] mr-1" />Matters most: {DIMENSION_LABELS[priority].short}
            </span>
          )}
          {second && (
            <span className="rounded-full bg-[#b9dcf6] px-3 py-1.5 text-[13px] font-semibold text-[#1d1d1f]">
              <StarOutlineIcon width={14} height={14} className="inline-block align-[-2px] mr-1" />Then: {DIMENSION_LABELS[second].short}
            </span>
          )}
        </div>
      </section>

      {/* Best matches */}
      <section className="mt-7" aria-labelledby="matches">
        <h2 id="matches" className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          Your best matches
        </h2>
        <MatchList matches={matches} roadmapCareer={roadmap?.career ?? null} />
        <p className="mt-2 px-1 text-[12.5px] leading-snug text-ink-soft">{MATCH_DISCLAIMER}</p>
      </section>

      {/* Who you are */}
      <ProfileKnowledge profile={profile} onEdit={onEditProfile} />

      {/* Courses */}
      <section className="mt-7" aria-labelledby="courses">
        <h2 id="courses" className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          Your courses
        </h2>
        {liked.length + taken.length > 0 ? (
          <div className="glass mt-3 rounded-[22px] p-4">
            {liked.length > 0 && (
              <>
                <p className="flex items-center gap-1 text-[13px] font-semibold"><HeartIcon width={14} height={14} className="shrink-0" />Interested</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {liked.map((c) => (
                    <li key={c} className="rounded-full bg-aura-pink/45 px-3 py-1 text-[13px]">{c}</li>
                  ))}
                </ul>
              </>
            )}
            {taken.length > 0 && (
              <>
                <p className={`flex items-center gap-1 text-[13px] font-semibold ${liked.length ? "mt-3" : ""}`}><CheckIcon width={14} height={14} className="shrink-0" />Taken</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {taken.map((c) => (
                    <li key={c} className="rounded-full bg-aura-mint/55 px-3 py-1 text-[13px]">{c}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : null}
        <button
          onClick={onStudy}
          className="glass mt-3 flex w-full items-center justify-between gap-3 rounded-[22px] p-4 text-left transition-transform hover:-translate-y-0.5"
        >
          <span className="text-[14.5px] font-medium">
            {liked.length + taken.length > 0 ? "Mark more courses" : "Find courses you'd like to study"}
          </span>
          <ChevronIcon className="shrink-0 text-ink-soft" />
        </button>
      </section>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <button className="btn-primary flex-1" onClick={onSavePlan}>
          Save my profile and plan
        </button>
        <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onBack}>
          Back to my career map
        </button>
      </div>
    </main>
  );
}
