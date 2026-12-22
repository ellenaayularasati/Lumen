// Plain links into LinkedIn's own public search pages. No API, no key, no scraping:
// the student's browser simply opens LinkedIn, which shows its own results.
// Lumen never reads anything back from LinkedIn.

const BASE = "https://www.linkedin.com";

function clean(text: string, max = 120) {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

function withQuery(path: string, params: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  return `${BASE}${path}?${query.toString()}`;
}

/** LinkedIn job search for a role. `entryLevel` narrows to internships and entry-level posts. */
export function jobSearchUrl(role: string, opts: { location?: string; entryLevel?: boolean } = {}) {
  return withQuery("/jobs/search/", {
    keywords: clean(role),
    location: opts.location ? clean(opts.location) : undefined,
    // LinkedIn's experience filter: 1 = internship, 2 = entry level.
    f_E: opts.entryLevel ? "1,2" : undefined,
  });
}

/** LinkedIn people search for a job title. LinkedIn asks the student to sign in to see results. */
export function peopleSearchUrl(role: string) {
  return withQuery("/search/results/people/", { keywords: clean(role) });
}

/** LinkedIn Learning search for a skill. */
export function learningSearchUrl(skill: string) {
  return withQuery("/learning/search", { keywords: clean(skill) });
}
