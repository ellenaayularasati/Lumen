import { HELP_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { HELP_TARGET_LABELS, HelpReplySchema, HelpRequestSchema } from "@/lib/help";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The helper beside the page: answers "how do I…?" questions about Lumen and the user's own results. */
export async function POST(request: Request) {
  const body = HelpRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { messages, screen, available, context } = body.data;
  if (messages[messages.length - 1].role !== "user") {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }

  const situation = [
    `<current_screen>${screen}</current_screen>`,
    `<available_places>\n${available.map((t) => `- ${t}: ${HELP_TARGET_LABELS[t]}`).join("\n") || "(none yet)"}\n</available_places>`,
    `<their_results>\n${context.trim() || "(no results yet)"}\n</their_results>`,
  ].join("\n\n");

  // The situation goes with the latest question, so it always reflects the screen they're on now.
  const turns = messages.map((m, i) =>
    i === messages.length - 1 ? { role: m.role, content: `${situation}\n\n<question>${m.content}</question>` } : m,
  );

  try {
    const result = await generateStructured({
      system: HELP_SYSTEM,
      messages: turns,
      schema: HelpReplySchema,
      effort: "low",
      maxTokens: 2000,
    });
    // Only offer a button for a place that actually exists for them.
    return Response.json({ ...result, action: result.action && available.includes(result.action) ? result.action : null });
  } catch (error) {
    return errorResponse(error);
  }
}
