export const runtime = "nodejs";

// Neighbourhood and workplace suggestions inside a chosen city, from Photon
// (komoot's free OpenStreetMap search, built for type-ahead). Requests go through
// this server, so only the typed text and the city's position are sent.

type Feature = {
  properties: {
    name?: string;
    osm_key?: string;
    osm_value?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
  };
};
export type AreaSuggestion = { name: string; detail: string | null };

const UA = "lumen-career-prototype/0.1 (student project)";
const cache = new Map<string, AreaSuggestion[]>();
const cityCache = new Map<string, { lat: number; lon: number } | null>();

// Places people commute to. Everything else (bus stops, cafés, parks…) is noise here.
const WORK_KEEP: Record<string, string[] | "*"> = {
  place: "*",
  office: "*",
  building: ["commercial", "office", "industrial", "retail", "university", "hospital"],
  landuse: ["commercial", "industrial", "retail"],
  shop: ["mall", "department_store"],
  amenity: ["university", "college", "school", "hospital", "clinic", "townhall", "courthouse"],
};
const keepForWork = (key = "", value = "") => {
  const rule = WORK_KEEP[key];
  return rule === "*" || (Array.isArray(rule) && rule.includes(value));
};

/** Position of a city that was typed rather than picked from the suggestions. */
async function locate(city: string) {
  const key = city.toLowerCase();
  if (cityCache.has(key)) return cityCache.get(key) ?? null;
  const name = city.split(",")[0].trim();
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`,
    { signal: AbortSignal.timeout(4000) },
  );
  const data = (await res.json()) as { results?: { latitude: number; longitude: number }[] };
  const hit = data.results?.[0] ? { lat: data.results[0].latitude, lon: data.results[0].longitude } : null;
  cityCache.set(key, hit);
  return hit;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 60);
  const city = (params.get("city") ?? "").trim().slice(0, 120);
  const kind = params.get("kind") === "work" ? "work" : "home";
  if (q.length < 2 || !city) return Response.json({ areas: [] });

  try {
    let lat = Number(params.get("lat"));
    let lon = Number(params.get("lon"));
    if (!params.get("lat") || !params.get("lon") || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      const found = await locate(city);
      if (!found) return Response.json({ areas: [] });
      ({ lat, lon } = found);
    }
    const key = `${kind}|${q.toLowerCase()}|${lat.toFixed(2)},${lon.toFixed(2)}`;
    const hit = cache.get(key);
    if (hit) return Response.json({ areas: hit });

    // Roughly 35 km around the city centre.
    const d = 0.35;
    const bbox = [lon - d, lat - d, lon + d, lat + d].map((n) => n.toFixed(3)).join(",");
    const url =
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lon}&bbox=${bbox}&limit=12&lang=en` +
      (kind === "home" ? "&osm_tag=place" : "");
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { features?: Feature[] };

    const seen = new Set<string>();
    const areas: AreaSuggestion[] = [];
    for (const { properties: p } of data.features ?? []) {
      if (!p.name) continue;
      if (kind === "home" && ["city", "country", "state", "county", "island"].includes(p.osm_value ?? "")) continue;
      if (kind === "work" && !keepForWork(p.osm_key, p.osm_value)) continue;
      const detail = [p.district ?? p.locality, p.city ?? p.county].filter((x) => x && x !== p.name).join(", ") || null;
      const id = `${p.name}|${detail}`.toLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      areas.push({ name: p.name, detail });
    }
    // Places inside the chosen city first, then nearby towns.
    const cityName = city.split(",")[0].trim().toLowerCase();
    const inCity = (a: AreaSuggestion) => (a.detail?.toLowerCase().includes(cityName) ? 0 : 1);
    areas.sort((a, b) => inCity(a) - inCity(b));
    areas.splice(6);
    if (cache.size > 1000) cache.clear();
    cache.set(key, areas);
    return Response.json({ areas });
  } catch {
    // Suggestions are a convenience; typing an area still works without them.
    return Response.json({ areas: [] });
  }
}
