"use client";

import { OutlookTag } from "./OutlookTag";
import { useEffect, useRef, useState } from "react";
import {
  EDUCATION_LABELS,
  EDUCATION_STAGES,
  StudyPlanSchema,
  type CourseReaction,
  type Education,
  type EducationStage,
  type Profile,
  type StudyEntry,
  type StudyKind,
} from "@/lib/schemas";
import { AuraOrb } from "./Aura";
import { Choice } from "./Choice";
import { HoldButton } from "./HoldButton";
import { Sheet } from "./Sheet";
import type { LinkedInStudies } from "@/lib/linkedinImport";
import { ArrowLeftIcon, CheckIcon, ChevronIcon, CloseIcon, HeartIcon } from "./Icons";
import { SUBJECT_PARTS, studyMatch } from "@/lib/match";
import { MatchRing } from "./MatchRing";
import { MajorInput } from "./MajorInput";
import { SampleBanner } from "./ProfileReview";

type Props = {
  profile: Profile;
  /** Careers on their map, best fits first. */
  careers: { title: string; one_liner: string }[];
  education: Education | null;
  onEducation: (education: Education) => void;
  entry: StudyEntry | null;
  onSave: (entry: StudyEntry) => void;
  reactions: Record<string, CourseReaction>;
  onReact: (course: string, reaction: CourseReaction | null) => void;
  onBack: () => void;
  onSavePlan: () => void;
  /** Match % of each career on their map, by title, so paths can be scored. */
  careerPercents: Record<string, number | null>;
  /** Shown as a tab of the results page, rather than as its own page. */
  embedded?: boolean;
  /** Shown at the top in place of the "Majors" label, e.g. the results header with their photo and name. */
  header?: React.ReactNode;
  /** Their latest studies from LinkedIn, so they aren't asked again. */
  fromLinkedIn?: LinkedInStudies | null;
  /** Fictional sample majors: shown as-is, with a sample banner and no editing or saving. */
  sample?: boolean;
};

const KIND_LABEL: Record<StudyKind, string> = {
  major: "Major",
  minor: "Minor or second major",
  electives: "Electives to add",
  postgraduate: "Postgraduate",
  short_courses: "Short courses",
};

const KIND_TINT: Record<StudyKind, string> = {
  major: "bg-aura-lavender/70 text-lavender-ink",
  minor: "bg-aura-sky/70 text-sky-ink",
  electives: "bg-aura-mint/80 text-mint-ink",
  postgraduate: "bg-aura-pink/70 text-pink-ink",
  short_courses: "bg-aura-cream text-cream-ink",
};

/**
 * Two questions per course, answered separately: have you taken it, and do you want it.
 * Each button turns off when tapped again, so either answer can be left blank.
 */
type ReactionOption = {
  key: keyof CourseReaction;
  value: boolean | "interested" | "not_interested";
  label: string;
  Icon: typeof HeartIcon | null;
  on: string;
};
const TAKEN_OPTIONS: ReactionOption[] = [
  { key: "taken", value: true, label: "Taken", Icon: CheckIcon, on: "bg-aura-mint text-mint-ink" },
  { key: "taken", value: false, label: "Not yet", Icon: null, on: "bg-aura-sky text-sky-ink" },
];
const INTEREST_OPTIONS: ReactionOption[] = [
  { key: "interest", value: "interested", label: "Interested", Icon: HeartIcon, on: "bg-aura-pink text-pink-ink" },
  { key: "interest", value: "not_interested", label: "Not interested", Icon: CloseIcon, on: "bg-ink/80 text-white" },
];

/** Groups in "Your course list". A course can be in more than one, e.g. taken and interested. */
const COURSE_GROUPS: { label: string; Icon: typeof HeartIcon; on: string; test: (r: CourseReaction) => boolean }[] = [
  { label: "Interested", Icon: HeartIcon, on: "bg-aura-pink text-pink-ink", test: (r) => r.interest === "interested" },
  { label: "Taken", Icon: CheckIcon, on: "bg-aura-mint text-mint-ink", test: (r) => r.taken === true },
  { label: "Not interested", Icon: CloseIcon, on: "bg-ink/80 text-white", test: (r) => r.interest === "not_interested" },
];

/** The "what do you study" box for each stage. Required where the suggestions build on their subject. */
const FIELD_PROMPT: Partial<Record<EducationStage, { label: string; placeholder: string; required: boolean }>> = {
  university: { label: "What are you studying?", placeholder: "Start typing, e.g. Business", required: true },
  graduated_open: { label: "What did you study?", placeholder: "Start typing, e.g. Biology", required: true },
  graduated_done: { label: "What did you study, if anything? (optional)", placeholder: "e.g. Communications", required: false },
};

/** What the suggestions were made from, to tell when they're out of date. */
export function studyKey(careers: { title: string }[], education: Education | null) {
  return JSON.stringify([careers.map((c) => c.title), education?.stage ?? null, education?.field.trim().toLowerCase() ?? ""]);
}

export function Study({
  profile,
  careers,
  education,
  onEducation,
  entry,
  onSave,
  reactions,
  onReact,
  onBack,
  onSavePlan,
  careerPercents,
  embedded = false,
  fromLinkedIn = null,
  header = null,
  sample = false,
}: Props) {
  const key = studyKey(careers, education);
  const [mode, setMode] = useState<"form" | "loading" | "plan">(entry && education ? "plan" : "form");
  const [draft, setDraft] = useState<Education>(
    education ?? { stage: fromLinkedIn?.suggestedStage ?? "university", field: fromLinkedIn?.field ?? "" },
  );
  // When their LinkedIn shows where they are, that's picked for them (they can still change it).
  const [chosen, setChosen] = useState(!!education || !!fromLinkedIn?.suggestedStage);
  // "In high school" when their LinkedIn shows a degree: ask before going on.
  const [confirmSchool, setConfirmSchool] = useState(false);
  // Show the LinkedIn studies as a summary rather than a box to type in, unless they choose to edit.
  const [editField, setEditField] = useState(false);
  const [fieldError, setFieldError] = useState(false);
  const fieldFromLinkedIn = !!fromLinkedIn && !editField && draft.field === fromLinkedIn.field;
  const [error, setError] = useState<string | null>(null);
  /** After "Update suggestions with my picks": what was sent, and which paths are new. */
  const [updated, setUpdated] = useState<{ interested: number; taken: number; notInterested: number; newNames: string[] } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [mode]);

  const generate = async (edu: Education) => {
    onEducation(edu);
    setMode("loading");
    setError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const pick = (test: (r: CourseReaction) => boolean) =>
      Object.keys(reactions).filter((c) => test(reactions[c])).slice(0, 80);
    try {
      const response = await fetch("/api/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          careers: careers.slice(0, 8),
          education: edu,
          reactions: {
            interested: pick((r) => r.interest === "interested"),
            taken: pick((r) => r.taken === true),
            not_for_me: pick((r) => r.interest === "not_interested"),
          },
        }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || "Couldn't find study suggestions. Please try again.");
      const plan = StudyPlanSchema.parse(data);
      // When refreshing an existing list, remember what changed so the page can say so.
      if (entry) {
        const before = new Set(entry.plan.paths.map((p) => p.name.trim().toLowerCase()));
        const sent = Object.values(reactions);
        setUpdated({
          interested: sent.filter((r) => r.interest === "interested").length,
          taken: sent.filter((r) => r.taken === true).length,
          notInterested: sent.filter((r) => r.interest === "not_interested").length,
          newNames: plan.paths.filter((p) => !before.has(p.name.trim().toLowerCase())).map((p) => p.name),
        });
      } else {
        setUpdated(null);
      }
      onSave({ plan, basedOn: studyKey(careers, edu), createdAt: Date.now() });
      setMode("plan");
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Couldn't find study suggestions. Please try again.");
      setMode(entry ? "plan" : "form");
    }
  };

  if (mode === "loading") {
    return (
      <main
        className={`screen-enter mx-auto flex w-full max-w-[460px] flex-col items-center justify-center gap-9 px-7 text-center ${
          embedded ? "min-h-[70dvh]" : "min-h-dvh"
        }`}
      >
        <AuraOrb state="thinking" className="!w-[min(46vw,190px)]" />
        <div role="status">
          <h1 className="font-serif text-[30px] leading-tight">Finding what you could study</h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[16px] leading-relaxed text-ink-soft">
            Matching subjects and courses to your careers and to what you enjoy. About 20 seconds.
          </p>
        </div>
      </main>
    );
  }

  if (sample && entry && education) {
    return (
      <PlanView
        entry={entry}
        education={education}
        stale={false}
        careerPercents={careerPercents}
        embedded={embedded}
        header={header}
        error={null}
        reactions={reactions}
        onReact={onReact}
        onUpdate={() => {}}
        onChangeEducation={() => {}}
        onBack={onBack}
        onSavePlan={onSavePlan}
        sample
      />
    );
  }

  if (mode === "plan" && entry && education) {
    return (
      <PlanView
        entry={entry}
        education={education}
        // Suggestions made before match % existed have no subject ratings, so offer to refresh them.
        stale={entry.basedOn !== key || entry.plan.paths.some((p) => !p.ratings)}
        careerPercents={careerPercents}
        embedded={embedded}
        header={header}
        error={error}
        updated={updated}
        reactions={reactions}
        onReact={onReact}
        onUpdate={() => void generate(education)}
        onChangeEducation={() => {
          setDraft(education);
          setMode("form");
        }}
        onBack={onBack}
        onSavePlan={onSavePlan}
      />
    );
  }

  const field = FIELD_PROMPT[draft.stage];
  const needsField = chosen && !!field?.required && draft.field.trim() === "";
  const linkedinDegree = fromLinkedIn?.level === "degree" ? fromLinkedIn : null;
  const degreePhrase = linkedinDegree
    ? linkedinDegree.degreeLabel === "university studies"
      ? linkedinDegree.suggestedStage === "university"
        ? "you're at university"
        : linkedinDegree.suggestedStage === "graduated_open"
          ? "you've been to university"
          : "university studies"
      : linkedinDegree.suggestedStage === "university"
        ? `you're studying for a ${linkedinDegree.degreeLabel}`
        : linkedinDegree.suggestedStage === "graduated_open"
          ? `you've finished a ${linkedinDegree.degreeLabel}`
          : `a ${linkedinDegree.degreeLabel}` // no dates, so not saying whether it's finished
    : "";
  // Picking a stage their LinkedIn contradicts: high school when it shows a degree, or
  // graduated when it shows they're still studying. Both need a confirmation to go on.
  const conflict: "school" | "graduated" | null = !linkedinDegree
    ? null
    : draft.stage === "high_school"
      ? "school"
      : linkedinDegree.suggestedStage === "university" && draft.stage.startsWith("graduated")
        ? "graduated"
        : null;
  const schoolConflict = conflict !== null;
  const submit = (confirmed = false) => {
    if (schoolConflict && !confirmed) {
      setConfirmSchool(true);
      return;
    }
    if (needsField) {
      setFieldError(true);
      document.getElementById("edu-field")?.focus();
      return;
    }
    void generate(draft);
  };

  return (
    <main className={`screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 sm:px-5 ${embedded ? "pt-4" : "pt-8"}`}>
      {(!embedded || (entry && education)) && (
        <button
          className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft"
          onClick={entry && education ? () => setMode("plan") : onBack}
        >
          <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />{entry && education ? "Back to my majors" : "My career map"}
        </button>
      )}
      {header ? <div className="mt-2">{header}</div> : (
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Majors</p>
      )}
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Which majors fit you?</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        Majors and courses ranked by how well they match you and the careers they lead to. First, where are you right
        now?
      </p>

      <section className="glass mt-6 rounded-[26px] p-5" aria-labelledby="edu-q">
        <h2 id="edu-q" className="text-[17px] font-semibold tracking-[-0.01em]">
          Where are you in your studies?
        </h2>
        <div className="mt-3">
          <Choice<EducationStage>
            name="education"
            label="Where are you in your studies?"
            options={EDUCATION_STAGES.map((s) => ({ value: s, label: EDUCATION_LABELS[s] }))}
            value={chosen ? draft.stage : null}
            onChange={(stage) => {
              setChosen(true);
              setDraft((d) => ({ ...d, stage }));
            }}
          />
        </div>
        {linkedinDegree && chosen && (schoolConflict || !(field && fieldFromLinkedIn)) && (
          <p
            className={`mt-4 rounded-2xl px-4 py-3 text-[14px] leading-snug ${
              schoolConflict ? "bg-cream-soft text-cream-ink" : "bg-aura-sky/30 text-ink"
            }`}
          >
            {schoolConflict ? (
              <>
                <span className="font-semibold">
                  {conflict === "graduated"
                    ? `You picked graduated, but your LinkedIn shows ${degreePhrase} and haven't finished yet.`
                    : `You picked high school, but your LinkedIn shows ${degreePhrase}.`}
                </span>{" "}
                {linkedinDegree.suggestedStage && (
                  <button
                    className="font-medium underline underline-offset-2"
                    onClick={() => setDraft((d) => ({ ...d, stage: linkedinDegree.suggestedStage! }))}
                  >
                    Use &ldquo;{EDUCATION_LABELS[linkedinDegree.suggestedStage]}&rdquo;
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="font-semibold">From your LinkedIn:</span> {degreePhrase}
                {draft.stage === linkedinDegree.suggestedStage ? ", so I've picked this for you. Change it if it's not right." : "."}
              </>
            )}
          </p>
        )}
        {chosen && field && fieldFromLinkedIn && (
          <div className="mt-5 rounded-2xl bg-aura-sky/30 px-4 py-3">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">From your LinkedIn</p>
            <p className="mt-1 text-[15px] font-medium leading-snug">{draft.field}</p>
            {linkedinDegree && draft.stage === linkedinDegree.suggestedStage && (
              <p className="mt-1 text-[13.5px] leading-snug text-ink-soft">
                It shows {degreePhrase}, so I&rsquo;ve picked &ldquo;{EDUCATION_LABELS[draft.stage]}&rdquo; for you.
              </p>
            )}
            <button
              className="mt-1 text-[13px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
              onClick={() => setEditField(true)}
            >
              Change
            </button>
          </div>
        )}
        {chosen && field && !fieldFromLinkedIn && (
          <div className="mt-5">
            <label htmlFor="edu-field" className="text-[14px] font-medium">
              {field.label}
            </label>
            <MajorInput
              id="edu-field"
              value={draft.field}
              onChange={(value) => {
                setDraft((d) => ({ ...d, field: value }));
                if (value.trim()) setFieldError(false);
              }}
              placeholder={field.placeholder}
              required={field.required}
              invalid={fieldError && needsField}
              describedBy={fieldError && needsField ? "edu-field-error" : undefined}
            />
            {fieldError && needsField && (
              <p id="edu-field-error" role="alert" className="mt-2 text-[13.5px] font-medium text-danger">
                Type what you {draft.stage === "university" ? "study" : "studied"} first, so the suggestions can build on it.
              </p>
            )}
          </div>
        )}
      </section>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-aura-pink/60 px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}

      <button className="btn-primary mt-6 w-full" disabled={!chosen} aria-disabled={needsField} onClick={() => submit()}>
        {draft.stage === "graduated_done" ? "Show courses I could take" : "Show what I could study"}
      </button>

      {confirmSchool && linkedinDegree && (
        <Sheet
          title={conflict === "graduated" ? "Continue as graduated?" : "Continue with high school?"}
          onClose={() => setConfirmSchool(false)}
        >
          <p className="text-[15.5px] leading-relaxed text-ink-soft">
            {conflict === "graduated" ? (
              <>
                You picked &ldquo;{EDUCATION_LABELS[draft.stage]}&rdquo;, but your LinkedIn shows {degreePhrase} and
                haven&rsquo;t graduated yet. If you continue, your suggestions will be for someone who has finished
                studying.
              </>
            ) : (
              <>
                You picked &ldquo;In high school&rdquo;, but your LinkedIn shows {degreePhrase}. If you continue, your
                suggestions will be for someone still in high school.
              </>
            )}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-start">
            {linkedinDegree.suggestedStage && (
              <button
                className="btn-primary flex-1"
                onClick={() => {
                  setDraft((d) => ({ ...d, stage: linkedinDegree.suggestedStage! }));
                  setConfirmSchool(false);
                }}
              >
                Use &ldquo;{EDUCATION_LABELS[linkedinDegree.suggestedStage]}&rdquo;
              </button>
            )}
            <HoldButton
              className="flex-1"
              seconds={2}
              idleHint="Press and hold for 2 seconds"
              hint={conflict === "graduated" ? "Hold for 2 seconds to continue as graduated" : "Hold for 2 seconds to continue with high school"}
              onConfirm={() => {
                setConfirmSchool(false);
                submit(true);
              }}
            >
              Yes, continue
            </HoldButton>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function PlanView({
  entry,
  education,
  stale,
  error,
  reactions,
  onReact,
  onUpdate,
  onChangeEducation,
  onBack,
  onSavePlan,
  careerPercents,
  embedded,
  header,
  sample = false,
  updated = null,
}: {
  updated?: { interested: number; taken: number; notInterested: number; newNames: string[] } | null;
  entry: StudyEntry;
  education: Education;
  stale: boolean;
  error: string | null;
  reactions: Record<string, CourseReaction>;
  onReact: (course: string, reaction: CourseReaction | null) => void;
  onUpdate: () => void;
  onChangeEducation: () => void;
  onBack: () => void;
  onSavePlan: () => void;
  careerPercents: Record<string, number | null>;
  embedded: boolean;
  header: React.ReactNode;
  sample?: boolean;
}) {
  const { plan } = entry;
  // Best match first; ties keep the AI's order.
  const ranked = plan.paths
    .map((path, i) => ({ path, i, match: studyMatch(path, careerPercents) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1) || a.i - b.i);
  const hasReactions = Object.keys(reactions).length > 0;
  const heading = education.stage === "graduated_done" ? "Courses you could take" : "What you could study";

  return (
    <main className={`screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 sm:px-5 ${embedded ? "pt-4" : "pt-8"}`}>
      {!embedded && (
        <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
          <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />My career map
        </button>
      )}
      {header ? <div className="mt-2">{header}</div> : (
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Majors</p>
      )}
      {sample && <SampleBanner />}
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">{heading}</h1>
      <p className="mt-4 text-[16.5px] leading-relaxed text-ink-soft">{plan.intro}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-white/75 px-3.5 py-1.5 text-[13px] font-medium">
          {EDUCATION_LABELS[education.stage]}
          {education.field.trim() ? ` · ${education.field.trim()}` : ""}
        </span>
        {!sample && (
          <button className="btn-quiet !min-h-8 !px-3 !text-[13px] text-ink-soft" onClick={onChangeEducation}>
            Change
          </button>
        )}
      </div>

      {stale && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-aura-cream px-4 py-3 text-[14px] text-cream-ink">
          <span>Your career map or studies changed since these were made.</span>
          <button className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-ink" onClick={onUpdate}>
            Update
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-aura-pink/60 px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}
      {updated && !error && (
        <div role="status" className="mt-4 rounded-2xl bg-mint-soft px-4 py-3 text-[14px] leading-snug text-mint-ink">
          <p className="font-semibold">
            <CheckIcon width={15} height={15} className="mr-1 inline-block align-[-3px]" />
            Updated with your picks
          </p>
          <p className="mt-0.5">
            {[
              updated.interested && `${updated.interested} you're interested in`,
              updated.taken && `${updated.taken} you've taken`,
              updated.notInterested && `${updated.notInterested} you're not interested in`,
            ]
              .filter(Boolean)
              .join(", ") || "No courses marked yet"}
            .{" "}
            {updated.newNames.length > 0
              ? `New: ${updated.newNames.join(", ")}.`
              : "The same subjects still fit best, re-ranked and explained with your picks in mind."}
          </p>
        </div>
      )}

      <p className="mt-6 px-1 text-[13.5px] text-ink-soft">
        Open a major&rsquo;s courses to mark the ones you&rsquo;ve taken or would like to.
      </p>

      <ol className="mt-3 flex flex-col gap-4">
        {ranked.map(({ path, i, match }) => (
          <li key={`${path.name}-${i}`}>
            <section className="glass rounded-[26px] p-5" aria-labelledby={`path-${i}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${KIND_TINT[path.kind]}`}>
                      {KIND_LABEL[path.kind]}
                    </span>
                    {path.less_obvious && (
                      <span className="rounded-full border border-ink/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-soft">
                        Less obvious
                      </span>
                    )}
                    <OutlookTag outlook={path.outlook} className="!text-[11.5px]" />
                    {updated?.newNames.includes(path.name) && (
                      <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-mint-ink">New</span>
                    )}
                  </div>
                  <h2 id={`path-${i}`} className="mt-2 text-[20px] font-semibold leading-snug tracking-[-0.015em]">
                    {path.name}
                  </h2>
                </div>
                <MatchRing percent={match.percent} />
              </div>
              <p className="mt-1.5 text-[15px] leading-relaxed">{path.why_fit}</p>
              {path.leads_to.length > 0 && (
                <p className="mt-2 text-[13.5px] leading-snug text-ink-soft">
                  <span className="font-semibold text-ink">Leads to: </span>
                  {path.leads_to.join(", ")}
                </p>
              )}

              <div className="mt-4">
              {(() => {
                const markedCount = path.courses.filter((c) => reactions[c.name]).length;
                return (
              <details className="group border-t border-ink/8">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[14px] [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="font-semibold">Courses you&rsquo;d take ({path.courses.length})</span>
                    {markedCount > 0 && <span className="text-ink-soft"> · {markedCount} marked</span>}
                  </span>
                  <ChevronIcon className="shrink-0 rotate-90 text-ink-soft transition-transform group-open:-rotate-90" />
                </summary>
                <p className="pb-1 text-[13.5px] leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink">What it&rsquo;s like: </span>
                  {path.what_its_like}
                </p>
              <ul className="divide-y divide-ink/8">
                {path.courses.map((course) => {
                  const current: CourseReaction = reactions[course.name] ?? {};
                  const notInterested = current.interest === "not_interested";
                  const toggle = (o: ReactionOption) => {
                    const next: CourseReaction = { ...current, [o.key]: current[o.key] === o.value ? undefined : o.value };
                    onReact(course.name, next.taken === undefined && next.interest === undefined ? null : next);
                  };
                  const group = (label: string, options: ReactionOption[]) => (
                    <div className="flex gap-1" role="group" aria-label={`${label}: ${course.name}`}>
                      {options.map((o) => {
                        const on = current[o.key] === o.value;
                        return (
                          <button
                            key={o.label}
                            aria-pressed={on}
                            onClick={() => toggle(o)}
                            className={`flex min-h-9 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                              on ? o.on : "bg-black/5 text-ink-soft hover:bg-black/10"
                            }`}
                          >
                            {o.Icon && <o.Icon width={14} height={14} className="shrink-0" />}
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                  );
                  return (
                    <li key={course.name} className="py-3">
                      <div className={`min-w-0 ${notInterested ? "opacity-50" : ""}`}>
                        <p className="text-[15px] font-semibold leading-snug">{course.name}</p>
                        <p className="mt-0.5 text-[13.5px] leading-snug text-ink-soft">{course.about}</p>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        {group("Have you taken it", TAKEN_OPTIONS)}
                        <span aria-hidden="true" className="hidden h-5 w-px bg-ink/10 min-[400px]:block" />
                        {group("Are you interested", INTEREST_OPTIONS)}
                      </div>
                    </li>
                  );
                })}
              </ul>
              </details>
                );
              })()}
              <details className="group border-t border-ink/8">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[14px] [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="font-semibold">How this match is worked out</span>
                    <span className="text-ink-soft">
                      {" "}
                      · subject {match.subject === null ? "unknown" : `${match.subject}%`} · career{" "}
                      {match.career === null ? "unknown" : `${match.career}%`}
                    </span>
                  </span>
                  <ChevronIcon className="shrink-0 rotate-90 text-ink-soft transition-transform group-open:-rotate-90" />
                </summary>
                <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">
                  Half is how well the subject itself suits you (Strong 100, Good 75, Mixed 45, Low 15). Half is the best
                  match among the careers it leads to
                  {match.bestCareer ? ` (${match.bestCareer}, ${match.career}%)` : ""}. Rounded to the nearest 5. It
                  isn&rsquo;t your chance of being admitted.
                </p>
                {path.ratings && (
                  <ul className="mt-2 flex flex-col gap-1.5 pb-3">
                    {SUBJECT_PARTS.map(([k, label]) => (
                      <li key={k} className="text-[12.5px] leading-snug">
                        <span className="font-semibold">
                          {label}: {path.ratings[k].level}.
                        </span>{" "}
                        <span className="text-ink-soft">{path.ratings[k].reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
              </div>
            </section>
          </li>
        ))}
      </ol>

      {/* The person's own list: what they'd try, what they've done, what to skip. */}
      <section className="mt-6 rounded-[26px] border border-dashed border-ink/20 p-5" aria-labelledby="my-courses">
        <h2 id="my-courses" className="text-[17px] font-semibold tracking-[-0.01em]">
          Your course list
        </h2>
        {hasReactions ? (
          <>
            {COURSE_GROUPS.map((g) => {
              const items = Object.keys(reactions).filter((c) => g.test(reactions[c]));
              if (!items.length) return null;
              return (
                <div key={g.label} className="mt-3">
                  <p className="text-[13px] font-semibold text-ink-soft">
                    <g.Icon width={14} height={14} className="mr-1 inline-block align-[-2px]" />
                    {g.label} ({items.length})
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map((c) => (
                      <li key={c} className={`rounded-full px-3 py-1 text-[13px] font-medium ${g.on}`}>
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <p className="mt-4 text-[13px] leading-snug text-ink-soft">
              {sample
                ? "This is a sample, so your picks aren\u2019t saved. Start a conversation to get majors of your own."
                : "Saved with your plan. Courses you\u2019ve taken can go into your portfolio later."}
            </p>
          </>
        ) : (
          <p className="mt-2 text-[14px] text-ink-soft">Nothing marked yet. Your picks will collect here.</p>
        )}
      </section>

      <p className="mt-5 px-1 text-[13px] leading-relaxed text-ink-soft">{plan.caveat}</p>
      {plan.paths.some((p) => p.outlook) && (
        <p className="mt-2 px-1 text-[12.5px] leading-relaxed text-ink-soft">
          Tags like &ldquo;Growing field&rdquo; or &ldquo;Shrinking demand&rdquo; are general trends from AI, not live job
          data, and vary by country.
        </p>
      )}

      {!sample && error && (
        <p role="alert" className="mt-6 rounded-2xl bg-aura-pink/60 px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}
      {!sample && !hasReactions && !stale && (
        <p className="mt-6 px-1 text-center text-[13px] text-ink-soft">Mark a course above to update these suggestions.</p>
      )}
      {!sample && (
      <div className={`${!hasReactions && !stale ? "mt-2" : "mt-6"} flex flex-col gap-2 sm:flex-row`}>
        <button className="btn-primary flex-1" disabled={!hasReactions && !stale} onClick={onUpdate}>
          Update suggestions with my picks
        </button>
        <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={onSavePlan}>
          Save my plan
        </button>
      </div>
      )}
    </main>
  );
}
