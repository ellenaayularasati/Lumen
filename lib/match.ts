import { DIMENSIONS, type Career, type Dimension, type Level, type StudyPlan } from "./schemas";

/**
 * A transparent "match %" that summarises the seven heatmap ratings for one career.
 *
 * It is NOT a probability of being hired, accepted or succeeding: it only says how closely the
 * role lines up with what the person told Lumen. It's a weighted average of the ratings, rounded
 * to the nearest 5 to avoid false precision. Unknown ratings are left out (and reported), so a
 * thin conversation can't look like a confident match.
 */
const LEVEL_POINTS: Record<Exclude<Level, "Unknown">, number> = {
  Strong: 1,
  Good: 0.75,
  Mixed: 0.45,
  Low: 0.15,
};

export const MATCH_WEIGHTS = { first: 2, second: 1.5, other: 1 } as const;

export type Match = {
  /** 0–100, rounded to the nearest 5. Null if every rating is unknown. */
  percent: number | null;
  /** How many of the seven areas had enough information to rate. */
  rated: number;
  total: number;
  /** Each area's contribution, for the "how this is worked out" breakdown. */
  parts: { dimension: Dimension; level: Level; weight: number }[];
};

export function matchFor(career: Career, first: Dimension | null, second: Dimension | null): Match {
  let sum = 0;
  let weights = 0;
  let rated = 0;
  const parts = DIMENSIONS.map((dimension) => {
    const level = career.ratings[dimension].level;
    const weight = dimension === first ? MATCH_WEIGHTS.first : dimension === second ? MATCH_WEIGHTS.second : MATCH_WEIGHTS.other;
    if (level !== "Unknown") {
      sum += LEVEL_POINTS[level] * weight;
      weights += weight;
      rated++;
    }
    return { dimension, level, weight };
  });
  const percent = weights === 0 ? null : Math.round(((sum / weights) * 100) / 5) * 5;
  return { percent, rated, total: DIMENSIONS.length, parts };
}

/** Plain-words band so the number never stands alone. */
export function matchBand(percent: number | null): string {
  if (percent === null) return "Not enough to say";
  if (percent >= 85) return "Very close match";
  if (percent >= 70) return "Close match";
  if (percent >= 55) return "Partial match";
  return "Weak match";
}

export const MATCH_DISCLAIMER =
  "Match % sums up the ratings above, weighted towards what you said matters most. It shows how well a path fits what you told Lumen. It is not your chance of being hired or accepted.";

type StudyPath = StudyPlan["paths"][number];
export const SUBJECT_PARTS = [
  ["interest", "Enjoy the subject"],
  ["skills", "Suits your strengths"],
  ["values", "Fits your values"],
] as const;

export type StudyMatch = {
  percent: number | null;
  /** How well studying the subject suits them, from the three subject ratings. */
  subject: number | null;
  /** The best match % among the careers on their map that this path leads to. */
  career: number | null;
  bestCareer: string | null;
};

const round5 = (n: number) => Math.round(n / 5) * 5;

/**
 * Match % for a major or course path: half how well the subject itself suits them, half the best
 * career match it leads to. Like the career match, it's a summary of fit, not a chance of admission.
 */
export function studyMatch(path: StudyPath, careerPercents: Record<string, number | null>): StudyMatch {
  const levels = path.ratings ? SUBJECT_PARTS.map(([k]) => path.ratings[k].level).filter((l) => l !== "Unknown") : [];
  const subject = levels.length
    ? (levels.reduce((sum, l) => sum + LEVEL_POINTS[l as Exclude<Level, "Unknown">], 0) / levels.length) * 100
    : null;
  let career: number | null = null;
  let bestCareer: string | null = null;
  for (const title of path.leads_to) {
    const p = careerPercents[title];
    if (p != null && (career === null || p > career)) {
      career = p;
      bestCareer = title;
    }
  }
  const parts = [subject, career].filter((n): n is number => n !== null);
  const percent = parts.length ? round5(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  return { percent, subject: subject === null ? null : round5(subject), career, bestCareer };
}

/**
 * Colour for a match %, so the same % always gets the same colour:
 * 85%+ green, around 75% blue, around 65% purple, 55% or less pink. Values in between blend.
 */
const MATCH_STOPS: [number, string][] = [
  [85, "#3fbf7f"],
  [75, "#4fa8ec"],
  [65, "#9479ec"],
  [55, "#ec74a6"],
];

export function matchColor(percent: number | null) {
  if (percent === null) return "#c9c6d3";
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (percent >= MATCH_STOPS[0][0]) return MATCH_STOPS[0][1];
  for (let i = 0; i < MATCH_STOPS.length - 1; i++) {
    const [hi, hiColor] = MATCH_STOPS[i];
    const [lo, loColor] = MATCH_STOPS[i + 1];
    if (percent >= lo) {
      const f = (hi - percent) / (hi - lo);
      const [a, b] = [rgb(hiColor), rgb(loColor)];
      const [r, g, bl] = a.map((c, k) => Math.round(c + (b[k] - c) * f));
      return `rgb(${r}, ${g}, ${bl})`;
    }
  }
  return MATCH_STOPS[MATCH_STOPS.length - 1][1];
}
