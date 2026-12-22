"use client";

import { useCallback, useEffect, useState } from "react";
import type { Avatar } from "@/lib/avatar";
import type {
  Adaptation,
  CareerResults,
  ChatMessage,
  CheckinRecord,
  Checkpoint,
  Dimension,
  Profile,
  RoadmapEntry,
  RoadmapInputs,
  SimulatorState,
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
  | "avatar";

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
  avatar: Avatar | null;
  /** Where to return after the profile page, and whether to download the plan then. */
  profileReturn: { stage: Stage; save: boolean } | null;
  results: CareerResults | null;
  sample: boolean;
  /** Career chosen on the map for the roadmap screen. */
  roadmapCareer: string | null;
  roadmap: RoadmapEntry | null;
  planInputs: RoadmapInputs | null;
  simulator: SimulatorState | null;
  checkins: CheckinRecord[];
  lastAdaptation: Adaptation | null;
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
  avatar: null,
  profileReturn: null,
  results: null,
  sample: false,
  roadmapCareer: null,
  roadmap: null,
  planInputs: null,
  simulator: null,
  checkins: [],
  lastAdaptation: null,
};

/**
 * Session state kept only in this browser tab (sessionStorage), so a refresh
 * doesn't lose a participant's progress. Reset clears everything.
 */
export function useSession() {
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(KEY);
      if (raw) setSession({ ...EMPTY_SESSION, ...(JSON.parse(raw) as Partial<Session>) });
    } catch {
      // Ignore unreadable storage and start fresh.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(session));
    } catch {
      // Storage may be unavailable (private mode); the app still works in memory.
    }
  }, [session, ready]);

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
