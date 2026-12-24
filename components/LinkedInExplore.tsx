"use client";

import { useState } from "react";
import { jobSearchUrl, learningSearchUrl, peopleSearchUrl } from "@/lib/linkedin";
import { ArrowUpRightIcon, LinkedInIcon } from "./Icons";
import type { Career } from "@/lib/schemas";

const LINK_STYLE =
  "flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-2.5 text-[14.5px] font-semibold text-sky-ink hover:bg-white";

export const LINKEDIN_NOTE =
  "These links open LinkedIn's own search in a new tab. Lumen isn't affiliated with LinkedIn, doesn't see what you do there and hasn't checked the results.";

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_STYLE}>
      <span>{children}</span>
      <ArrowUpRightIcon width={14} height={14} className="shrink-0" />
      <span className="sr-only">(opens LinkedIn in a new tab)</span>
    </a>
  );
}

/**
 * Hand-off from a career on the map to LinkedIn: real job posts and people in the role.
 * Links only; nothing is read from LinkedIn.
 */
export function LinkedInExplore({ career, defaultLocation = "" }: { career: Career; defaultLocation?: string }) {
  const [location, setLocation] = useState(defaultLocation);
  const place = location.trim() || undefined;

  return (
    <section className="mt-7 rounded-[22px] bg-sky-soft/70 p-4 sm:p-5" aria-labelledby="linkedin-title">
      <h3 id="linkedin-title" className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-sky-ink">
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

      <p className="mt-4 text-[12px] leading-snug text-ink-soft">{LINKEDIN_NOTE}</p>
    </section>
  );
}

/** Per-skill links into LinkedIn Learning search. */
export function LinkedInLearningLinks({ skills }: { skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <section className="mt-3 rounded-[26px] bg-sky-soft/70 p-5" aria-labelledby="linkedin-learning-title">
      <h2 id="linkedin-learning-title" className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-sky-ink">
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
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1.5 text-[13.5px] font-semibold text-sky-ink hover:bg-white"
            >
              {skill} <ArrowUpRightIcon width={13} height={13} className="inline-block shrink-0 align-[-3px]" />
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
