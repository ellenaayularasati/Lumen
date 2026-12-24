"use client";

import { useRef, useState } from "react";
import { WORK_LABELS, WORK_STATUSES, type Work, type WorkStatus } from "@/lib/schemas";
import { Choice } from "./Choice";
import { SuggestInput } from "./MajorInput";
import { suggestJobs } from "@/lib/jobs";

/**
 * "What do you do right now?" on the Jobs tab, like the studies question on Majors.
 * Someone who works gets suggestions that build on (or move on from) their job.
 */
export function WorkQuestion({
  initial,
  header,
  onSubmit,
  onCancel,
}: {
  initial: Work | null;
  header?: React.ReactNode;
  onSubmit: (work: Work) => void;
  /** Shown when changing an earlier answer. */
  onCancel?: () => void;
}) {
  const [status, setStatus] = useState<WorkStatus | null>(initial?.fromLinkedIn ? null : (initial?.status ?? null));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [showError, setShowError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const needsTitle = status !== null && status !== "not_working";
  const missing = needsTitle && !title.trim();

  const submit = () => {
    if (!status) return;
    if (missing) {
      setShowError(true);
      inputRef.current?.focus();
      return;
    }
    onSubmit({ status, title: status === "not_working" ? "" : title.trim() });
  };

  return (
    <main className="screen-enter mx-auto w-full max-w-[720px] px-4 pb-16 pt-4 sm:px-5">
      {header && <div className="mt-2">{header}</div>}
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Which jobs fit you?</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
        One quick question first, so your map can build on what you already do.
      </p>

      <section className="glass mt-6 rounded-[26px] p-5" aria-labelledby="work-q">
        <h2 id="work-q" className="text-[17px] font-semibold tracking-[-0.01em]">
          Are you working right now?
        </h2>
        <div className="mt-3">
          <Choice<WorkStatus>
            name="work"
            label="Are you working right now?"
            options={WORK_STATUSES.map((s) => ({ value: s, label: WORK_LABELS[s] }))}
            value={status}
            onChange={(s) => {
              setStatus(s);
              setShowError(false);
              if (s !== "not_working") setTimeout(() => inputRef.current?.focus(), 50);
            }}
          />
        </div>
        {needsTitle && (
          <div className="mt-5">
            <label htmlFor="work-title" className="text-[14px] font-medium">
              {status === "between_jobs" ? "What was your last job?" : "What's your job?"}
            </label>
            <SuggestInput
              id="work-title"
              inputRef={inputRef}
              value={title}
              onChange={(value) => {
                setTitle(value);
                if (value.trim()) setShowError(false);
              }}
              onEnter={submit}
              suggest={suggestJobs}
              listLabel="Suggested jobs"
              placeholder="Start typing, e.g. Accountant"
              required
              invalid={showError && missing}
              describedBy={showError && missing ? "work-title-error" : undefined}
            />
            {showError && missing && (
              <p id="work-title-error" role="alert" className="mt-2 text-[13.5px] font-medium text-danger">
                Type your job first, so your map can build on it.
              </p>
            )}
          </div>
        )}
      </section>

      <button className="btn-primary mt-6 w-full" disabled={!status} aria-disabled={missing} onClick={submit}>
        Show my career map
      </button>
      {onCancel && (
        <button className="btn-quiet mt-2 w-full text-ink-soft" onClick={onCancel}>
          Cancel
        </button>
      )}
    </main>
  );
}
