import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { headers } from "next/headers";
import { Agent } from "undici";
import { z } from "zod";
import { AI_HEADERS, type AiSettings } from "./aiHeaders";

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

/**
 * The owner's own key (.env.local) is for running Lumen on their own computer. On a public
 * deployment it's ignored unless they deliberately opt in, so visitors can't spend it: each
 * visitor brings their own key instead.
 */
export function serverKeyAllowed() {
  return !process.env.VERCEL || process.env.LUMEN_SHARE_SERVER_KEY === "true";
}

function currentApiKey(): string {
  if (!serverKeyAllowed()) return "";
  // The file is the saved key for this app. The shell value is only a fallback.
  return keyFromFile() || (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || "").trim();
}

// Models that accept the server-side refusal fallback parameter.
const supportsFallback = (model: string) => /^claude-(opus-5|fable-5|sonnet-5-5)/.test(model);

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
    public code: "no_key" | "auth" | "rate_limit" | "overloaded" | "refused" | "bad_output" | "unsupported" | "unknown",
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
  const visitor = await visitorSettings();
  if (visitor?.provider === "openai") return openAiStructured(visitor, opts);
  if (!visitor && !hasApiKey()) {
    throw new AiError(
      "no_key",
      serverKeyAllowed()
        ? "No AI key is connected. Add your Anthropic or OpenAI-compatible API key on the first screen, or try sample mode."
        : "Connect your AI first: add your Anthropic or OpenAI-compatible API key on the first screen, or try sample mode.",
      503,
    );
  }

  // A visitor's own Anthropic key gets its own client for this one request; nothing is kept.
  const model = visitor?.model || MODEL;
  const anthropic = visitor
    ? new Anthropic({ apiKey: visitor.key, maxRetries: 1, timeout: 120_000 })
    : getClient();
  const ask = () =>
    anthropic.beta.messages.parse({
      model,
      max_tokens: opts.maxTokens ?? 16000,
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: opts.messages,
      output_config: {
        effort: opts.effort,
        format: betaZodOutputFormat(opts.schema),
      },
      ...(supportsFallback(model)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    }, opts.timeoutMs ? { timeout: opts.timeoutMs } : undefined);

  try {
    const response = visitor ? await ask() : await withFreshConnection(ask);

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
      throw new AiError(
        "auth",
        visitor
          ? "Your Anthropic API key was rejected. Check it and connect again."
          : "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.local.",
        503,
      );
    }
    if (error instanceof Anthropic.NotFoundError) {
      throw new AiError("unknown", `The model "${model}" wasn't found for this key. Check the model name.`, 502);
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

// ---------- A visitor's own key: Anthropic or any OpenAI-compatible API ----------

/** The AI settings this visitor sent with the request, if any. Never logged or stored. */
async function visitorSettings(): Promise<AiSettings | null> {
  let h: Headers;
  try {
    h = await headers();
  } catch {
    return null; // Not inside a request.
  }
  const key = h.get(AI_HEADERS.key)?.trim();
  if (!key) return null;
  const provider = h.get(AI_HEADERS.provider) === "openai" ? "openai" : "anthropic";
  return {
    provider,
    key,
    baseUrl: (h.get(AI_HEADERS.baseUrl) ?? "").trim(),
    model: (h.get(AI_HEADERS.model) ?? "").trim().slice(0, 200),
  };
}

const PRIVATE_HOST = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd])/i;

/** The chat completions URL for an OpenAI-compatible base URL, checked so it can't reach private hosts when deployed. */
function chatUrl(baseUrl: string) {
  let url: URL;
  try {
    url = new URL(baseUrl || "https://api.openai.com/v1");
  } catch {
    throw new AiError("auth", "That base URL isn't valid. It should look like https://api.openai.com/v1", 400);
  }
  const deployed = Boolean(process.env.VERCEL);
  const local = PRIVATE_HOST.test(url.hostname);
  if (deployed && local) {
    throw new AiError("auth", "This online version can't reach a local or private address. Use a public API URL.", 400);
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local && !deployed)) {
    throw new AiError("auth", "The base URL needs to start with https://", 400);
  }
  const cleanPath = url.pathname.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  url.pathname = `${cleanPath}/chat/completions`;
  return url.toString();
}

function plainText(content: Turn["content"]): string {
  if (typeof content === "string") return content;
  return content
    .map((block) => {
      if (block.type === "text") return block.text;
      if (block.type === "document") {
        throw new AiError(
          "unsupported",
          "Reading a LinkedIn PDF needs an Anthropic (Claude) key. With other providers, paste your skills from LinkedIn instead.",
          422,
        );
      }
      return "";
    })
    .join("\n\n");
}

function jsonFrom(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function openAiStructured<Schema extends z.ZodType>(
  visitor: AiSettings,
  opts: { system: string; messages: Turn[]; schema: Schema; timeoutMs?: number },
): Promise<z.infer<Schema>> {
  if (!visitor.model) throw new AiError("auth", "Add the model name for your OpenAI-compatible provider.", 400);
  const url = chatUrl(visitor.baseUrl);
  const jsonSchema = z.toJSONSchema(opts.schema, { io: "input", unrepresentable: "any" });
  const messages = [
    {
      role: "system",
      content: `${opts.system}\n\nReply with only one JSON object (no other text) that matches this JSON schema:\n${JSON.stringify(jsonSchema)}`,
    },
    ...opts.messages.map((m) => ({ role: m.role, content: plainText(m.content) })),
  ];
  // Providers differ in what they support: try a strict schema, then plain JSON mode, then nothing.
  const formats: (object | null)[] = [
    { type: "json_schema", json_schema: { name: "lumen_output", schema: jsonSchema, strict: false } },
    { type: "json_object" },
    null,
  ];
  const host = new URL(url).host;

  for (let i = 0; i < formats.length; i++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${visitor.key}` },
        body: JSON.stringify({ model: visitor.model, messages, ...(formats[i] ? { response_format: formats[i] } : {}) }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
      });
    } catch {
      throw new AiError("overloaded", `Couldn't reach ${host}. Check the base URL and try again.`, 503);
    }
    if (res.status === 400 && i < formats.length - 1) continue; // Try a simpler format.
    if (res.status === 401 || res.status === 403) {
      throw new AiError("auth", "Your API key was rejected. Check it and connect again.", 503);
    }
    if (res.status === 404) {
      throw new AiError("unknown", "That model or base URL wasn't found. Check both and connect again.", 502);
    }
    if (res.status === 429) throw new AiError("rate_limit", "Your AI provider says you're over its limit. Wait a moment and try again.", 429);
    if (!res.ok) {
      console.error(`[ai] provider error ${res.status}`);
      throw new AiError("overloaded", "Your AI provider is having trouble right now. Please try again.", 502);
    }
    const data = (await res.json().catch(() => null)) as {
      choices?: { message?: { content?: string | null }; finish_reason?: string }[];
    } | null;
    const choice = data?.choices?.[0];
    if (choice?.finish_reason === "length") {
      throw new AiError("bad_output", "The AI's answer came back incomplete. Please try again.", 502);
    }
    const parsed = opts.schema.safeParse(jsonFrom(choice?.message?.content ?? ""));
    if (!parsed.success) {
      throw new AiError("bad_output", "The AI's answer wasn't in the right shape. Try again, or try a more capable model.", 502);
    }
    return parsed.data as z.infer<Schema>;
  }
  throw new AiError("unknown", "The AI request failed. Please try again.", 502);
}
