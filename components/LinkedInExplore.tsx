"use client";

import { useEffect, useRef, useState } from "react";
import { jobSearchUrl, learningSearchUrl, peopleSearchUrl } from "@/lib/linkedin";
import { LinkedInIcon } from "./Icons";
import { OutreachSchema, type Career, type Outreach } from "@/lib/schemas";

const LINK_STYLE =
  "flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-2.5 text-[14.5px] font-semibold text-[#0a4a8f] hover:bg-white";

export const LINKEDIN_NOTE =
  "These links open LinkedIn's own search in a new tab. Lumen isn't affiliated with LinkedIn, doesn't see what you do there and hasn't checked the results.";

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_STYLE}>
      <span>{children}</span>
      <span aria-hidden="true">↗</span>
      <span className="sr-only">(opens LinkedIn in a new tab)</span>
    </a>
  );
}

/**
 * Hand-off from a career on the map to LinkedIn: real job posts, people in the role,
 * and a note the student can copy to ask for a chat. Links only; nothing is read from LinkedIn.
 */
export function LinkedInExplore({
  career,
  defaultLocation = "",
  canDraft,
}: {
  career: Career;
  defaultLocation?: string;
  /** Off for sample data, which isn't about this person. */
  canDraft: boolean;
}) {
  const [location, setLocation] = useState(defaultLocation);
  const [draft, setDraft] = useState<Outreach | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const place = location.trim() || undefined;

  const write = async () => {
    setStatus("loading");
    setCopied(false);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          career: {
            title: career.title.slice(0, 200),
            one_liner: career.one_liner.slice(0, 600),
            why_fit: career.why_fit.slice(0, 8).map((s) => s.slice(0, 600)),
            evidence: career.evidence.slice(0, 8).map((s) => s.slice(0, 600)),
          },
        }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || "Couldn't write the note. Please try again.");
      setDraft(OutreachSchema.parse(data));
      setStatus("idle");
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error && !("issues" in e) ? e.message : "Couldn't write the note. Please try again.");
      setStatus("error");
    }
  };

  const copy = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.message);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Couldn't copy. Select the text and copy it yourself.");
      setStatus("error");
    }
  };

  return (
    <section className="mt-7 rounded-[22px] bg-[#dcebfa]/70 p-4 sm:p-5" aria-labelledby="linkedin-title">
      <h3 id="linkedin-title" className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#12405f]">
        <LinkedInIcon width={22} height={22} className="shrink-0" />
        See it in the real world, on LinkedIn
      </h3>
      <p className="mt-2 text-[14px] leading-snug text-ink-soft">
        Look at real job posts to see what employers ask for, and find people who do this work.
      </p>

      <label htmlFor="linkedin-location" className="mt-4 block text-[13px] font-semibold">
        Where would you like to work? <span className="font-normal text-ink-soft">(optional)</span>
      </label>
      <input
        id="linkedin-location"
        value={location}
        maxLength={120}
        onChange={(e) => setLocation(e.target.value)}
        placeholder="City or country"
        autoComplete="off"
        className="mt-1.5 min-h-11 w-full rounded-full bg-white/85 px-4 text-[15px] outline-none placeholder:text-ink-soft/70"
      />

      <ul className="mt-3 flex flex-col gap-2">
        <li>
          <OutLink href={jobSearchUrl(career.title, { location: place, entryLevel: true })}>
            Internships and entry-level {career.title} jobs
          </OutLink>
        </li>
        <li>
          <OutLink href={jobSearchUrl(career.title, { location: place })}>All {career.title} jobs</OutLink>
        </li>
        <li>
          <OutLink href={peopleSearchUrl(career.title)}>People who work as {career.title}</OutLink>
        </li>
      </ul>

      {canDraft && (
        <div className="mt-4 border-t border-[#12405f]/15 pt-4">
          <p className="text-[14px] font-semibold">Ask someone what the job is really like</p>
          <p className="mt-1 text-[13.5px] leading-snug text-ink-soft">
            Get a short note you can copy and send yourself. Lumen never sends anything for you.
          </p>

          {draft && (
            <div className="mt-3">
              <label htmlFor="linkedin-note" className="sr-only">
                Your note. You can edit it.
              </label>
              <textarea
                id="linkedin-note"
                rows={5}
                value={draft.message}
                onChange={(e) => {
                  setDraft({ ...draft, message: e.target.value });
                  setCopied(false);
                }}
                className="w-full resize-none rounded-2xl bg-white/90 px-3.5 py-3 text-[14.5px] leading-snug outline-none"
              />
              <p className={`mt-1 text-[12.5px] ${draft.message.length > 300 ? "font-semibold text-[#8a1f45]" : "text-ink-soft"}`}>
                {draft.message.length} characters. LinkedIn connection notes are short, so aim for under 300. Replace
                [Name] and check every word is true for you.
              </p>
              {draft.questions.length > 0 && (
                <>
                  <p className="mt-3 text-[13px] font-semibold">Questions you could ask</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px] leading-snug text-ink-soft">
                    {draft.questions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {status === "error" && (
            <p role="alert" className="mt-3 rounded-2xl bg-[#f7d7e3] px-4 py-2.5 text-[13.5px] text-[#6d1c3a]">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {draft && (
              <button type="button" className="btn-primary !min-h-11 !px-5 !text-[14.5px]" onClick={copy}>
                {copied ? "Copied ✓" : "Copy note"}
              </button>
            )}
            <button
              type="button"
              className={draft ? "btn-quiet !min-h-11 bg-white/70 !px-5 !text-[14.5px]" : "btn-primary !min-h-11 !px-5 !text-[14.5px]"}
              onClick={write}
              disabled={status === "loading"}
            >
              {status === "loading" ? "Writing…" : draft ? "Write another" : "Write me a note"}
            </button>
          </div>
          <span className="sr-only" role="status">
            {status === "loading" ? "Writing your note" : copied ? "Note copied" : ""}
          </span>
        </div>
      )}

      <p className="mt-4 text-[12px] leading-snug text-ink-soft">{LINKEDIN_NOTE}</p>
    </section>
  );
}

/** Per-skill links into LinkedIn Learning search. */
export function LinkedInLearningLinks({ skills }: { skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <section className="mt-3 rounded-[26px] bg-[#dcebfa]/70 p-5" aria-labelledby="linkedin-learning-title">
      <h2 id="linkedin-learning-title" className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#12405f]">
        <LinkedInIcon width={22} height={22} className="shrink-0" />
        Look up these skills on LinkedIn Learning
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {skills.map((skill) => (
          <li key={skill}>
            <a
              href={learningSearchUrl(skill)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1.5 text-[13.5px] font-semibold text-[#0a4a8f] hover:bg-white"
            >
              {skill} <span aria-hidden="true">↗</span>
              <span className="sr-only">(opens LinkedIn Learning in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] leading-snug text-ink-soft">
        These open LinkedIn Learning&rsquo;s own search in a new tab. Lumen isn&rsquo;t affiliated with LinkedIn and
        hasn&rsquo;t checked the courses. Many need a paid subscription, so check the price first; some universities and
        libraries give free access.
      </p>
    </section>
  );
}
