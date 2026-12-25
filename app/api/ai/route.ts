import { z } from "zod";
import { errorResponse, generateStructured, hasApiKey } from "@/lib/claude";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Whether this server has its own key to use (only on the owner's computer, never when deployed). */
export async function GET() {
  return Response.json({ serverKey: hasApiKey() });
}

/** Checks a visitor's AI settings (sent in headers) with one tiny request. */
export async function POST() {
  try {
    const result = await generateStructured({
      system: "You check that an AI connection works. Reply with ok set to true.",
      messages: [{ role: "user", content: "Connection check." }],
      schema: z.object({ ok: z.boolean() }),
      effort: "low",
      maxTokens: 2000,
      timeoutMs: 30_000,
    });
    return Response.json({ ok: result.ok === true });
  } catch (error) {
    return errorResponse(error);
  }
}
