"use client";

import { HoldButton } from "./HoldButton";
import { Sheet } from "./Sheet";

/**
 * "Save your plan?" before finishing. Saving is one tap; skipping needs a press-and-hold,
 * so nobody loses their plan by accident.
 */
export function SavePlanSheet({
  user,
  onSave,
  onSkip,
  onClose,
}: {
  user: { username: string } | null;
  onSave: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Save your plan?" onClose={onClose}>
      <p className="text-[15.5px] leading-relaxed text-ink-soft">
        Download your career map, roadmap and comparisons as a file, so you can pick up where you left off later, on any
        device.
        {user ? <> It will be named after you, {user.username}.</> : <> First you&rsquo;ll pick a username to put on it.</>}
      </p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-start">
        <button className="btn-primary flex-1" onClick={onSave}>
          Yes, save my plan
        </button>
        <HoldButton className="flex-1" hint="Hold for a moment to skip saving" onConfirm={onSkip}>
          No thanks
        </HoldButton>
      </div>
    </Sheet>
  );
}
