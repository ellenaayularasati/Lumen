import { CAREERS_SYSTEM } from "@/lib/prompts";
import { AiError, errorResponse, generateStructured } from "@/lib/claude";
import {
  CareerDetailSchema,
  CareerOutlineSchema,
  CareersRequestSchema,
  type CareerResults,
} from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(request: Request) {
  const body = CareersRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", code: "bad_request" }, { status: 400 });
  }
  const { profile, corrections, priority, secondary, work } = body.data;
  const workLine = !work
    ? null
    : work.status === "not_working"
      ? "Not working yet."
      : `${{ part_time: "Part-time job or internship", full_time: "Working full-time", between_jobs: "Between jobs; last job" }[work.status]}: ${work.title.trim() || "(job not given)"}`;

  const context = [
    `<profile>\n${JSON.stringify(profile, null, 2)}\n</profile>`,
    workLine ? `<current_work>${workLine}</current_work>` : null,
    corrections?.trim() ? `<student_corrections>\n${corrections.trim()}\n</student_corrections>` : null,
    priority ? `<top_priority>${priority}</top_priority>` : null,
    priority && secondary && secondary !== priority ? `<second_priority>${secondary}</second_priority>` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const started = Date.now();
  try {
    // Step 1: decide which careers belong on the map.
    const outline = await generateStructured({
      system: CAREERS_SYSTEM,
      messages: [
        {
          role: "user",
          content: `${context}\n\nFirst step: choose the careers. Return the summary, the disclaimer, and for each career only its title, one_liner and less_obvious.`,
        },
      ],
      schema: CareerOutlineSchema,
      effort: "low",
      maxTokens: 4000,
      // Normally about 6 seconds; retry a stalled request instead of waiting two minutes.
      timeoutMs: 30_000,
    });
    const outlineMs = Date.now() - started;
    const chosen = outline.careers.slice(0, 7);
    if (chosen.length < 3) {
      throw new AiError("bad_output", "The AI returned too few careers. Please try again.", 502);
    }

    // Step 2: rate each career, all at once so the wait stays short.
    const titles = chosen.map((c) => `- ${c.title}`).join("\n");
    const detailMs: number[] = [];
    const details = await Promise.all(
      chosen.map((career, i) => {
        const t0 = Date.now();
        return generateStructured({
          system: CAREERS_SYSTEM,
          messages: [
            {
              role: "user",
              content: `${context}\n\nThe careers chosen for this student's map are:\n${titles}\n\nSecond step: give the ratings and details for this one career only: "${career.title}" (${career.one_liner}). Rate it honestly on its own merits against the profile; the careers will be shown side by side, so the ratings should let the student see real differences between them.`,
            },
          ],
          schema: CareerDetailSchema,
          effort: "low",
          maxTokens: 6000,
          // Normally about 10 seconds each.
          timeoutMs: 35_000,
        }).then((d) => {
          detailMs[i] = Date.now() - t0;
          return d;
        });
      }),
    );
    // Timings only (no content), in a standard Server-Timing header, to see where the wait goes.
    const timing = [
      `outline;dur=${outlineMs}`,
      ...detailMs.map((ms, i) => `detail${i + 1};dur=${ms}`),
      `total;dur=${Date.now() - started}`,
    ].join(", ");

    const results: CareerResults = {
      summary: outline.summary,
      disclaimer: outline.disclaimer,
      careers: chosen.map((career, i) => ({ ...career, ...details[i] })),
    };
    return Response.json(results, { headers: { "Server-Timing": timing } });
  } catch (error) {
    return errorResponse(error);
  }
}
