import { ROADMAP_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { RoadmapRequestSchema, RoadmapSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = RoadmapRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { profile, career, inputs, acquired } = body.data;

  const content = [
    `<career>\n${JSON.stringify(career, null, 2)}\n</career>`,
    `<student_inputs>
stage: ${inputs.stage}
what they already have: ${inputs.qualifications.trim() || "(not stated)"}
hours per week: ${inputs.hoursPerWeek}
plan length: ${inputs.months} months
total learning budget: ${inputs.budget} ${inputs.currency}${inputs.budget === 0 ? " (free resources only)" : ""}
</student_inputs>`,
    acquired.length ? `<already_acquired>\n${acquired.map((a) => `- ${a}`).join("\n")}\n</already_acquired>` : null,
    `<profile>\n${JSON.stringify(profile, null, 2)}\n</profile>`,
    "Create the roadmap.",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const plan = await generateStructured({
      system: ROADMAP_SYSTEM,
      messages: [{ role: "user", content }],
      schema: RoadmapSchema,
      effort: "low",
      maxTokens: 12000,
    });
    return Response.json(plan);
  } catch (error) {
    return errorResponse(error);
  }
}
