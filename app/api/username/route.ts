import { z } from "zod";
import { usernameProblem } from "@/lib/identity";
import { claim, isAvailable } from "@/lib/usernames";

export const runtime = "nodejs";

const ClaimSchema = z.object({
  username: z.string().max(40),
  token: z.string().max(100).nullable().optional(),
  previous: z.string().max(40).nullable().optional(),
});

/** Is this username free? A token lets the owner see their own name as available. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const name = url.searchParams.get("name") ?? "";
  const problem = usernameProblem(name);
  if (problem) return Response.json({ available: false, reason: problem });
  try {
    const available = await isAvailable(name, request.headers.get("x-lumen-token"));
    return Response.json({ available, reason: available ? null : "That username is taken. Try another." });
  } catch {
    return Response.json({ error: "Couldn't check usernames right now." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const body = ClaimSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const { username, token = null, previous = null } = body.data;
  const problem = usernameProblem(username);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  try {
    const result = await claim(username.trim(), token, previous);
    if (!result.ok) return Response.json({ error: "That username is taken. Try another." }, { status: 409 });
    return Response.json({ username: username.trim(), token: result.token });
  } catch {
    return Response.json({ error: "Couldn't save your username right now. Please try again." }, { status: 500 });
  }
}
