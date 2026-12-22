import { PlanFileSchema, type PlanFile } from "./schemas";

/** Downloads the person's plan as a file they keep. Nothing is stored by the app. */
export function downloadPlan(plan: Omit<PlanFile, "app" | "version" | "savedAt">) {
  const file: PlanFile = { app: "lumen", version: 1, savedAt: new Date().toISOString(), ...plan };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = planFileName(plan.username ?? null);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** e.g. "lumen-plan-sunny.explorer-2026-12-02.json". Usernames are already filename-safe. */
export function planFileName(username: string | null, date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return username ? `lumen-plan-${username}-${day}.json` : `lumen-plan-${day}.json`;
}

export async function readPlan(file: File): Promise<PlanFile> {
  if (file.size > 2_000_000) throw new Error("That file is too large to be a Lumen plan.");
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("That file isn't a Lumen plan.");
  }
  const parsed = PlanFileSchema.safeParse(data);
  if (!parsed.success) throw new Error("That file isn't a Lumen plan, or it was made by a different version.");
  return parsed.data;
}
