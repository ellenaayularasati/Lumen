import { z } from "zod";
import { AvatarSchema } from "./avatar";

export const CHECKPOINTS = [
  "interests",
  "strengths",
  "dislikes",
  "environment",
  "values",
  "financial",
  "sustainability",
  "life_vision",
] as const;
export type Checkpoint = (typeof CHECKPOINTS)[number];

export const CHECKPOINT_LABELS: Record<Checkpoint, string> = {
  interests: "Interests",
  strengths: "Strengths",
  dislikes: "Dislikes",
  environment: "Work environment",
  values: "Values",
  financial: "Financial trade-offs",
  sustainability: "Sustainability",
  life_vision: "Life vision",
};

// ---------- Conversation turn ----------

export const CoachTurnSchema = z.object({
  reply: z.string(),
  covered_checkpoints: z.array(z.enum(CHECKPOINTS)),
  next_checkpoint: z.enum(CHECKPOINTS).nullable(),
  status: z.enum(["interviewing", "ready_for_review", "complete"]),
});
export type CoachTurn = z.infer<typeof CoachTurnSchema>;

export const ChatMessageSchema = z.object({
  role: z.enum(["coach", "user"]),
  text: z.string().max(30000),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const CoachRequestSchema = z.object({
  messages: z.array(ChatMessageSchema).min(1).max(80),
  covered: z.array(z.enum(CHECKPOINTS)),
  elapsedSeconds: z.number().min(0),
});

// ---------- Profile ----------

export const ProfileItemSchema = z.object({
  value: z.string(),
  evidence: z.string(),
  confidence: z.enum(["low", "medium", "high"]),
});
export type ProfileItem = z.infer<typeof ProfileItemSchema>;

export const PROFILE_SECTIONS = [
  "interests",
  "strengths",
  "experience",
  "dislikes",
  "work_environment",
  "values",
  "financial_priorities",
  "sustainability",
  "life_vision",
  "constraints",
] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

export const PROFILE_SECTION_LABELS: Record<ProfileSection, { title: string; hint: string }> = {
  interests: { title: "What you enjoy", hint: "From what you told the coach" },
  strengths: { title: "Strengths you see in yourself", hint: "Self-reported" },
  experience: { title: "Things you've actually done", hint: "Demonstrated experience" },
  dislikes: { title: "What drains you", hint: "Things you'd rather avoid" },
  work_environment: { title: "Your ideal working day", hint: "People, pace and place" },
  values: { title: "What makes work worthwhile", hint: "Beyond earning a living" },
  financial_priorities: { title: "Money and time", hint: "How you weigh pay against freedom" },
  sustainability: { title: "Under pressure", hint: "What motivates and what wears you down" },
  life_vision: { title: "Life in ten years", hint: "The life you're hoping for" },
  constraints: { title: "Practical constraints", hint: "Only what you chose to share" },
};

export const ProfileSchema = z.object({
  interests: z.array(ProfileItemSchema),
  strengths: z.array(ProfileItemSchema),
  experience: z.array(ProfileItemSchema),
  dislikes: z.array(ProfileItemSchema),
  work_environment: z.array(ProfileItemSchema),
  values: z.array(ProfileItemSchema),
  financial_priorities: z.array(ProfileItemSchema),
  sustainability: z.array(ProfileItemSchema),
  life_vision: z.array(ProfileItemSchema),
  constraints: z.array(ProfileItemSchema),
  unknowns: z.array(z.string()),
  summary: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ProfileRequestSchema = z.object({
  messages: z.array(ChatMessageSchema).min(1).max(80),
});

// ---------- Careers / heatmap ----------

export const LEVELS = ["Strong", "Good", "Mixed", "Low", "Unknown"] as const;
export type Level = (typeof LEVELS)[number];

export const DIMENSIONS = [
  "interest",
  "skills",
  "values",
  "financial",
  "environment",
  "lifestyle",
  "life_vision",
] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/**
 * Pick up to two dimensions in order: the first tap is the top priority, the second is next.
 * Tapping a chosen one removes it; with two chosen, a new tap replaces the second.
 */
export function togglePick(picks: Dimension[], dimension: Dimension): Dimension[] {
  if (picks.includes(dimension)) return picks.filter((d) => d !== dimension);
  if (picks.length < 2) return [...picks, dimension];
  return [picks[0], dimension];
}

export const DIMENSION_LABELS: Record<Dimension, { short: string; full: string; meaning: string }> = {
  interest: { short: "Interest", full: "Interest fit", meaning: "You'd enjoy the work itself, day to day." },
  skills: { short: "Skills", full: "Skill fit", meaning: "It uses what you're already good at." },
  values: { short: "Values", full: "Values fit", meaning: "The work feels meaningful and worthwhile to you." },
  financial: { short: "Money", full: "Financial fit", meaning: "The pay supports the life you want." },
  environment: { short: "Setting", full: "Work environment fit", meaning: "The people, pace and place suit you." },
  lifestyle: { short: "Lifestyle", full: "Lifestyle fit", meaning: "The hours and pressure are ones you can sustain." },
  life_vision: { short: "Vision", full: "Life vision fit", meaning: "It leads toward the life you picture in ten years." },
};

const RatingSchema = z.object({
  level: z.enum(LEVELS),
  reason: z.string(),
});

export const CareerSchema = z.object({
  title: z.string(),
  one_liner: z.string(),
  less_obvious: z.boolean(),
  ratings: z.object({
    interest: RatingSchema,
    skills: RatingSchema,
    values: RatingSchema,
    financial: RatingSchema,
    environment: RatingSchema,
    lifestyle: RatingSchema,
    life_vision: RatingSchema,
  }),
  why_fit: z.array(z.string()),
  evidence: z.array(z.string()),
  trade_offs: z.array(z.string()),
  skills_to_explore: z.array(z.string()),
  next_steps: z.array(z.string()),
  uncertainties: z.array(z.string()),
});
export type Career = z.infer<typeof CareerSchema>;

export const CareerResultsSchema = z.object({
  summary: z.string(),
  disclaimer: z.string(),
  careers: z.array(CareerSchema),
});
export type CareerResults = z.infer<typeof CareerResultsSchema>;

export const CareersRequestSchema = z.object({
  profile: ProfileSchema,
  corrections: z.string().max(2000).optional(),
  priority: z.enum(DIMENSIONS).nullable().optional(),
  secondary: z.enum(DIMENSIONS).nullable().optional(),
});

// The career map is generated in two steps so the detail calls can run in
// parallel: first an outline of which careers, then one detail call per career.
export const CareerOutlineSchema = z.object({
  summary: z.string(),
  disclaimer: z.string(),
  careers: z.array(CareerSchema.pick({ title: true, one_liner: true, less_obvious: true })),
});
export const CareerDetailSchema = CareerSchema.omit({ title: true, one_liner: true, less_obvious: true });

// ---------- Feature 3: budget-aware roadmap ----------

export const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD", "SGD", "IDR", "MYR", "INR", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const STAGE_OPTIONS = [
  "First-year undergraduate",
  "Undergraduate student",
  "Final-year student",
  "Recent graduate",
  "Changing careers",
] as const;

export const RoadmapInputsSchema = z.object({
  stage: z.string().max(80),
  qualifications: z.string().max(3000),
  hoursPerWeek: z.number().min(1).max(60),
  months: z.number().int().min(1).max(24),
  budget: z.number().min(0).max(1_000_000_000),
  currency: z.enum(CURRENCIES),
});
export type RoadmapInputs = z.infer<typeof RoadmapInputsSchema>;

export const RESOURCE_COSTS = ["Free", "Free to audit", "Paid", "Varies"] as const;

export const RoadmapSchema = z.object({
  headline: z.string(),
  overview: z.string(),
  steps: z.array(
    z.object({
      title: z.string(),
      timeframe: z.string(),
      description: z.string(),
      builds_on: z.string().nullable(),
      resources: z.array(
        z.object({
          name: z.string(),
          provider: z.string(),
          kind: z.enum(["course", "video", "reading", "practice", "community", "certificate"]),
          cost: z.enum(RESOURCE_COSTS),
          note: z.string(),
        }),
      ),
      outcome: z.string(),
    }),
  ),
  budget_low: z.number().nullable(),
  budget_high: z.number().nullable(),
  budget_note: z.string(),
  free_path: z.string(),
  weekly_rhythm: z.string(),
  first_step_this_week: z.string(),
  cautions: z.array(z.string()),
});
export type Roadmap = z.infer<typeof RoadmapSchema>;

export const RoadmapEntrySchema = z.object({
  career: z.string(),
  inputs: RoadmapInputsSchema,
  plan: RoadmapSchema,
  done: z.array(z.number().int()),
  createdAt: z.number(),
  stale: z.boolean(),
});
export type RoadmapEntry = z.infer<typeof RoadmapEntrySchema>;

export const RoadmapRequestSchema = z.object({
  profile: ProfileSchema,
  career: z.object({
    title: z.string().max(200),
    one_liner: z.string().max(600),
    skills_to_explore: z.array(z.string().max(200)).max(12),
  }),
  inputs: RoadmapInputsSchema,
  acquired: z.array(z.string().max(400)).max(40),
});

// ---------- Feature 4: career and lifestyle simulator ----------

export const LEVEL3 = ["low", "medium", "high"] as const;

export const SimOptionSchema = z.object({
  label: z.string().max(80),
  city: z.string().max(120),
  /** City position from the suggestion list, used to suggest areas inside it. */
  cityLat: z.number().optional(),
  cityLon: z.number().optional(),
  pay: z.string().max(20),
  costs: z.string().max(20),
  /** Where the living cost came from: an AI estimate for the city, or typed by the person. */
  costsSource: z.enum(["", "estimate", "manual"]).optional(),
  costsNote: z.string().max(300).optional(),
  /** Same for take-home pay: an AI estimate for the role and city, or typed by the person. */
  paySource: z.enum(["", "estimate", "manual"]).optional(),
  payNote: z.string().max(300).optional(),
  /** Where in the city they'd live and work, and how they'd get there. Sharpens the estimates. */
  homeArea: z.string().max(80).optional(),
  workArea: z.string().max(80).optional(),
  transport: z.enum(["", "transit", "car", "motorbike", "walk_bike"]).optional(),
  commuteSource: z.enum(["", "estimate", "manual"]).optional(),
  commuteNote: z.string().max(300).optional(),
  hours: z.string().max(6),
  commute: z.string().max(6),
  stress: z.enum(["", ...LEVEL3]),
  family: z.enum(["", "yes", "partly", "no"]),
  growth: z.enum(["", ...LEVEL3]),
});
export type SimOption = z.infer<typeof SimOptionSchema>;

export const SIM_FACTORS = ["money", "time", "stress", "family", "growth"] as const;
export type SimFactor = (typeof SIM_FACTORS)[number];

export const SimulatorStateSchema = z.object({
  currency: z.enum(CURRENCIES),
  options: z.array(SimOptionSchema).min(2).max(3),
  weights: z.object({
    money: z.enum(LEVEL3),
    time: z.enum(LEVEL3),
    stress: z.enum(LEVEL3),
    family: z.enum(LEVEL3),
    growth: z.enum(LEVEL3),
  }),
});
export type SimulatorState = z.infer<typeof SimulatorStateSchema>;

export const LivingCostRequestSchema = z.object({
  city: z.string().trim().min(2).max(120),
  currency: z.enum(CURRENCIES),
  /** Job title, when known, so take-home pay can be estimated too. */
  role: z.string().trim().max(80).nullable().optional(),
  homeArea: z.string().trim().max(80).nullable().optional(),
  workArea: z.string().trim().max(80).nullable().optional(),
  transport: z.enum(["transit", "car", "motorbike", "walk_bike"]).nullable().optional(),
});

export const LivingCostSchema = z.object({
  known: z.boolean(),
  /** Plain monthly numbers in the requested currency for one person; null when not known. */
  low: z.number().nullable(),
  high: z.number().nullable(),
  typical: z.number().nullable(),
  note: z.string(),
  pay_known: z.boolean(),
  pay_low: z.number().nullable(),
  pay_high: z.number().nullable(),
  pay_typical: z.number().nullable(),
  pay_note: z.string(),
  commute_known: z.boolean(),
  commute_minutes: z.number().nullable(),
  commute_note: z.string(),
});
export type LivingCost = z.infer<typeof LivingCostSchema>;

// ---------- Feature 5: continuous adaptation ----------

export const CHANGE_KINDS = ["priorities", "learned", "new_role", "moved", "money", "life"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export const CHANGE_LABELS: Record<ChangeKind, string> = {
  priorities: "What I care about has shifted",
  learned: "I finished a course, project or certificate",
  new_role: "I started a job, internship or volunteering",
  moved: "I moved, or might move",
  money: "My money situation changed",
  life: "My life circumstances changed",
};

export const PATH_FEELINGS = ["still_keen", "unsure", "want_change"] as const;

export const CheckinInputSchema = z.object({
  changes: z.array(z.enum(CHANGE_KINDS)).max(6),
  newPriority: z.enum(DIMENSIONS).nullable(),
  newSecondary: z.enum(DIMENSIONS).nullable().optional(),
  gained: z.string().max(3000),
  pathFeeling: z.enum(PATH_FEELINGS).nullable(),
  details: z.string().max(3000),
});
export type CheckinInput = z.infer<typeof CheckinInputSchema>;

export const AdaptRequestSchema = z.object({
  profile: ProfileSchema,
  previousPriority: z.enum(DIMENSIONS).nullable(),
  previousSecondary: z.enum(DIMENSIONS).nullable().optional(),
  currentPath: z.string().max(200).nullable(),
  completedSteps: z.array(z.string().max(400)).max(30),
  checkin: CheckinInputSchema,
});

export const AdaptResultSchema = z.object({
  summary: z.string(),
  updated_profile: ProfileSchema,
  carried_skills: z.array(z.object({ skill: z.string(), transfers_to: z.string() })),
  direction: z.enum(["stay", "adjust", "pivot"]),
  advice: z.string(),
  note_for_map: z.string(),
});
export type AdaptResult = z.infer<typeof AdaptResultSchema>;

export const CheckinRecordSchema = z.object({
  date: z.number(),
  summary: z.string(),
  direction: z.enum(["stay", "adjust", "pivot"]),
  priority: z.enum(DIMENSIONS).nullable(),
  secondary: z.enum(DIMENSIONS).nullable().optional(),
});
export type CheckinRecord = z.infer<typeof CheckinRecordSchema>;

export const AdaptationSchema = z.object({
  summary: z.string(),
  advice: z.string(),
  direction: z.enum(["stay", "adjust", "pivot"]),
  carried_skills: z.array(z.object({ skill: z.string(), transfers_to: z.string() })),
});
export type Adaptation = z.infer<typeof AdaptationSchema>;

// ---------- Saved plan file (to continue later on any device) ----------

export const PlanFileSchema = z.object({
  app: z.literal("lumen"),
  version: z.literal(1),
  savedAt: z.string(),
  profile: ProfileSchema,
  priority: z.enum(DIMENSIONS).nullable(),
  secondary: z.enum(DIMENSIONS).nullable().optional(),
  username: z.string().max(20).nullable().optional(),
  /** Secret that proves this plan's owner claimed the username, so they can keep it on another device. */
  userToken: z.string().max(100).nullable().optional(),
  avatar: AvatarSchema.nullable().optional(),
  corrections: z.string(),
  results: CareerResultsSchema,
  roadmap: RoadmapEntrySchema.nullable(),
  simulator: SimulatorStateSchema.nullable(),
  checkins: z.array(CheckinRecordSchema),
  lastAdaptation: AdaptationSchema.nullable(),
});
export type PlanFile = z.infer<typeof PlanFileSchema>;

// ---------- LinkedIn hand-off: a message the student sends themselves ----------

export const OutreachRequestSchema = z.object({
  career: z.object({
    title: z.string().max(200),
    one_liner: z.string().max(600),
    why_fit: z.array(z.string().max(600)).max(8),
    evidence: z.array(z.string().max(600)).max(8),
  }),
});

export const OutreachSchema = z.object({
  /** A short note for a LinkedIn connection request. */
  message: z.string(),
  /** Questions the student could ask in the conversation. */
  questions: z.array(z.string()),
});
export type Outreach = z.infer<typeof OutreachSchema>;
