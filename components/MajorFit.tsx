"use client";

import { useEffect, useState } from "react";
import type { Education, MajorFit, MajorFitLevel } from "@/lib/schemas";
import { GraduationIcon } from "./Icons";

const FIT_LOOK: Record<MajorFitLevel, { label: string; tint: string }> = {
  strong: { label: "Fits your major well", tint: "bg-mint-soft text-mint-ink" },
  partial: { label: "Partly fits your major", tint: "bg-cream-soft text-cream-ink" },
  weak: { label: "Not closely linked to your major", tint: "bg-pink-soft text-pink-ink" },
};

/** Saved fits are keyed by job and major, so changing major asks again. */
export function majorFitKey(career: string, education: Education) {
  return `${career}|${education.stage}|${education.field.trim().toLowerCase()}`;
}

/**
 * The bridge between Majors and Jobs: how the subject they study fits this job, and the courses
 * that would close the gap. Hidden for high school students; asks for their major if unknown.
 */
export function MajorFitCard({
  career,
  education,
  fit,
  taken,
  onFit,
  onMajors,
  className = "",
}: {
  career: { title: string; one_liner: string };
  /** Null when we don't know where they are in their studies yet. */
  education: Education | null;
  fit: MajorFit | null;
  taken: string[];
  onFit: (fit: MajorFit) => void;
  /** Opens their majors (or the question about their studies). */
  onMajors: () => void;
  className?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const field = education?.field.trim() ?? "";
  const usable = education && education.stage !== "high_school" && field;
  const key = usable ? majorFitKey(career.title, education) : null;

  useEffect(() => {
    if (!usable || fit || !key) return;
    const controller = new AbortController();
    setError(null);
    fetch("/api/major-fit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ career, education, taken: taken.slice(0, 80) }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) throw new Error(data?.error ?? "Couldn't check your major just now.");
        onFit(data as MajorFit);
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message || "Couldn't check your major just now.");
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fit, attempt]);

  if (education?.stage === "high_school") return null;

  const heading = (
    <p className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
      <GraduationIcon width={15} height={15} className="shrink-0" />
      Your major and this job
    </p>
  );

  if (!usable) {
    return (
      <section className={`glass rounded-[24px] p-5 ${className}`}>
        {heading}
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          Tell me what you study and I&rsquo;ll show how it fits {career.title}, and which courses would help.
        </p>
        <button className="btn-pill mt-3" onClick={onMajors}>
          Add my major
        </button>
      </section>
    );
  }

  const look = fit ? FIT_LOOK[fit.fit] : null;
  const studied = education.stage === "university" ? "you study" : "you studied";

  return (
    <section className={`glass rounded-[24px] p-5 ${className}`} aria-live="polite">
      {heading}
      <p className="mt-2 text-[15px] font-semibold leading-snug">
        {field} <span className="text-ink-soft">→</span> {career.title}
      </p>

      {!fit && !error && (
        <p className="mt-3 flex items-center gap-2 text-[14.5px] text-ink-soft" role="status">
          <span className="help-dots" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          Checking how what {studied} fits this job…
        </p>
      )}

      {error && (
        <div className="mt-3">
          <p className="text-[14.5px] text-ink-soft">{error}</p>
          <button className="btn-pill mt-2" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {fit && look && (
        <>
          <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-[13px] font-semibold ${look.tint}`}>{look.label}</span>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{fit.summary}</p>

          {fit.already_helps.length > 0 && (
            <>
              <h3 className="mt-4 text-[14px] font-semibold">Already helps</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {fit.already_helps.map((item) => (
                  <li key={item} className="rounded-full bg-mint-soft/70 px-3 py-1 text-[13.5px] text-mint-ink">
                    {item}
                  </li>
                ))}
              </ul>
            </>
          )}

          {fit.courses.length > 0 && (
            <>
              <h3 className="mt-4 text-[14px] font-semibold">
                {fit.fit === "strong" ? "Courses to lean into" : "Courses to take for this job"}
              </h3>
              <ol className="mt-1 divide-y divide-ink/8">
                {fit.courses.map((course, i) => (
                  <li key={course.name} className="flex gap-3 py-2.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[12px] font-semibold">
                      {i + 1}
                    </span>
                    <span>
                      <span className="block text-[15px] font-semibold leading-snug">{course.name}</span>
                      <span className="block text-[13.5px] leading-snug text-ink-soft">{course.why}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}

          <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">
            A general guide, not academic advice. Course names differ between universities.
          </p>
        </>
      )}

      <button className="btn-pill mt-4" onClick={onMajors}>
        <GraduationIcon width={16} height={16} className="shrink-0" />
        See my majors and courses
      </button>
    </section>
  );
}
