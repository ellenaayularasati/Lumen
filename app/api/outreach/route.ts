import { OUTREACH_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { OutreachRequestSchema, OutreachSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Drafts a note the student can copy and send themselves. Nothing is sent to LinkedIn. */
export async function POST(request: Request) {
  const body = OutreachRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }

  try {
    const result = await generateStructured({
      system: OUTREACH_SYSTEM,
      messages: [
        {
          role: "user",
          content: `<career>\n${JSON.stringify(body.data.career, null, 2)}\n</career>\n\nWrite the note and the questions.`,
        },
      ],
      schema: OutreachSchema,
      effort: "low",
      maxTokens: 2000,
    });
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
