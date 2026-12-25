import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// Server-only registry so no two people share a username. It stores just the
// lowercased username, a hash of the owner's secret, and when it was claimed.
// Nothing else about the person is kept here.

// On Vercel only /tmp is writable (and it's per instance), so names are only kept for a while there.
const FILE =
  process.env.USERNAMES_FILE ||
  (process.env.VERCEL ? "/tmp/lumen-usernames.json" : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "usernames.json"));

type Entry = { tokenHash: string; claimedAt: string };
type Registry = Record<string, Entry>;

const key = (name: string) => name.trim().toLowerCase();
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

async function load(): Promise<Registry> {
  try {
    return JSON.parse(await readFile(/*turbopackIgnore: true*/ FILE, "utf8")) as Registry;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function save(registry: Registry) {
  await mkdir(/*turbopackIgnore: true*/ path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(registry, null, 2));
  await rename(/*turbopackIgnore: true*/ tmp, FILE);
}

// Run changes one at a time so two people can't grab the same name at once.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

export async function isAvailable(name: string, token?: string | null): Promise<boolean> {
  const entry = (await load())[key(name)];
  return !entry || (!!token && sameHash(entry.tokenHash, hash(token)));
}

export type ClaimResult = { ok: true; token: string } | { ok: false };

/**
 * Claim a username. Someone holding the right token can re-claim their own name,
 * and can release their previous name when they switch.
 */
export function claim(name: string, token: string | null, previous: string | null): Promise<ClaimResult> {
  return serial(async () => {
    const registry = await load();
    const k = key(name);
    const entry = registry[k];
    const owns = (e: Entry | undefined) => !!e && !!token && sameHash(e.tokenHash, hash(token));

    if (entry && !owns(entry)) return { ok: false };

    const newToken = token && (owns(entry) || (previous && owns(registry[key(previous)]))) ? token : randomBytes(24).toString("hex");
    if (previous && key(previous) !== k && owns(registry[key(previous)])) delete registry[key(previous)];
    registry[k] = { tokenHash: hash(newToken), claimedAt: entry?.claimedAt ?? new Date().toISOString() };
    await save(registry);
    return { ok: true, token: newToken };
  });
}
