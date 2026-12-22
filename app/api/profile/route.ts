import { PROFILE_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { ProfileRequestSchema, ProfileSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = ProfileRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }

  const transcript = body.data.messages
    .map((m) => `${m.role === "coach" ? "Coach" : "Student"}: ${m.text}`)
    .join("\n\n");

  try {
    const profile = await generateStructured({
      system: PROFILE_SYSTEM,
      messages: [
        {
          role: "user",
          content: `Here is the conversation transcript.\n\n<transcript>\n${transcript}\n</transcript>\n\nExtract the profile.`,
        },
      ],
      schema: ProfileSchema,
      // The coach keeps each turn quick; the careful reading of the whole conversation happens here.
      effort: "medium",
      maxTokens: 8000,
    });
    return Response.json(profile);
  } catch (error) {
    return errorResponse(error);
  }
}
