"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AuraBackground } from "@/components/Aura";
import { Checkin } from "@/components/Checkin";
import { Conversation } from "@/components/Conversation";
import { Feedback } from "@/components/Feedback";
import { Heatmap, sortCareers } from "@/components/Heatmap";
import { Loading } from "@/components/Loading";
import { AvatarStudio } from "@/components/AvatarStudio";
import { Goodbye } from "@/components/Goodbye";
import { Priority } from "@/components/Priority";
import { ProfileReview } from "@/components/ProfileReview";
import { Roadmap } from "@/components/Roadmap";
import { defaultSimulator, Simulator } from "@/components/Simulator";
import { Welcome } from "@/components/Welcome";
import { useSession, type Stage } from "@/hooks/useSession";
import { primeVoice } from "@/hooks/useSpeech";
import { downloadPlan, readPlan } from "@/lib/planFile";
import { SAMPLE_PROFILE, SAMPLE_RESULTS } from "@/lib/sample";
import {
  CareerResultsSchema,
  PROFILE_SECTIONS,
  ProfileSchema,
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

  const resetAll = useCallback(() => {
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
        update({ profile: ProfileSchema.parse(data) });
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
      avatar: session.avatar,
      corrections: session.corrections,
      results,
      roadmap: session.roadmap,
      simulator: session.simulator,
      checkins: session.checkins,
      lastAdaptation: session.lastAdaptation,
    });
    if (next) go({ stage: next });
  };

  const openPlan = async (file: File) => {
    setOpenError(null);
    try {
      const plan = await readPlan(file);
      epoch.current++;
      inFlight.current = null;
      reset();
      go({
        stage: "results",
        sample: false,
        profile: plan.profile,
        priority: plan.priority,
        secondary: plan.secondary ?? null,
        username: plan.username ?? null,
        userToken: plan.userToken ?? null,
        avatar: plan.avatar ?? null,
        corrections: plan.corrections,
        results: plan.results,
        roadmap: plan.roadmap,
        planInputs: plan.roadmap?.inputs ?? null,
        simulator: plan.simulator,
        checkins: plan.checkins,
        lastAdaptation: plan.lastAdaptation,
      });
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : "Couldn't open that file.");
    }
  };

  if (!ready) return <AuraBackground tone="light" />;

  const hasConversation = messages.some((m) => m.role === "user");
  const { roadmap } = session;
  const completedSteps = roadmap ? roadmap.done.map((i) => roadmap.plan.steps[i]?.title).filter(Boolean) : [];
  const acquired = roadmap
    ? roadmap.done.map((i) => roadmap.plan.steps[i]).filter(Boolean).map((step) => `${step.title}: ${step.outcome}`)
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

  return (
    <>
      <AuraBackground tone={stage === "conversation" ? "dusk" : "light"} />

      {stage === "welcome" && (
        <Welcome
          onStart={() => {
            primeVoice();
            go({ stage: "conversation" });
          }}
          onSample={() => go({ stage: "results", sample: true, profile: SAMPLE_PROFILE, results: SAMPLE_RESULTS })}
          onOpenPlan={openPlan}
          openError={openError}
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
          <Heatmap
            results={results}
            sample={session.sample}
            priority={session.priority}
            secondary={session.secondary}
            user={session.username ? { username: session.username, avatar: session.avatar } : null}
            onProfile={() => go({ stage: "avatar", profileReturn: { stage: "results", save: false } })}
            onAdjust={() => go({ stage: "review" })}
            onFeedback={() => go({ stage: "feedback" })}
            onReset={resetAll}
            roadmap={roadmap}
            adaptation={session.lastAdaptation}
            checkins={session.checkins}
            onPlan={(title) => go({ stage: "roadmap", roadmapCareer: title })}
            onSimulator={() => go({ stage: "simulator" })}
            onCheckin={() => go({ stage: "checkin" })}
            onSavePlan={() => savePlan("feedback")}
            jobLocation={session.simulator?.options.find((o) => o.city.trim())?.city ?? ""}
          />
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

      {stage === "checkin" && profile && (
        <Checkin
          profile={cleanProfile(profile)}
          priority={session.priority}
          secondary={session.secondary}
          currentPath={roadmap?.career ?? null}
          completedSteps={completedSteps}
          onBack={() => go({ stage: "results" })}
          onDone={(result, input) =>
            go((s) => ({
              stage: "results",
              results: null,
              profile: result.updated_profile,
              priority: input.newPriority ?? s.priority,
              secondary: input.newPriority ? (input.newSecondary ?? null) : s.secondary,
              // Keep the person's own corrections; replace any earlier check-in note with the latest one.
              corrections: [
                ...s.corrections.split("\n").filter((line) => line.trim() && !line.startsWith(CHECKIN_NOTE)),
                `${CHECKIN_NOTE} ${result.note_for_map}`,
              ].join("\n"),
              roadmap: s.roadmap ? { ...s.roadmap, stale: true } : null,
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
            }))
          }
        />
      )}

      {(stage === "roadmap" && (!profile || !roadmapCareer)) || (stage === "checkin" && !profile) ? (
        <Loading title="" detail="" error="That page needs a career map first." onBack={() => go({ stage: results ? "results" : "welcome" })} backLabel="Go back" />
      ) : null}

      {stage === "feedback" && <Feedback onBack={() => go({ stage: "results" })} onFinish={() => go({ stage: "goodbye" })} />}

      {stage === "avatar" && (
        <AvatarStudio
          username={session.username}
          token={session.userToken}
          avatar={session.avatar}
          saving={!!session.profileReturn?.save && !!profile && !!results}
          onBack={() => go({ stage: session.profileReturn?.stage ?? (results ? "results" : "welcome"), profileReturn: null })}
          onDone={({ username, token, avatar }) => {
            const back = session.profileReturn ?? { stage: results ? "results" : "welcome", save: false };
            if (back.save && profile && results) {
              downloadPlan({
                profile,
                priority: session.priority,
                secondary: session.secondary,
                username,
                userToken: token,
                avatar,
                corrections: session.corrections,
                results,
                roadmap: session.roadmap,
                simulator: session.simulator,
                checkins: session.checkins,
                lastAdaptation: session.lastAdaptation,
              });
            }
            go({ stage: back.stage, username, userToken: token, avatar, profileReturn: null });
          }}
        />
      )}

      {stage === "goodbye" && (
        <Goodbye
          user={session.username ? { username: session.username, avatar: session.avatar } : null}
          careers={
            session.sample || !results
              ? []
              : sortCareers(results.careers, session.priority, session.secondary).map(({ career }) => career.title)
          }
          onSavePlan={!session.sample && profile && results ? () => savePlan() : undefined}
          onBack={() => go({ stage: "results" })}
          onReset={resetAll}
        />
      )}
    </>
  );
}
