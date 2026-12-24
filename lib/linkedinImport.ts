import type { LinkedIn, Profile, ProfileItem } from "./schemas";

export const FROM_LINKEDIN = "From your LinkedIn";
export const LISTED_ON_LINKEDIN = "Listed as a skill on your LinkedIn (self-reported)";

const joinBits = (...bits: string[]) => bits.map((b) => b.trim()).filter(Boolean).join(", ");
const inBrackets = (text: string) => (text.trim() ? ` (${text.trim()})` : "");

/** Short plain text for the coach, so it doesn't ask for things already on LinkedIn. */
export function linkedinBackground(data: LinkedIn): string {
  const lines: string[] = [];
  if (data.headline) lines.push(`Headline: ${data.headline}`);
  for (const e of data.education) lines.push(`Education: ${joinBits(e.degree, e.field, e.school)}${inBrackets(e.dates)}`);
  for (const x of data.experience)
    lines.push(`Experience: ${joinBits(x.title, x.organisation)}${inBrackets(x.dates)}${x.highlights ? `. ${x.highlights}` : ""}`);
  for (const c of data.certifications) lines.push(`Certification: ${joinBits(c.name, c.issuer)}${inBrackets(c.date)}`);
  if (data.skills.length) lines.push(`Skills listed: ${data.skills.join(", ")}`);
  if (data.languages.length) lines.push(`Languages: ${data.languages.join(", ")}`);
  for (const o of data.other) lines.push(`Other: ${o}`);
  return lines.join("\n").slice(0, 6000);
}

/** How many things were found, for the "We found…" summary. */
export function linkedinCounts(data: LinkedIn) {
  return {
    education: data.education.length,
    experience: data.experience.length,
    certifications: data.certifications.length,
    skills: data.skills.length,
  };
}

/**
 * Adds LinkedIn facts to the profile. Jobs, education and certificates are demonstrated experience;
 * listed skills stay self-reported strengths. Anything already there isn't added twice.
 */
export function mergeLinkedIn(profile: Profile, data: LinkedIn): Profile {
  const add = (items: ProfileItem[], extra: ProfileItem[]) => {
    const seen = new Set(items.map((i) => i.value.trim().toLowerCase()));
    const fresh = extra.filter((i) => {
      const key = i.value.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return [...items, ...fresh];
  };

  const experience: ProfileItem[] = [
    ...data.experience.map((x) => ({
      value: `${joinBits(x.title, x.organisation)}${inBrackets(x.dates)}`,
      evidence: x.highlights ? `${FROM_LINKEDIN}: ${x.highlights}` : FROM_LINKEDIN,
      confidence: "high" as const,
    })),
    ...data.certifications.map((c) => ({
      value: `Certificate: ${c.name}${c.issuer ? ` (${c.issuer})` : ""}`,
      evidence: c.date ? `${FROM_LINKEDIN}, ${c.date}` : FROM_LINKEDIN,
      confidence: "high" as const,
    })),
    ...data.education.map((e) => ({
      value: `Studies: ${joinBits(e.degree, e.field, e.school)}${inBrackets(e.dates)}`,
      evidence: FROM_LINKEDIN,
      confidence: "high" as const,
    })),
    ...data.other.map((o) => ({ value: o, evidence: FROM_LINKEDIN, confidence: "high" as const })),
  ];
  const strengths: ProfileItem[] = data.skills.slice(0, 40).map((s) => ({
    value: s,
    evidence: LISTED_ON_LINKEDIN,
    confidence: "medium" as const,
  }));

  return {
    ...profile,
    experience: add(profile.experience, experience),
    strengths: add(profile.strengths, strengths),
  };
}

/** Takes back everything that came from LinkedIn (items the person edited are kept). */
export function removeLinkedIn(profile: Profile): Profile {
  const fromLinkedIn = (i: ProfileItem) => i.evidence.startsWith(FROM_LINKEDIN) || i.evidence === LISTED_ON_LINKEDIN;
  return {
    ...profile,
    experience: profile.experience.filter((i) => !fromLinkedIn(i)),
    strengths: profile.strengths.filter((i) => !fromLinkedIn(i)),
  };
}

/** Combines a new import with what they already added, without repeats. */
export function combineLinkedIn(a: LinkedIn, b: LinkedIn): LinkedIn {
  const union = <T,>(x: T[], y: T[], key: (t: T) => string) => {
    const seen = new Set(x.map((t) => key(t).trim().toLowerCase()));
    return [...x, ...y.filter((t) => !seen.has(key(t).trim().toLowerCase()) && seen.add(key(t).trim().toLowerCase()))];
  };
  return {
    headline: a.headline || b.headline,
    education: union(a.education, b.education, (e) => `${e.school}|${e.degree}|${e.field}`),
    experience: union(a.experience, b.experience, (x) => `${x.title}|${x.organisation}`),
    certifications: union(a.certifications, b.certifications, (c) => c.name),
    skills: union(a.skills, b.skills, (s) => s),
    languages: union(a.languages, b.languages, (l) => l),
    other: union(a.other, b.other, (o) => o),
    readable: true,
  };
}

/**
 * Their latest studies from LinkedIn, to fill in the "Where are you in your studies?" step.
 * The stage is only guessed when it's clear: an end date of "Present" or a year not yet reached
 * means they're still studying. After graduating, whether they'd study more is theirs to say.
 */
export function linkedinStudies(data: LinkedIn | null, now = new Date()): { field: string; stillStudying: boolean } | null {
  const latest = data?.education[0];
  if (!latest) return null;
  const subject = [latest.degree, latest.field].map((s) => s.trim()).filter(Boolean).join(", ");
  const field = [subject, latest.school.trim()].filter(Boolean).join(" · ");
  if (!field) return null;
  const end = latest.dates.split(/[-–—]/).pop()?.trim() ?? "";
  const year = Number(end.match(/\d{4}/)?.[0]);
  const stillStudying = /present|now|current/i.test(end) || (year > 0 && year >= now.getFullYear());
  return { field: field.slice(0, 200), stillStudying };
}

/**
 * Their current job from LinkedIn: a role whose dates run to "Present". Null when nothing
 * is current, so Lumen asks instead of guessing.
 */
export function linkedinCurrentJob(data: LinkedIn | null): string | null {
  const job = data?.experience.find((e) => {
    const end = e.dates.split(/[-–—]/).pop()?.trim() ?? "";
    return /present|now|current/i.test(end) && e.title.trim();
  });
  if (!job) return null;
  return [job.title.trim(), job.organisation.trim()].filter(Boolean).join(" at ").slice(0, 200);
}
