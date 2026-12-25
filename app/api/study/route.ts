import { STUDY_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { StudyPlanOutputSchema, StudyRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = StudyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { profile, careers, education, reactions } = body.data;
  const list = (items: string[]) => (items.length ? items.map((c) => `- ${c}`).join("\n") : "(none)");

  const content = [
    `<education>\nstage: ${education.stage}\nfield of study: ${education.field.trim() || "(not stated)"}\n</education>`,
    `<careers>\n${careers.map((c) => `- ${c.title}: ${c.one_liner}`).join("\n")}\n</careers>`,
    `<course_reactions>\ninterested:\n${list(reactions.interested)}\ntaken:\n${list(reactions.taken)}\nnot_for_me:\n${list(reactions.not_for_me)}\n</course_reactions>`,
    `<profile>\n${JSON.stringify(profile, null, 2)}\n</profile>`,
    "Suggest what they could study.",
  ].join("\n\n");

  try {
    const plan = await generateStructured({
      system: STUDY_SYSTEM,
      messages: [{ role: "user", content }],
      schema: StudyPlanOutputSchema,
      effort: "low",
      maxTokens: 12000,
    });
    // Keep "leads to" honest: only careers that are actually on their map.
    const titles = new Set(careers.map((c) => c.title));
    plan.paths = plan.paths.map((p) => ({ ...p, leads_to: p.leads_to.filter((t) => titles.has(t)) }));
    return Response.json(plan);
  } catch (error) {
    return errorResponse(error);
  }
}
