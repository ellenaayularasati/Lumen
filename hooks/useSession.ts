"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  Adaptation,
  CareerResults,
  ChatMessage,
  CheckinRecord,
  Checkpoint,
  CourseReaction,
  Dimension,
  Education,
  Work,
  LinkedIn,
  Profile,
  RoadmapEntry,
  RoadmapInputs,
  SimulatorState,
  StudyEntry,
  MajorFit,
} from "@/lib/schemas";

export type Stage = | "welcome"
  | "conversation"
  | "review"
  | "priority"
  | "results"
  | "roadmap"
  | "simulator"
  | "checkin"
  | "feedback"
  | "goodbye"
  | "avatar"
  | "study"
  | "you"
  /** "My plan": home screen after opening a saved plan (profile + roadmap). */
  | "plan"
  /** Re-checking matches from roadmap progress, before the map is redrawn. */
  | "refresh";

export type Session = {
  stage: Stage;
  messages: ChatMessage[];
  covered: Checkpoint[];
  /** The topic the coach's latest question is about. */
  currentTopic: Checkpoint | null;
  readyForReview: boolean;
  startedAt: number | null;
  profile: Profile | null;
  corrections: string;
  priority: Dimension | null;
  /** Second most important dimension, used to break ties when sorting the map. */
  secondary: Dimension | null;
  username: string | null;
  userToken: string | null;
  /** Optional profile photo (small data URL), kept only in this browser and the saved plan file. */
  photo: string | null;
  /** Where to return after the profile page, and whether to download the plan then. */
  profileReturn: { stage: Stage; save: boolean } | null;
  /** Where "back" on the check-in goes: the roadmap screen it was opened from, or the map. */
  checkinFrom: Stage | null;
  results: CareerResults | null;
  sample: boolean;
  /** Career chosen on the map for the roadmap screen. */
  roadmapCareer: string | null;
  roadmap: RoadmapEntry | null;
  planInputs: RoadmapInputs | null;
  simulator: SimulatorState | null;
  checkins: CheckinRecord[];
  lastAdaptation: Adaptation | null;
  /** Match % before "Refresh my matches", so the new map can show what moved. */
  matchesBefore: { title: string; percent: number | null }[] | null;
  /** Where they are in their studies, for the "What to study" page. */
  education: Education | null;
  /** What they do for work now, asked on the Jobs tab (or read from LinkedIn). */
  work: Work | null;
  study: StudyEntry | null;
  /** Their reaction to each suggested course, keyed by course name. */
  courseReactions: Record<string, CourseReaction>;
  /** How their major fits each job they've looked at, keyed by majorFitKey(). */
  majorFits: Record<string, MajorFit>;
  /** Facts read from their LinkedIn PDF (no contact details). */
  linkedin: LinkedIn | null;
  /** Which half of the results they're looking at. Null until they choose. */
  resultsView: "majors" | "jobs" | null;
  /** Which half "My plan" shows under their profile: their roadmap or their majors. */
  planView: "majors" | "jobs";
};

const KEY = "lumen-session-v1";

export const EMPTY_SESSION: Session = {
  stage: "welcome",
  messages: [],
  covered: [],
  currentTopic: null,
  readyForReview: false,
  startedAt: null,
  profile: null,
  corrections: "",
  priority: null,
  secondary: null,
  username: null,
  userToken: null,
  photo: null,
  profileReturn: null,
  checkinFrom: null,
  results: null,
  sample: false,
  roadmapCareer: null,
  roadmap: null,
  planInputs: null,
  simulator: null,
  checkins: [],
  lastAdaptation: null,
  matchesBefore: null,
  education: null,
  work: null,
  study: null,
  courseReactions: {},
  majorFits: {},
  linkedin: null,
  resultsView: null,
  planView: "jobs",
};

/**
 * Session state lives only in memory: refreshing the page starts over as a new person.
 * (A saved plan file is how someone picks up where they left off.) Anything an older
 * version left in sessionStorage is cleared on load.
 */
export function useSession() {
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      // Storage may be unavailable (private mode); nothing to clear.
    }
    setReady(true);
  }, []);

  const update = useCallback((patch: Partial<Session> | ((s: Session) => Partial<Session>)) => {
    setSession((s) => ({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
  }, []);

  const reset = useCallback(() => {
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      // Nothing to clear.
    }
    setSession(EMPTY_SESSION);
  }, []);

  return { session, ready, update, reset };
}
