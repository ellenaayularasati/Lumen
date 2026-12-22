import { LIVING_COST_SYSTEM } from "@/lib/prompts";
import { errorResponse, generateStructured } from "@/lib/claude";
import { LivingCostRequestSchema, LivingCostSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = LivingCostRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Enter a city name first.", code: "bad_request" }, { status: 400 });
  }
  const { city, currency, role, homeArea, workArea, transport } = body.data;
  const TRANSPORT = { transit: "public transport", car: "car", motorbike: "motorbike or scooter", walk_bike: "walking or cycling" };

  try {
    const result = await generateStructured({
      system: LIVING_COST_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            `<city>${city}</city>`,
            `<currency>${currency}</currency>`,
            `<role>${role?.trim() || "(none given)"}</role>`,
            `<home_area>${homeArea?.trim() || "(not given)"}</home_area>`,
            `<work_area>${workArea?.trim() || "(not given)"}</work_area>`,
            `<transport>${transport ? TRANSPORT[transport] : "(not given)"}</transport>`,
          ].join("\n"),
        },
      ],
      schema: LivingCostSchema,
      effort: "low",
      maxTokens: 2000,
    });
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
