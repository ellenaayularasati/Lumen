export const runtime = "nodejs";

// City suggestions for the lifestyle simulator, from Open-Meteo's free geocoding
// search (no key). Requests go through this server so the visitor's details are
// not passed on; only the typed text is sent.

type Place = { name: string; admin1?: string; country?: string; population?: number; latitude: number; longitude: number };
export type CitySuggestion = { name: string; region: string | null; country: string | null; label: string; lat: number; lon: number };

const cache = new Map<string, CitySuggestion[]>();

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return Response.json({ cities: [] });
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit) return Response.json({ cities: hit });

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { results?: Place[] };
    const seen = new Set<string>();
    const cities: CitySuggestion[] = [];
    for (const p of data.results ?? []) {
      const label = [p.name, p.country].filter(Boolean).join(", ");
      const full = [p.name, p.admin1, p.country].filter(Boolean).join("|");
      if (seen.has(full)) continue;
      seen.add(full);
      cities.push({ name: p.name, region: p.admin1 ?? null, country: p.country ?? null, label, lat: p.latitude, lon: p.longitude });
      if (cities.length === 6) break;
    }
    if (cache.size > 500) cache.clear();
    cache.set(key, cities);
    return Response.json({ cities });
  } catch {
    // Suggestions are a convenience; typing the city still works without them.
    return Response.json({ cities: [] });
  }
}
