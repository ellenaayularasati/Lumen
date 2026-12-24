import { COACH_SYSTEM, linkedinCoachNote } from "@/lib/prompts";
import { errorResponse, generateStructured, warmUp } from "@/lib/claude";
import { CHECKPOINTS, CoachRequestSchema, CoachTurnSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

const WRAP_UP_AFTER_SECONDS = 7 * 60;

/** Called when the conversation opens, so the first answer doesn't wait on a fresh connection. */
export async function GET() {
  await warmUp();
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  const body = CoachRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { messages, covered, elapsedSeconds, background } = body.data;
  if (messages[messages.length - 1].role !== "user") {
    return Response.json({ error: "The last message must be from the user.", code: "bad_request" }, { status: 400 });
  }

  const remaining = CHECKPOINTS.filter((c) => !covered.includes(c));
  const minutes = Math.floor(elapsedSeconds / 60);
  const wrapUp = elapsedSeconds >= WRAP_UP_AFTER_SECONDS;
  const appState = [
    "<app_state>",
    `covered_checkpoints: ${covered.join(", ") || "none"}`,
    `not_yet_covered: ${remaining.join(", ") || "none"}`,
    `elapsed: about ${minutes} min of a 5 to 7 minute conversation`,
    wrapUp
      ? "instruction: time is up. Wrap up now with status ready_for_review, even if checkpoints remain."
      : elapsedSeconds >= 5 * 60
        ? "instruction: time is short. No more follow-ups; ask only about not-yet-covered checkpoints, briefly."
        : "instruction: continue the conversation.",
    "</app_state>",
    ...(background?.trim() ? [linkedinCoachNote(background.trim())] : []),
  ].join("\n");

  // The conversation shown to the model starts with a neutral user turn because
  // the coach speaks first in the app.
  const turns: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: "(The student has opened the app and is ready to begin.)" },
  ];
  messages.forEach((m, i) => {
    const isLast = i === messages.length - 1;
    const role = m.role === "coach" ? "assistant" : "user";
    const content = isLast ? `${m.text}\n\n${appState}` : m.text;
    const prev = turns[turns.length - 1];
    if (prev.role === role) prev.content += `\n\n${content}`;
    else turns.push({ role, content });
  });

  try {
    const turn = await generateStructured({
      system: COACH_SYSTEM,
      messages: turns,
      schema: CoachTurnSchema,
      effort: "low",
      maxTokens: 4000,
    });
    // The app owns progress: checkpoints never become "uncovered".
    const mergedCovered = CHECKPOINTS.filter(
      (c) => covered.includes(c) || turn.covered_checkpoints.includes(c),
    );
    return Response.json({ ...turn, covered_checkpoints: mergedCovered });
  } catch (error) {
    return errorResponse(error);
  }
}
