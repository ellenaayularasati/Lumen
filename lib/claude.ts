import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { Agent } from "undici";
import type { z } from "zod";

// Server-only. The key stays in .env.local and is never sent to the browser.
// Read it on each request so a server started before the file existed, or a
// shell variable left over from an old key, cannot keep serving a rejected key.

const MODEL = process.env.CAREER_MODEL || "claude-opus-5-5";
const ENV_FILE = path.join(process.cwd(), ".env.local");

let savedKey: { mtimeMs: number; value: string } | null = null;

function keyFromFile(): string {
  try {
    const mtimeMs = statSync(ENV_FILE).mtimeMs;
    if (savedKey && savedKey.mtimeMs === mtimeMs) return savedKey.value;
    let value = "";
    for (const line of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1 || trimmed.slice(0, eq).trim() !== "ANTHROPIC_API_KEY") continue;
      value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1).trim();
      }
      break;
    }
    savedKey = { mtimeMs, value };
    if (value) process.env.ANTHROPIC_API_KEY = value;
    return value;
  } catch {
    return "";
  }
}

function currentApiKey(): string {
  // The file is the saved key for this app. The shell value is only a fallback.
  return keyFromFile() || (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || "").trim();
}

// Models that accept the server-side refusal fallback parameter.
const SUPPORTS_FALLBACK = /^claude-(opus-5|fable-5|sonnet-5-5)/.test(MODEL);

// Keep the connection open between turns. The default closes after about 4 seconds
// idle, and reconnecting cost ~2.5 s. A Mac sleep or a network change kills the
// socket while this pool still considers it usable, so those moments open a new one.
const POOL = { keepAliveTimeout: 120_000, keepAliveMaxTimeout: 300_000, connectTimeout: 10_000 };

let dispatcher = new Agent(POOL);
let client: Anthropic | null = null;
let requestsInFlight = 0;

function resetConnection() {
  const previous = dispatcher;
  dispatcher = new Agent(POOL);
  client = null;
  void previous.destroy().catch(() => undefined);
}

// While the Mac is asleep the event loop does not run, so this timestamp freezes.
// A gap after it means the open socket is from before sleep and must be dropped.
type NetWatch = {
  lastBeat: number;
  reset: () => void;
  warm: () => void;
};
const netWatch = globalThis as typeof globalThis & { __lumenNet?: NetWatch };
if (!netWatch.__lumenNet) {
  const watch: NetWatch = { lastBeat: Date.now(), reset: () => undefined, warm: () => undefined };
  const beat = setInterval(() => {
    watch.lastBeat = Date.now();
  }, 1_000);
  // Re-open the connection through the hour the server stays up, including after a blip.
  const warm = setInterval(() => {
    if (Date.now() - watch.lastBeat > 5_000) watch.reset();
    watch.warm();
  }, 60_000);
  beat.unref();
  warm.unref();
  netWatch.__lumenNet = watch;
}
const watch = netWatch.__lumenNet;

function machineJustWoke() {
  return Date.now() - watch.lastBeat > 5_000;
}

function getClient() {
  if (!client) {
    const connection = dispatcher;
    client = new Anthropic({
      // Called before every request, so a replaced .env.local is picked up without a restart.
      apiKey: async () => {
        const key = currentApiKey();
        if (!key) throw new Error("ANTHROPIC_API_KEY is empty");
        return key;
      },
      maxRetries: 1,
      timeout: 120_000,
      // `dispatcher` is a Node fetch option that the DOM RequestInit type doesn't list.
      fetchOptions: { dispatcher: connection } as unknown as NonNullable<
        ConstructorParameters<typeof Anthropic>[0]
      >["fetchOptions"],
    });
  }
  return client;
}

function connectionDropped(error: unknown) {
  return (
    error instanceof Anthropic.APIConnectionError ||
    error instanceof Anthropic.APIConnectionTimeoutError ||
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  );
}

// Wi-Fi often needs several seconds after wake or a network change.
const RECONNECT_WAITS_MS = [0, 1_000, 2_000, 4_000, 8_000];

async function withFreshConnection<T>(run: () => Promise<T>): Promise<T> {
  if (machineJustWoke()) resetConnection();
  let last: unknown;
  for (let attempt = 0; attempt < RECONNECT_WAITS_MS.length; attempt++) {
    const wait = RECONNECT_WAITS_MS[attempt];
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    requestsInFlight++;
    try {
      return await run();
    } catch (error) {
      last = error;
      if (!connectionDropped(error) || attempt === RECONNECT_WAITS_MS.length - 1) throw error;
      savedKey = null;
      resetConnection();
    } finally {
      requestsInFlight--;
    }
  }
  throw last;
}

/** Open the connection ahead of the first real request (a free metadata call). */
export async function warmUp() {
  if (!hasApiKey()) return;
  if (machineJustWoke()) resetConnection();
  await getClient().models.retrieve(MODEL).catch(() => resetConnection());
}

watch.reset = () => {
  if (requestsInFlight === 0) resetConnection();
};
watch.warm = () => {
  if (!hasApiKey() || requestsInFlight > 0) return;
  void getClient()
    .models.retrieve(MODEL)
    .catch(() => {
      if (requestsInFlight === 0) resetConnection();
    });
};

export class AiError extends Error {
  constructor(
    public code: "no_key" | "auth" | "rate_limit" | "overloaded" | "refused" | "bad_output" | "unknown",
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

export function hasApiKey() {
  return Boolean(currentApiKey());
}

type Turn = { role: "user" | "assistant"; content: string | Anthropic.Beta.Messages.BetaContentBlockParam[] };

export async function generateStructured<Schema extends z.ZodType>(opts: {
  system: string;
  messages: Turn[];
  schema: Schema;
  effort: "low" | "medium" | "high";
  maxTokens?: number;
  /**
   * Give up on one attempt after this long and try again. Short calls normally finish in seconds,
   * so a stalled request shouldn't hold everything up for the full two-minute default.
   */
  timeoutMs?: number;
}): Promise<z.infer<Schema>> {
  if (!hasApiKey()) {
    throw new AiError(
      "no_key",
      "No Anthropic API key is set on the server. Add ANTHROPIC_API_KEY to .env.local, or try sample mode.",
      503,
    );
  }

  const ask = () =>
    getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: opts.messages,
      output_config: {
        effort: opts.effort,
        format: betaZodOutputFormat(opts.schema),
      },
      ...(SUPPORTS_FALLBACK
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    }, opts.timeoutMs ? { timeout: opts.timeoutMs } : undefined);

  try {
    const response = await withFreshConnection(ask);

    if (response.stop_reason === "refusal") {
      throw new AiError("refused", "The AI declined to answer that. Try rephrasing, or skip the question.", 422);
    }
    if (response.stop_reason === "max_tokens" || response.parsed_output == null) {
      throw new AiError("bad_output", "The AI's answer came back incomplete. Please try again.", 502);
    }
    return response.parsed_output as z.infer<Schema>;
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      throw new AiError("auth", "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.local.", 503);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AiError("rate_limit", "The AI service is busy right now. Wait a moment and try again.", 429);
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AiError("overloaded", "Couldn't reach the AI service. Check your internet connection and try again.", 503);
    }
    if (error instanceof Anthropic.APIError) {
      // Log status only; never log transcripts.
      console.error(`[claude] API error ${error.status}: ${error.message}`);
      const busy = typeof error.status === "number" && error.status >= 500;
      throw new AiError(
        busy ? "overloaded" : "unknown",
        busy ? "The AI service is having trouble right now. Please try again." : "The AI request failed. Please try again.",
        502,
      );
    }
    console.error("[claude] unexpected error", error instanceof Error ? error.message : error);
    throw new AiError("unknown", "Something went wrong talking to the AI. Please try again.", 500);
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof AiError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status });
  }
  return Response.json({ error: "Something went wrong. Please try again.", code: "unknown" }, { status: 500 });
}
