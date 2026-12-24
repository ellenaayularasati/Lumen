"use client";

import { useEffect, useRef, useState } from "react";
import { AdaptResultSchema, type AdaptResult, type CheckinInput, type Dimension, type Profile } from "@/lib/schemas";
import { Loading } from "./Loading";

/**
 * "Refresh my matches": sends what they finished on their roadmap, and how it went, as a quick
 * check-in (no form), then hands the result back so the map can be redrawn.
 */
export function RefreshMatches({
  profile,
  priority,
  secondary,
  currentPath,
  completed,
  onDone,
  onBack,
}: {
  profile: Profile;
  priority: Dimension | null;
  secondary: Dimension | null;
  currentPath: string | null;
  /** Finished steps and taken courses, with how they felt ("loved it"…). */
  completed: string[];
  onDone: (result: AdaptResult, input: CheckinInput) => void;
  onBack: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const controller = new AbortController();
    const input: CheckinInput = {
      changes: ["learned"],
      newPriority: priority,
      newSecondary: priority ? secondary : null,
      gained: completed.map((s) => (s.startsWith("Took ") ? s : `Completed: ${s}`)).join("\n").slice(0, 3000),
      pathFeeling: null,
      details: "Refresh my matches based on what I've finished on my roadmap and how I felt about it.",
    };
    (async () => {
      setError(null);
      try {
        const response = await fetch("/api/adapt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            previousPriority: priority,
            previousSecondary: secondary,
            currentPath,
            completedSteps: completed.slice(0, 30),
            checkin: input,
          }),
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) throw new Error(data?.error || "Couldn't refresh your matches. Please try again.");
        done.current(AdaptResultSchema.parse(data), input);
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(e instanceof Error && !("issues" in e) ? e.message : "Couldn't refresh your matches. Please try again.");
      }
    })();
    return () => controller.abort();
    // Run once per attempt; the inputs are fixed while this screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <Loading
      title="Refreshing your matches"
      detail="Taking in what you've finished and how it went. Then I'll redraw your map, about 30 seconds in all."
      error={error}
      onRetry={() => setAttempt((a) => a + 1)}
      onBack={onBack}
      backLabel="Back to my roadmap"
    />
  );
}
