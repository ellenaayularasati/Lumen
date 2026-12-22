import { z } from "zod";
import { FIRST_QUESTION, OPENING } from "@/lib/prompts";
import { speechChunks } from "@/lib/speechChunks";
import { INTRO_LINES } from "@/lib/intro";
import { prepare, synthesize, voiceStatus } from "@/lib/tts";

export const runtime = "nodejs";
export const maxDuration = 120;

const Body = z.object({ text: z.string().trim().min(1).max(1200) });

/** Starts loading the voice model (if needed), prepares the opening lines, and reports readiness. */
export async function GET() {
  prepare([...INTRO_LINES, ...speechChunks(`${OPENING} ${FIRST_QUESTION}`)]);
  return Response.json(voiceStatus());
}

/** Returns spoken audio (WAV) for a short piece of text. */
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    const wav = await synthesize(body.data.text);
    return new Response(wav, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The voice isn't available right now." }, { status: 503 });
  }
}
