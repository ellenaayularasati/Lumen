import { z } from "zod";

/** Places the help assistant can send someone with a "Take me there" button. */
export const HELP_TARGETS = ["jobs", "majors", "plan", "profile", "edit_profile", "simulator", "checkin", "feedback"] as const;
export type HelpTarget = (typeof HELP_TARGETS)[number];

export const HELP_TARGET_LABELS: Record<HelpTarget, string> = {
  jobs: "Your career map",
  majors: "Your majors",
  plan: "My plan",
  profile: "Your profile",
  edit_profile: "Edit what Lumen knows",
  simulator: "Compare job offers",
  checkin: "Something changed?",
  feedback: "Give feedback",
};

export const HelpRequestSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(24),
  /** Where they are right now, and which places exist for them yet. */
  screen: z.string().max(60),
  available: z.array(z.enum(HELP_TARGETS)).max(HELP_TARGETS.length),
  /** A short plain-text summary of their own results, so it can answer "why…?" questions. */
  context: z.string().max(8000),
});
export type HelpRequest = z.infer<typeof HelpRequestSchema>;

export const HelpReplySchema = z.object({
  reply: z.string(),
  /** One place to offer a "Take me there" button for, or null. */
  action: z.enum(HELP_TARGETS).nullable(),
});
export type HelpReply = z.infer<typeof HelpReplySchema>;
