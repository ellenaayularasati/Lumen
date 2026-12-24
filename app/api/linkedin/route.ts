import { LINKEDIN_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { LinkedInSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 5_000_000;

/**
 * Reads a LinkedIn "Save to PDF" export and returns the structured facts.
 * The PDF is only passed to the AI for this one request: it isn't saved or logged.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const pasted = form?.get("text");

  // Text copied from a LinkedIn page, e.g. the full skills list that the PDF leaves out.
  if (typeof pasted === "string") {
    const text = pasted.trim();
    if (!text) return Response.json({ error: "Paste your skills first.", code: "bad_request" }, { status: 400 });
    if (text.length > 30_000) {
      return Response.json({ error: "That's too much text. Paste just your skills list.", code: "bad_request" }, { status: 413 });
    }
    try {
      const data = await generateStructured({
        system: LINKEDIN_SYSTEM,
        messages: [
          {
            role: "user",
            content: `The student pasted this text copied from their LinkedIn (usually their full skills list). Extract the facts.\n\n<pasted>\n${text}\n</pasted>`,
          },
        ],
        schema: LinkedInSchema,
        effort: "low",
        maxTokens: 6000,
      });
      return Response.json(data);
    } catch (error) {
      return errorResponse(error);
    }
  }

  if (!(file instanceof File)) {
    return Response.json({ error: "Choose your LinkedIn PDF to upload.", code: "bad_request" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "That PDF is too large. LinkedIn profile PDFs are usually under 1 MB.", code: "bad_request" }, { status: 413 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the file really is a PDF, not just named like one.
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return Response.json({ error: "That file isn't a PDF. Use LinkedIn's \"Save to PDF\" option.", code: "bad_request" }, { status: 400 });
  }

  try {
    const data = await generateStructured({
      system: LINKEDIN_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: bytes.toString("base64") } },
            { type: "text", text: "Extract the profile facts from this LinkedIn PDF." },
          ],
        },
      ],
      schema: LinkedInSchema,
      effort: "low",
      maxTokens: 8000,
    });
    if (!data.readable) {
      return Response.json(
        { error: "That doesn't look like a LinkedIn profile. On LinkedIn, open your profile, then More → Save to PDF.", code: "bad_request" },
        { status: 422 },
      );
    }
    return Response.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}
