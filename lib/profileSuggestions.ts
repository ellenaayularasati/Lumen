import type { Profile, ProfileSection } from "./schemas";

/**
 * Common answers shown as tappable chips on the review screen, so people who
 * skipped a question (or didn't think of something) can still fill it in.
 * These are generic prompts, not inferences about the person.
 */
export const SUGGESTIONS: Partial<Record<ProfileSection, string[]>> = {
  interests: [
    "Math",
    "Writing",
    "Languages",
    "Music",
    "Art and design",
    "Reading",
    "Science",
    "Technology",
    "Sports",
    "Helping people",
    "Business",
    "Nature",
    "Games",
    "Cooking",
  ],
  strengths: [
    "Problem solving",
    "Communication",
    "Creativity",
    "Organising",
    "Listening",
    "Leadership",
    "Working with numbers",
    "Explaining things",
    "Attention to detail",
    "Staying calm",
    "Learning quickly",
    "Teamwork",
  ],
  experience: [
    "Group project",
    "Part-time job",
    "Volunteering",
    "Club or society role",
    "Internship",
    "Personal project",
    "Tutoring",
    "Competition",
    "Organising an event",
    "Freelance work",
  ],
  dislikes: [
    "Toxic coworkers",
    "Repetitive tasks",
    "Long hours",
    "Micromanagement",
    "Lots of paperwork",
    "Sitting still all day",
    "Constant meetings",
    "Cold calling or sales",
    "Unclear expectations",
    "Long commutes",
  ],
  work_environment: [
    "Working from home",
    "Office with a team",
    "Out and about",
    "Small team",
    "Big organisation",
    "Flexible hours",
    "Fast-paced",
    "Calm and steady",
    "Working with people",
    "Working independently",
  ],
  values: [
    "Helping others",
    "Creativity",
    "Stability",
    "Learning and growth",
    "Recognition",
    "Independence",
    "Making an impact",
    "Good people around me",
    "Adventure",
    "Work-life balance",
  ],
  financial_priorities: [
    "Stable income",
    "High earning potential",
    "Paying off student loans",
    "Supporting family",
    "Saving for a home",
    "Enough to travel",
  ],
  sustainability: [
    "Clear goals motivate me",
    "Tight deadlines drain me",
    "Solving hard problems",
    "Team support",
    "Conflict drains me",
    "Visible progress",
    "Pressure motivates me",
    "Uncertainty drains me",
  ],
  life_vision: [
    "Owning a home",
    "Starting a family",
    "Running my own business",
    "Living abroad",
    "Travelling often",
    "Financial freedom",
    "Close to family",
    "Respected in my field",
    "Plenty of free time",
    "Giving back to my community",
  ],
};

// ---------- Pay vs freedom slider (1 = all pay, 6 = all freedom) ----------

export const PAY_FREEDOM_STEPS = 6;

export const PAY_FREEDOM_TEXT: Record<number, { short: string; long: string }> = {
  1: {
    short: "Pay comes first",
    long: "Pay comes first. You'd give up a lot of free time for a noticeably higher salary.",
  },
  2: {
    short: "Leaning towards pay",
    long: "You lean towards pay, but you'd still want some time and freedom for yourself.",
  },
  3: {
    short: "Slightly more pay",
    long: "Close to a balance, with pay mattering a little more than free time.",
  },
  4: {
    short: "Slightly more freedom",
    long: "Close to a balance. Freedom matters a little more, but you still care about pay.",
  },
  5: {
    short: "Leaning towards freedom",
    long: "You lean towards freedom. Pay matters, but not at the cost of most of your time.",
  },
  6: {
    short: "Freedom comes first",
    long: "Freedom comes first. You'd happily take a lower salary for more time and flexibility.",
  },
};

const SLIDER_EVIDENCE = (n: number) => `Set on the pay–freedom slider (${n} of ${PAY_FREEDOM_STEPS})`;
const SLIDER_RE = /pay–freedom slider \((\d) of \d\)/;

/** The slider's position if the person set it, read back from the profile item it wrote. */
export function sliderValue(evidence: string): number | null {
  const m = SLIDER_RE.exec(evidence);
  return m ? Number(m[1]) : null;
}

export function sliderItem(n: number) {
  return { value: PAY_FREEDOM_TEXT[n].long, evidence: SLIDER_EVIDENCE(n), confidence: "high" as const };
}

/** Follow-up prompt shown under an experience chip once picked, so people can say what they actually did. */
export const EXPERIENCE_DETAIL: Record<string, string> = {
  "Group project": "What was it, and your part?",
  "Part-time job": "Which job, and what you did",
  Volunteering: "Where, and what you did",
  "Club or society role": "Which club, and your role",
  Internship: "Your role, e.g. Marketing intern",
  "Personal project": "What did you make or build?",
  Tutoring: "Which subject, and who?",
  Competition: "Which one, and what you did",
  "Organising an event": "Which event, and your role",
  "Freelance work": "What kind of work?",
};

export const PICKED_BY_YOU = "Picked by you";

/**
 * Every section on the profile review needs an answer before the map is made. People who don't
 * know yet pick this option instead, so the results treat them as open there rather than missing.
 */
export const NO_PREFERENCE_EVIDENCE = "Chose this on purpose: no preference here for now";

/** The "nothing to add" option for each required section, worded to fit the question. */
export const NO_PREFERENCE_LABEL: Partial<Record<ProfileSection, string>> = {
  interests: "Not sure yet",
  strengths: "Not sure yet",
  experience: "Nothing yet",
  dislikes: "Nothing in particular",
  work_environment: "No preference right now",
  values: "No preference right now",
  financial_priorities: "No preference right now",
  sustainability: "Not sure yet",
  life_vision: "Not sure yet",
};

/** Sections that must have at least one answer (or the no-preference option) to continue. */
export const REQUIRED_SECTIONS = Object.keys(NO_PREFERENCE_LABEL) as ProfileSection[];

export const isNoPreference = (item: { evidence: string }) => item.evidence === NO_PREFERENCE_EVIDENCE;

/** A section counts as answered once it has something with words in it (blank "Add your own" rows don't count). */
export function sectionAnswered(profile: Profile, section: ProfileSection) {
  return profile[section].some((it) => it.value.trim() !== "");
}
