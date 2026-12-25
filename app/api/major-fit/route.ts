import { MAJOR_FIT_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { MajorFitRequestSchema, MajorFitSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

/** How well their major fits one job, and the courses that would close the gap. */
export async function POST(request: Request) {
  const body = MajorFitRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { career, education, taken } = body.data;
  if (education.stage === "high_school" || !education.field.trim()) {
    return Response.json({ error: "Needs a field of study.", code: "bad_request" }, { status: 400 });
  }
  const content = [
    `<job>\n${career.title}: ${career.one_liner}\n</job>`,
    `<education>\nstage: ${education.stage}\nfield of study: ${education.field.trim()}\n</education>`,
    `<courses_taken>\n${taken.length ? taken.map((c) => `- ${c}`).join("\n") : "(none)"}\n</courses_taken>`,
    "How well does their field fit this job, and what should they take?",
  ].join("\n\n");
  try {
    const fit = await generateStructured({
      system: MAJOR_FIT_SYSTEM,
      messages: [{ role: "user", content }],
      schema: MajorFitSchema,
      effort: "low",
      maxTokens: 3000,
      timeoutMs: 30_000,
    });
    fit.courses = fit.courses.slice(0, 5);
    fit.already_helps = fit.already_helps.slice(0, 3);
    return Response.json(fit);
  } catch (error) {
    return errorResponse(error);
  }
}
