import { ADAPT_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { AdaptRequestSchema, AdaptResultSchema, CHANGE_LABELS, DIMENSION_LABELS } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

const FEELINGS = {
  still_keen: "still keen on it",
  unsure: "unsure about it now",
  want_change: "wants something different",
} as const;

export async function POST(request: Request) {
  const body = AdaptRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { profile, previousPriority, previousSecondary, currentPath, completedSteps, checkin } = body.data;

  const content = [
    `<profile>\n${JSON.stringify(profile, null, 2)}\n</profile>`,
    `<previous_top_priority>${previousPriority ? DIMENSION_LABELS[previousPriority].full : "not chosen"}</previous_top_priority>`,
    previousSecondary ? `<previous_second_priority>${DIMENSION_LABELS[previousSecondary].full}</previous_second_priority>` : null,
    `<current_path>${currentPath ?? "none chosen yet"}</current_path>`,
    completedSteps.length
      ? `<completed_roadmap_steps>\n${completedSteps.map((s) => `- ${s}`).join("\n")}\n</completed_roadmap_steps>`
      : null,
    `<checkin>
what changed: ${checkin.changes.map((c) => CHANGE_LABELS[c]).join("; ") || "(not specified)"}
top priority now: ${checkin.newPriority ? DIMENSION_LABELS[checkin.newPriority].full : "unchanged or not specified"}
second priority now: ${checkin.newSecondary ? DIMENSION_LABELS[checkin.newSecondary].full : "none"}
skills and experience gained: ${checkin.gained.trim() || "(none mentioned)"}
feeling about current path: ${checkin.pathFeeling ? FEELINGS[checkin.pathFeeling] : "(not specified)"}
in their words: ${checkin.details.trim() || "(nothing added)"}
</checkin>`,
    "Update their profile and advise them.",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const result = await generateStructured({
      system: ADAPT_SYSTEM,
      messages: [{ role: "user", content }],
      schema: AdaptResultSchema,
      effort: "low",
      maxTokens: 12000,
    });
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
