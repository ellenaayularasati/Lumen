"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { ArrowLeftIcon } from "@/components/Icons";
import { HelpChat } from "@/components/HelpChat";
import { WorkQuestion } from "@/components/WorkQuestion";
import { ConnectAI } from "@/components/ConnectAI";
import { getAiSettings, installAiFetch } from "@/lib/clientAi";
import { WORK_LABELS, type Education, type Work } from "@/lib/schemas";
import type { HelpTarget } from "@/lib/help";
import { DIMENSION_LABELS as HELP_DIMS } from "@/lib/schemas";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuraBackground } from "@/components/Aura";
import { Checkin } from "@/components/Checkin";
import { Conversation } from "@/components/Conversation";
import { Feedback } from "@/components/Feedback";
import { Heatmap, ResultsHeader, sortCareers } from "@/components/Heatmap";
import { Loading } from "@/components/Loading";
import { ProfileSetup } from "@/components/ProfileSetup";
import { Goodbye } from "@/components/Goodbye";
import { MajorFitCard, majorFitKey } from "@/components/MajorFit";
import { PlanHomeFooter, PlanHomeHeader, PlanHomeStart } from "@/components/PlanHome";
import { RefreshMatches } from "@/components/RefreshMatches";
import { STEP_FEELING_TEXT } from "@/lib/schemas";
import { Priority } from "@/components/Priority";
import { ProfileReview } from "@/components/ProfileReview";
import { Roadmap } from "@/components/Roadmap";
import { defaultSimulator, Simulator } from "@/components/Simulator";
import { Study } from "@/components/Study";
import { ResultsChooser, ResultsTabs, type ResultsView } from "@/components/ResultsSwitch";
import { matchFor } from "@/lib/match";
import { Welcome } from "@/components/Welcome";
import { YouProfile } from "@/components/YouProfile";
import { useSession, type Stage } from "@/hooks/useSession";
import { primeVoice } from "@/hooks/useSpeech";
import { downloadPlan, readPlan } from "@/lib/planFile";
import { SAMPLE_EDUCATION, SAMPLE_PROFILE, SAMPLE_RESULTS, SAMPLE_STUDY } from "@/lib/sample";
import { linkedinCurrentJob, linkedinStudies, mergeLinkedIn } from "@/lib/linkedinImport";
import {
  CareerResultsSchema,
  PROFILE_SECTIONS,
  ProfileSchema,
  type AdaptResult,
  type CheckinInput,
  type Profile,
  type RoadmapInputs,
} from "@/lib/schemas";

const CHECKIN_NOTE = "Latest check-in (takes precedence):";

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data as unknown;
}

/** Drop empty items the person added but never filled in. */
function cleanProfile(profile: Profile): Profile {
  const cleaned = { ...profile };
  for (const section of PROFILE_SECTIONS) {
    cleaned[section] = profile[section].filter((item) => item.value.trim() !== "");
  }
  return cleaned;
}

export default function Home() {
  const { session, ready, update, reset } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [openError, setOpenError] = useState<string | null>(null);
  const inFlight = useRef<string | null>(null);
  const epoch = useRef(0);

  const { stage, profile, results, messages } = session;

  // Bumped on "Start over" so the helper's chat clears too.
  const [helpKey, setHelpKey] = useState(0);
  // Changing their answer to "Are you working right now?" on the Jobs tab.
  const [editWork, setEditWork] = useState(false);
  // Bring your own key: null until we know whether this server has its own key (only on the
  // owner's computer). "connect" holds what to do once they've connected.
  const [serverKey, setServerKey] = useState<boolean | null>(null);
  const [aiConnected, setAiConnected] = useState(false);
  const [connect, setConnect] = useState<{ then: (() => void) | null } | null>(null);
  useEffect(() => {
    installAiFetch();
    fetch("/api/ai")
      .then((r) => r.json())
      .then((d) => setServerKey(Boolean(d?.serverKey)))
      .catch(() => setServerKey(false));
    // A request found no key, or a rejected one: ask them to connect (again).
    const needed = () => setConnect({ then: null });
    window.addEventListener("lumen-ai-needed", needed);
    return () => window.removeEventListener("lumen-ai-needed", needed);
  }, []);
  /** Runs `then` right away if an AI is available, otherwise after they connect one. */
  const ensureAi = useCallback(
    (then: () => void) => {
      if (serverKey || getAiSettings()) then();
      else setConnect({ then });
    },
    [serverKey],
  );
  const resetAll = useCallback(() => {
    setHelpKey((k) => k + 1);
    epoch.current++;
    inFlight.current = null;
    setError(null);
    reset();
  }, [reset]);

  // Build the profile once the conversation ends.
  useEffect(() => {
    if (!ready || stage !== "review" || profile || error) return;
    const key = `profile-${epoch.current}-${attempt}`;
    if (inFlight.current === key) return;
    inFlight.current = key;
    const startedEpoch = epoch.current;
    postJson("/api/profile", { messages })
      .then((data) => {
        if (startedEpoch !== epoch.current) return;
        const extracted = ProfileSchema.parse(data);
        // Add what they imported from LinkedIn, so they don't have to say it all out loud.
        update((s) => ({ profile: s.linkedin ? mergeLinkedIn(extracted, s.linkedin) : extracted }));
      })
      .catch((e: unknown) => {
        if (startedEpoch !== epoch.current) return;
        setError(e instanceof Error ? e.message : "Couldn't summarise the conversation.");
      });
  }, [ready, stage, profile, error, attempt, messages, update]);

  // Build the career map once the profile is confirmed.
  useEffect(() => {
    if (!ready || stage !== "results" || results || error || !profile) return;
    const key = `careers-${epoch.current}-${attempt}`;
    if (inFlight.current === key) return;
    inFlight.current = key;
    const startedEpoch = epoch.current;
    postJson("/api/careers", {
      profile: cleanProfile(profile),
      work: session.sample ? null : session.work,
      corrections: session.corrections,
      priority: session.priority,
      secondary: session.secondary,
    })
      .then((data) => {
        if (startedEpoch !== epoch.current) return;
        update({ results: CareerResultsSchema.parse(data) });
      })
      .catch((e: unknown) => {
        if (startedEpoch !== epoch.current) return;
        setError(e instanceof Error ? e.message : "Couldn't build the career map.");
      });
  }, [ready, stage, results, error, attempt, profile, session.corrections, session.priority, session.secondary, update]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  // "What to study" is now the Majors tab of the results.
  useEffect(() => {
    if (ready && stage === "study") update({ stage: "results", resultsView: "majors" });
  }, [ready, stage, update]);

  // Start loading the coach's voice in the background as soon as the app opens.
  useEffect(() => {
    fetch("/api/speak").catch(() => undefined);
  }, []);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  const go = (patch: Parameters<typeof update>[0]) => {
    setError(null);
    setAttempt((n) => n + 1);
    update(patch);
  };

  // Saving needs a username for the file name, so send people to make a profile first.
  const savePlan = (next?: Stage) => {
    if (!profile || !results) return;
    if (!session.username || !session.userToken) {
      go({ stage: "avatar", profileReturn: { stage: next ?? stage, save: true } });
      return;
    }
    downloadPlan({
      profile,
      priority: session.priority,
      secondary: session.secondary,
      username: session.username,
      userToken: session.userToken,
      photo: session.photo,
      corrections: session.corrections,
      results,
      roadmap: session.roadmap,
      simulator: session.simulator,
      checkins: session.checkins,
      lastAdaptation: session.lastAdaptation,
      education: session.education,
      work: session.work,
      study: session.study,
      courseReactions: session.courseReactions,
      linkedin: session.linkedin,
      majorFits: session.majorFits,
    });
    if (next) go({ stage: next });
  };

  /**
   * Apply a check-in result: new profile, a fresh map. A full check-in marks the roadmap for refresh;
   * "Refresh my matches" keeps it and remembers the old match % so the new map can show what moved.
   */
  const applyAdaptation = (
    result: AdaptResult,
    input: CheckinInput,
    options: { keepRoadmap?: boolean; before?: { title: string; percent: number | null }[] } = {},
  ) =>
    go((s) => ({
      stage: "results",
      results: null,
      resultsView: "jobs",
      matchesBefore: options.before ?? null,
      profile: result.updated_profile,
      priority: input.newPriority ?? s.priority,
      secondary: input.newPriority ? (input.newSecondary ?? null) : s.secondary,
      // Keep the person's own corrections; replace any earlier check-in note with the latest one.
      corrections: [
        ...s.corrections.split("\n").filter((line) => line.trim() && !line.startsWith(CHECKIN_NOTE)),
        `${CHECKIN_NOTE} ${result.note_for_map}`,
      ].join("\n"),
      roadmap: s.roadmap ? { ...s.roadmap, stale: options.keepRoadmap ? s.roadmap.stale : true } : null,
      lastAdaptation: {
        summary: result.summary,
        advice: result.advice,
        direction: result.direction,
        carried_skills: result.carried_skills,
      },
      checkins: [
        ...s.checkins,
        {
          date: Date.now(),
          summary: result.summary,
          direction: result.direction,
          priority: input.newPriority ?? s.priority,
          secondary: input.newPriority ? (input.newSecondary ?? null) : s.secondary,
        },
      ],
    }));

  const openPlan = async (file: File) => {
    setOpenError(null);
    try {
      const plan = await readPlan(file);
      epoch.current++;
      inFlight.current = null;
      reset();
      go({
        // Always open on "My plan": their profile, then their roadmap or what's still to pick.
        stage: "plan",
        roadmapCareer: plan.roadmap?.career ?? null,
        sample: false,
        profile: plan.profile,
        priority: plan.priority,
        secondary: plan.secondary ?? null,
        username: plan.username ?? null,
        userToken: plan.userToken ?? null,
        photo: plan.photo ?? null,
        corrections: plan.corrections,
        results: plan.results,
        roadmap: plan.roadmap,
        planInputs: plan.roadmap?.inputs ?? null,
        simulator: plan.simulator,
        checkins: plan.checkins,
        lastAdaptation: plan.lastAdaptation,
        education: plan.education ?? null,
        work: plan.work ?? null,
        study: plan.study ?? null,
        courseReactions: plan.courseReactions ?? {},
        linkedin: plan.linkedin ?? null,
        majorFits: plan.majorFits ?? {},
      });
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : "Couldn't open that file.");
    }
  };

  if (!ready) return <AuraBackground tone="light" />;

  const hasConversation = messages.some((m) => m.role === "user");
  const { roadmap } = session;
  // Finished steps, with how they felt when the person said ("loved it", "didn't enjoy it").
  const felt = (i: number) => {
    const f = roadmap?.feelings?.[String(i)];
    return f ? ` (${STEP_FEELING_TEXT[f]})` : "";
  };
  const completedSteps = roadmap
    ? roadmap.done.filter((i) => roadmap.plan.steps[i]).map((i) => `${roadmap.plan.steps[i].title}${felt(i)}`)
    : [];
  // Courses and resources from the roadmap they said they've taken, with how they felt if they said.
  const takenResources = roadmap
    ? Object.entries(roadmap.resourcesTaken ?? {}).flatMap(([key, value]) => {
        const [step, res] = key.split(":").map(Number);
        const resource = roadmap.plan.steps[step]?.resources[res];
        if (!resource) return [];
        const how = value === "taken" ? "" : `, ${STEP_FEELING_TEXT[value]}`;
        return [`Took ${resource.name} (${resource.provider}${how})`];
      })
    : [];
  completedSteps.push(...takenResources);
  completedSteps.splice(30); // the check-in accepts up to 30
  const acquired = roadmap
    ? [
        ...roadmap.done.filter((i) => roadmap.plan.steps[i]).map((i) => `${roadmap.plan.steps[i].title}: ${roadmap.plan.steps[i].outcome}${felt(i)}`),
        ...takenResources,
      ].slice(0, 40)
    : [];
  const currency = session.planInputs?.currency ?? session.simulator?.currency ?? "USD";
  const roadmapCareer = session.roadmapCareer
    ? (results?.careers.find((c) => c.title === session.roadmapCareer) ??
      (roadmap?.career === session.roadmapCareer ? { title: roadmap.career, one_liner: "", skills_to_explore: [] } : null))
    : null;
  const planDefaults: RoadmapInputs = session.planInputs ?? {
    stage: "Undergraduate student",
    qualifications: (profile?.experience ?? []).map((e) => e.value).join("\n"),
    hoursPerWeek: 6,
    months: 6,
    budget: 50,
    currency,
  };

  const first = session.priority;
  const second = session.secondary === session.priority ? null : session.secondary;
  const careerPercents: Record<string, number | null> = Object.fromEntries(
    (results?.careers ?? []).map((c) => [c.title, matchFor(c, first, second).percent]),
  );
  // Current work: their answer on the Jobs tab, or a "Present" role on their LinkedIn.
  // "My plan" home: a saved plan (they gave a name) or a roadmap they've made.
  const hasPlanHome = Boolean(profile && results && (roadmap || session.username));
  const planHeader = profile ? (
    <PlanHomeHeader
      user={session.username ? { username: session.username, photo: session.photo } : null}
      profile={profile}
      education={session.education}
      onProfile={() => go({ stage: "you" })}
      onEditProfile={() => go({ stage: "review" })}
      onReset={resetAll}
    />
  ) : null;
  const renderStudy = (header: React.ReactNode, onBack: () => void) =>
    profile && results ? (
              <Study
                        profile={cleanProfile(profile)}
                        careers={sortCareers(results.careers, session.priority, session.secondary).map(({ career }) => ({
                          title: career.title,
                          one_liner: career.one_liner,
                        }))}
                        education={session.sample ? SAMPLE_EDUCATION : session.education}
                        onEducation={(education) => update({ education })}
                        entry={session.sample ? SAMPLE_STUDY : session.study}
                        sample={session.sample}
                        onSave={(study) => update({ study })}
                        reactions={session.courseReactions}
                        onReact={(course, reaction) =>
                          update((s) => {
                            const next = { ...s.courseReactions };
                            if (reaction) next[course] = reaction;
                            else delete next[course];
                            return { courseReactions: next };
                          })
                        }
                        onBack={onBack}
                        onSavePlan={() => savePlan()}
                        careerPercents={careerPercents}
                        embedded
                        fromLinkedIn={linkedinStudies(session.linkedin)}
                        header={header}
                      />
    ) : null;

  // Where they are in their studies: what they told the Majors page, else what LinkedIn shows.
  const liStudies = linkedinStudies(session.linkedin);
  const fitEducation: Education | null =
    session.education ??
    (liStudies?.suggestedStage && liStudies.field ? { stage: liStudies.suggestedStage, field: liStudies.field } : null);
  const coursesTaken = Object.entries(session.courseReactions)
    .filter(([, r]) => r.taken)
    .map(([name]) => name);
  /** "Your major and this job", for the career map and the roadmap. Not in sample mode. */
  const majorFit = (career: { title: string; one_liner: string }, className?: string) =>
    session.sample ? null : (
      <MajorFitCard
        career={career}
        education={fitEducation}
        fit={fitEducation ? (session.majorFits?.[majorFitKey(career.title, fitEducation)] ?? null) : null}
        taken={coursesTaken}
        onFit={(fit) =>
          fitEducation &&
          update((s) => ({ majorFits: { ...(s.majorFits ?? {}), [majorFitKey(career.title, fitEducation)]: fit } }))
        }
        onMajors={() =>
          stage === "plan" ? update({ planView: "majors" }) : go({ stage: "results", resultsView: "majors" })
        }
        className={className}
      />
    );
  const linkedinJob = linkedinCurrentJob(session.linkedin);
  const work: Work | null = session.work ?? (linkedinJob ? { status: "full_time", title: linkedinJob, fromLinkedIn: true } : null);
  const workNote = !work
    ? null
    : work.fromLinkedIn
      ? `${work.title} (from your LinkedIn)`
      : work.status === "not_working"
        ? WORK_LABELS.not_working
        : `${work.title}${work.status === "part_time" ? " (part-time)" : work.status === "between_jobs" ? " (last job)" : ""}`;
  const saveWork = (next: Work) => {
    setEditWork(false);
    const before = session.work ?? (linkedinJob ? work : null);
    const same = before && before.status === next.status && before.title.trim() === next.title.trim();
    // The first map was drawn without any work info, which matches "not working".
    const unchanged = same || (!before && next.status === "not_working");
    window.scrollTo({ top: 0 });
    update(unchanged ? { work: next } : { work: next, results: null, matchesBefore: null });
  };
  const showView = (view: ResultsView) => {
    update({ stage: "results", resultsView: view });
    window.scrollTo({ top: 0 });
  };
  const heatmap = results ? (
    <Heatmap
      majorFit={(career) => majorFit(career, "mt-5")}
      results={results}
      sample={session.sample}
      priority={session.priority}
      secondary={session.secondary}
      user={session.username ? { username: session.username, photo: session.photo } : null}
      onProfile={() => go({ stage: "you" })}
      onAdjust={() => go({ stage: "review" })}
      onFeedback={() => go({ stage: "feedback" })}
      onReset={resetAll}
      roadmap={roadmap}
      adaptation={session.lastAdaptation}
      checkins={session.checkins}
      // Their own roadmap opens on "My plan"; any other career opens its roadmap form.
      onPlan={(title) =>
        session.roadmap?.career === title && !session.roadmap.stale
          ? go({ stage: "plan", roadmapCareer: title })
          : go({ stage: "roadmap", roadmapCareer: title })
      }
      onSimulator={() => go({ stage: "simulator" })}
      onCheckin={() => go({ stage: "checkin", checkinFrom: "results" })}
      matchesBefore={session.matchesBefore}
      onDismissChanges={() => update({ matchesBefore: null })}
      workNote={workNote}
      onChangeWork={() => {
        setEditWork(true);
        window.scrollTo({ top: 0 });
      }}
      onSavePlan={() => savePlan("feedback")}
      jobLocation={session.simulator?.options.find((o) => o.city.trim())?.city ?? ""}
    />
  ) : null;

  // "Ask Lumen" helper: where they are, where it can send them, and a short summary of their results.
  const hasPlan = Boolean(roadmap && !roadmap.stale && !session.sample);
  const helpAvailable: HelpTarget[] = [
    ...(results ? (["jobs"] as const) : []),
    ...(results && profile ? (["majors"] as const) : []),
    ...(hasPlan ? (["plan"] as const) : []),
    ...(results && profile && !session.sample ? (["profile", "edit_profile", "checkin"] as const) : []),
    ...(results ? (["simulator", "feedback"] as const) : []),
  ];
  const helpScreen =
    stage === "results"
      ? session.resultsView === "majors"
        ? "Results: Majors (what you could study)"
        : session.resultsView === "jobs"
          ? "Results: Jobs (career map heatmap)"
          : "Results: choosing Majors or Jobs"
      : ({
          welcome: "Welcome screen",
          review: "Profile check (Does this sound like you?)",
          priority: "Choosing what matters most",
          roadmap: "Roadmap",
          plan: "My plan (home with profile and roadmap)",
          simulator: "Compare job offers",
          checkin: "Something changed? (check-in)",
          feedback: "Feedback",
          goodbye: "Goodbye screen",
          avatar: "Setting up photo and username",
          you: "Your profile",
          refresh: "Refreshing matches",
          study: "Majors",
          conversation: "Conversation with the coach",
        } as Record<string, string>)[stage] ?? stage;
  const helpContext = (() => {
    if (!results) return session.sample ? "Viewing sample data for a made-up student." : "";
    const lines: string[] = [];
    if (session.sample) lines.push("NOTE: this is sample data for a made-up student, not the user.");
    if (profile?.summary) lines.push(`Profile summary: ${profile.summary}`);
    if (!session.sample && workNote) lines.push(`Work now: ${workNote}`);
    if (session.priority) {
      lines.push(
        `Matters most: ${HELP_DIMS[session.priority].full}${session.secondary && session.secondary !== session.priority ? `; then: ${HELP_DIMS[session.secondary].full}` : ""}`,
      );
    }
    lines.push("Career map (best first):");
    sortCareers(results.careers, session.priority, session.secondary).forEach(({ career }, i) => {
      const pct = careerPercents[career.title];
      const ratings = Object.entries(career.ratings)
        .map(([k, r]) => `${HELP_DIMS[k as keyof typeof HELP_DIMS]?.short ?? k}: ${r.level} (${r.reason})`)
        .join("; ");
      lines.push(`${i + 1}. ${career.title}${pct != null ? ` — ${pct}% match` : ""}${career.less_obvious ? " (less obvious pick)" : ""}. ${ratings}`);
    });
    const study = session.sample ? SAMPLE_STUDY : session.study;
    if (study) lines.push(`Suggested majors: ${study.plan.paths.map((p) => p.name).join(", ")}`);
    if (roadmap) {
      lines.push(
        `Roadmap: ${roadmap.career}, ${roadmap.done.length} of ${roadmap.plan.steps.length} steps done${roadmap.stale ? " (out of date after a check-in)" : ""}`,
      );
    }
    return lines.join("\n").slice(0, 7900);
  })();
  const helpGo = (target: HelpTarget) => {
    window.scrollTo({ top: 0 });
    if (target === "jobs" || target === "majors") go({ stage: "results", resultsView: target });
    else if (target === "plan" && roadmap) go({ stage: "plan", roadmapCareer: roadmap.career });
    else if (target === "profile") go({ stage: "you" });
    else if (target === "edit_profile") go({ stage: "review" });
    else if (target === "simulator") go({ stage: "simulator" });
    else if (target === "checkin") go({ stage: "checkin", checkinFrom: "results" });
    else if (target === "feedback") go({ stage: "feedback" });
  };

  return (
    <>
      <AuraBackground tone="light" />
      {connect && (
        <ConnectAI
          onConnected={() => {
            setAiConnected(true);
            const then = connect.then;
            setConnect(null);
            then?.();
          }}
          onClose={() => setConnect(null)}
        />
      )}
      {ready && (
        <HelpChat
          key={helpKey}
          screen={helpScreen}
          starterKey={stage === "welcome" ? "welcome" : stage === "conversation" ? "conversation" : stage === "plan" || stage === "roadmap" ? "plan" : stage === "results" ? "results" : "default"}
          available={helpAvailable}
          context={helpContext}
          onGo={helpGo}
          canDock={stage !== "simulator"}
        />
      )}
      {/* Same corner on every screen, welcome included. */}
      <div className={`theme-corner${stage === "welcome" ? " is-welcome" : ""}`}>
        <ThemeToggle />
      </div>

      {stage === "welcome" && (
        <Welcome
          ensureAi={ensureAi}
          aiNote={aiConnected && getAiSettings() ? (getAiSettings()?.provider === "openai" ? "your OpenAI-compatible key" : "your Anthropic key") : null}
          onChangeAi={() => setConnect({ then: null })}
          onStart={() => {
            primeVoice();
            ensureAi(() => go({ stage: "conversation" }));
          }}
          onSample={() => go({ stage: "results", sample: true, profile: SAMPLE_PROFILE, results: SAMPLE_RESULTS, resultsView: null })}
          onOpenPlan={(file) => ensureAi(() => void openPlan(file))}
          openError={openError}
          linkedin={session.linkedin}
          onLinkedIn={(linkedin) => update({ linkedin })}
        />
      )}

      {stage === "conversation" && (
        <Conversation
          session={session}
          update={update}
          onFinish={() => go({ stage: "review", profile: null, results: null })}
          onReset={resetAll}
        />
      )}

      {stage === "review" &&
        (profile ? (
          <ProfileReview
            profile={profile}
            corrections={session.corrections}
            sample={session.sample}
            hasResults={results !== null}
            onChange={(next) => update({ profile: next })}
            onCorrections={(text) => update({ corrections: text })}
            onContinue={() => go({ stage: "priority" })}
            onBackToChat={hasConversation ? () => go({ stage: "conversation" }) : undefined}
            onReset={resetAll}
            linkedin={session.linkedin}
            onLinkedIn={(linkedin, next) => update({ linkedin, profile: next })}
          />
        ) : (
          <Loading
            title="Gathering what you shared"
            detail="Pulling your answers into a short summary you can check."
            error={error}
            onRetry={retry}
            onBack={() => go({ stage: "conversation" })}
            backLabel="Back to the conversation"
          />
        ))}

      {stage === "priority" && (
        <Priority
          selected={[session.priority, session.secondary].filter((d): d is NonNullable<typeof d> => d !== null)}
          onChoose={(priority, secondary) => go({ stage: "results", results: null, priority, secondary })}
          onBack={() => go({ stage: "review" })}
        />
      )}

      {stage === "results" &&
        (results ? (
          !profile ? (
            heatmap
          ) : !session.resultsView ? (
            <ResultsChooser onChoose={showView} sample={session.sample} />
          ) : (
            <>
              {hasPlanHome && !session.sample && (
                <div className="mx-auto w-full max-w-[720px] px-4 pt-4 sm:px-5">
                  <button
                    className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft"
                    onClick={() => go({ stage: "plan", roadmapCareer: roadmap && !roadmap.stale ? roadmap.career : null })}
                  >
                    <ArrowLeftIcon width={15} height={15} className="mr-1 inline-block shrink-0 align-[-3px]" />
                    Back to my plan
                  </button>
                </div>
              )}
              <ResultsTabs view={session.resultsView} onChange={showView} />
              {session.resultsView === "jobs" ? (
                !session.sample && (editWork || !work) ? (
                  <WorkQuestion
                    initial={work}
                    onSubmit={saveWork}
                    onCancel={editWork ? () => setEditWork(false) : undefined}
                    header={
                      <ResultsHeader
                        label="Your career map"
                        sample={false}
                        user={session.username ? { username: session.username, photo: session.photo } : null}
                        onProfile={() => go({ stage: "you" })}
                        onReset={resetAll}
                      />
                    }
                  />
                ) : (
                  heatmap
                )
              ) : (
              renderStudy(
<ResultsHeader
                            label="Your majors"
                            sample={session.sample}
                            user={session.username ? { username: session.username, photo: session.photo } : null}
                            onProfile={() => go({ stage: "you" })}
                            onReset={resetAll}
                          />,
                () => showView("jobs"),
              )
              )}
            </>
          )
        ) : (
          <Loading
            title="Drawing your career map"
            detail="Weighing each path against what matters to you. This takes about 20 seconds."
            error={error}
            onRetry={retry}
            onBack={() => go({ stage: profile ? "review" : "welcome" })}
            backLabel="Back to my profile"
          />
        ))}

      {stage === "roadmap" && profile && roadmapCareer && (
        <Roadmap
          majorFit={roadmapCareer ? majorFit(roadmapCareer, "mt-6") : null}
          key={roadmapCareer.title}
          career={roadmapCareer}
          profile={cleanProfile(profile)}
          entry={roadmap?.career === roadmapCareer.title ? roadmap : null}
          defaults={planDefaults}
          acquired={acquired}
          onSave={(entry) => update({ roadmap: entry, planInputs: entry.inputs })}
          onBack={() => go({ stage: "results" })}
          onSimulator={() => go({ stage: "simulator" })}
          onSavePlan={() => savePlan()}
          onCheckin={() => go({ stage: "checkin", checkinFrom: "roadmap" })}
          onRefreshMatches={() => go({ stage: "refresh", checkinFrom: "roadmap" })}
          finish={{
            user: session.username ? { username: session.username } : null,
            onSave: () => savePlan("feedback"),
            onSkip: () => go({ stage: "feedback" }),
          }}
        />
      )}

      {stage === "plan" && profile && results && (
        <div className="mx-auto w-full max-w-[720px] px-4 pt-8 sm:px-5">
          {planHeader}
          <ResultsTabs bare view={session.planView} onChange={(planView) => update({ planView })} />
        </div>
      )}

      {stage === "plan" && session.planView === "majors" && renderStudy(null, () => update({ planView: "jobs" }))}

      {stage === "plan" && session.planView === "jobs" && profile && roadmap && !roadmap.stale && roadmapCareer && (
        <Roadmap
          majorFit={roadmapCareer ? majorFit(roadmapCareer, "mt-6") : null}
          key={`home-${roadmapCareer.title}`}
          career={roadmapCareer}
          profile={cleanProfile(profile)}
          entry={roadmap.career === roadmapCareer.title ? roadmap : null}
          defaults={planDefaults}
          acquired={acquired}
          onSave={(entry) => update({ roadmap: entry, planInputs: entry.inputs })}
          onBack={() => go({ stage: "results" })}
          onSimulator={() => go({ stage: "simulator" })}
          onSavePlan={() => savePlan()}
          onCheckin={() => go({ stage: "checkin", checkinFrom: "plan" })}
          onRefreshMatches={() => go({ stage: "refresh", checkinFrom: "plan" })}
          finish={{
            user: session.username ? { username: session.username } : null,
            onSave: () => savePlan("feedback"),
            onSkip: () => go({ stage: "feedback" }),
          }}
          home={{
            header: null,
            footer: results ? (
              <PlanHomeFooter
                results={results}
                priority={session.priority}
                secondary={session.secondary}
                roadmapCareer={roadmap.career}
                onPlan={(title) => go({ stage: "roadmap", roadmapCareer: title })}
                onExplore={() => go({ stage: "results", resultsView: session.resultsView ?? "jobs" })}
              />
            ) : null,
          }}
        />
      )}

      {stage === "plan" && session.planView === "jobs" && profile && results && !(roadmap && !roadmap.stale && roadmapCareer) && (
        <PlanHomeStart
          results={results}
          priority={session.priority}
          secondary={session.secondary}
          staleCareer={roadmap?.stale ? roadmap.career : null}
          onPlan={(title) => go({ stage: "roadmap", roadmapCareer: title })}
          onExplore={() => go({ stage: "results", resultsView: session.resultsView ?? "jobs" })}
        />
      )}

      {stage === "you" && profile && results && (
        <YouProfile
          profile={profile}
          results={results}
          priority={session.priority}
          secondary={session.secondary}
          user={session.username ? { username: session.username, photo: session.photo } : null}
          education={session.education}
          courseReactions={session.courseReactions}
          roadmap={roadmap}
          onEditIdentity={() => go({ stage: "avatar", profileReturn: { stage: "you", save: false } })}
          onEditProfile={() => go({ stage: "review" })}
          onStudy={() => showView("majors")}
          onBack={() => go({ stage: "results" })}
          onSavePlan={() => savePlan()}
        />
      )}

      {stage === "simulator" && (
        <Simulator
          state={session.simulator ?? defaultSimulator([session.priority, session.secondary], currency, results?.careers.map((c) => c.title))}
          careers={results?.careers.map((c) => c.title) ?? []}
          onChange={(simulator) => update({ simulator })}
          onBack={() => go({ stage: "results" })}
        />
      )}

      {stage === "refresh" && profile && (
        <RefreshMatches
          profile={cleanProfile(profile)}
          priority={session.priority}
          secondary={session.secondary}
          currentPath={roadmap?.career ?? null}
          completed={completedSteps}
          onDone={(result, input) =>
            applyAdaptation(result, input, {
              keepRoadmap: true,
              before: (results?.careers ?? []).map((c) => ({ title: c.title, percent: careerPercents[c.title] ?? null })),
            })
          }
          onBack={() => go({ stage: session.checkinFrom ?? "plan" })}
        />
      )}

      {stage === "checkin" && profile && (
        <Checkin
          profile={cleanProfile(profile)}
          priority={session.priority}
          secondary={session.secondary}
          currentPath={roadmap?.career ?? null}
          completedSteps={completedSteps}
          onBack={() => go({ stage: session.checkinFrom ?? "results" })}
          onDone={(result, input) => applyAdaptation(result, input)}
        />
      )}

      {(stage === "roadmap" && (!profile || !roadmapCareer)) || (stage === "plan" && (!profile || !results) && !(roadmap && roadmapCareer)) || (stage === "checkin" && !profile) || (stage === "you" && (!profile || !results)) ? (
        <Loading title="" detail="" error="That page needs a career map first." onBack={() => go({ stage: results ? "results" : "welcome" })} backLabel="Go back" />
      ) : null}

      {stage === "feedback" && <Feedback onBack={() => go({ stage: "results" })} onFinish={() => go({ stage: "goodbye" })} />}

      {stage === "avatar" && (
        <ProfileSetup
          username={session.username}
          token={session.userToken}
          photo={session.photo}
          saving={!!session.profileReturn?.save && !!profile && !!results}
          onBack={() => go({ stage: session.profileReturn?.stage ?? (results ? "results" : "welcome"), profileReturn: null })}
          onDone={({ username, token, photo }) => {
            const back = session.profileReturn ?? { stage: results ? "results" : "welcome", save: false };
            if (back.save && profile && results) {
              downloadPlan({
                profile,
                priority: session.priority,
                secondary: session.secondary,
                username,
                userToken: token,
                photo,
                corrections: session.corrections,
                results,
                roadmap: session.roadmap,
                simulator: session.simulator,
                checkins: session.checkins,
                lastAdaptation: session.lastAdaptation,
                education: session.education,
                work: session.work,
                study: session.study,
                courseReactions: session.courseReactions,
                linkedin: session.linkedin,
              });
            }
            go({ stage: back.stage, username, userToken: token, photo, profileReturn: null });
          }}
        />
      )}

      {stage === "goodbye" && (
        <Goodbye
          user={session.username ? { username: session.username, photo: session.photo } : null}
          careers={
            session.sample || !results
              ? []
              : sortCareers(results.careers, session.priority, session.secondary).map(({ career }) => career.title)
          }
          onBack={() => go({ stage: "results" })}
        />
      )}
    </>
  );
}
