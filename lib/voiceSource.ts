"use client";

import { DEFAULT_SPEED, DEFAULT_VOICE, TRIM_VERSION } from "./voiceAudio";

// Where the coach's natural (Kokoro) voice comes from:
// - "server": this computer runs Kokoro (/api/speak). Local use, unchanged.
// - "browser": the server's voice is off (a hosted deployment), so Kokoro runs in a Web Worker in
//   this browser with the same model, voice, speed and pause handling. Desktop only.
// - "none": a phone or tablet, or a browser that can't run it: the built-in voice is used, except
//   for the fixed opening lines, which are pre-made Kokoro clips (public/voice).
// In "browser" mode replies wait for the model rather than falling back; the built-in voice is only
// used if loading or speaking actually fails.

type Mode = "server" | "browser" | "none";
export type VoiceState =
  | { status: "checking" }
  | { status: "server" }
  | { status: "loading"; progress: number | null }
  | { status: "warming" }
  | { status: "ready"; threads: number | null }
  | { status: "failed"; reason: string }
  | { status: "unsupported" };

type Pending = { resolve: (wav: ArrayBuffer) => void; reject: (error: Error) => void };
type Manifest = { voice: string; speed: number; trim: number; clips: Record<string, string> };

/** A model download with no progress at all for this long counts as stalled (a slow one is fine). */
const STALL_MS = 30_000;
/** Warming up the engine after download: no progress events, so a plain limit. */
const WARM_LIMIT_MS = 60_000;
/** A hosted build: the voice runs in the browser (set in next.config.ts). */
const HOSTED = process.env.NEXT_PUBLIC_LUMEN_BROWSER_VOICE === "1";
/** Longest one piece may take once the model is ready, before it counts as stuck. */
const PIECE_LIMIT_MS = 45_000;

let mode: Promise<Mode> | null = null;
let currentMode: Mode | null = null;
let worker: Worker | null = null;
let settings = { voice: DEFAULT_VOICE, speed: DEFAULT_SPEED };
let nextId = 1;
const pending = new Map<number, Pending>();
let manifest: Promise<Manifest | null> | null = null;
let settingsReady: Promise<void> = Promise.resolve();

// ---------- Status, for the small "natural voice" note ----------

let state: VoiceState = { status: "checking" };
const listeners = new Set<() => void>();
function setState(next: VoiceState) {
  state = next;
  listeners.forEach((l) => l());
  readyWaiters.splice(0).forEach((w) => w());
}
export function subscribeVoice(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function getVoiceState() {
  return state;
}

// Resolves when the model is ready; rejects if it fails (including the load deadline below).
const readyWaiters: (() => void)[] = [];
function whenReady(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (signal?.aborted) return reject(new Error("aborted"));
      if (state.status === "ready") return resolve();
      if (state.status === "failed" || state.status === "unsupported") return reject(new Error("voice unavailable"));
      readyWaiters.push(check);
    };
    signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    check();
  });
}

// ---------- Choosing a mode ----------

/** Desktop browsers that can run the model. Phones and tablets keep the built-in voice. */
function desktopCapable() {
  if (typeof window === "undefined" || typeof Worker === "undefined" || typeof WebAssembly === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean }; deviceMemory?: number };
  if (nav.userAgentData?.mobile) return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent)) return false;
  if (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1) return false; // iPad in desktop mode
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 4) return false;
  return true;
}

function fail(reason: string) {
  setState({ status: "failed", reason });
  for (const p of pending.values()) p.reject(new Error(reason));
  pending.clear();
}

function startWorker() {
  if (worker) return;
  try {
    worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" });
  } catch {
    fail("This browser couldn't start the natural voice.");
    return;
  }
  setState({ status: "loading", progress: null });
  // Fail only if the download stops moving (or warming up hangs), not just because it's slow.
  let lastMove = Date.now();
  let warmingSince = 0;
  const watchdog = setInterval(() => {
    if (state.status === "ready" || state.status === "failed") return clearInterval(watchdog);
    if (state.status === "warming") {
      warmingSince ||= Date.now();
      if (Date.now() - warmingSince > WARM_LIMIT_MS) fail("The natural voice took too long to start.");
    } else if (Date.now() - lastMove > STALL_MS) {
      fail("The natural voice download stopped.");
    }
  }, 2000);
  worker.onmessage = (event: MessageEvent) => {
    const data = event.data as
      | { type: "progress"; loaded: number; total: number }
      | { type: "warming" }
      | { type: "ready"; threads?: number }
      | { type: "failed"; message: string }
      | { type: "audio"; id: number; wav?: ArrayBuffer; error?: string };
    if (data.type === "progress") {
      lastMove = Date.now();
      if (state.status === "loading") setState({ status: "loading", progress: data.total ? data.loaded / data.total : null });
    } else if (data.type === "warming") {
      setState({ status: "warming" });
    } else if (data.type === "ready") {
      setState({ status: "ready", threads: data.threads ?? null });
    } else if (data.type === "failed") {
      fail("The natural voice couldn't load.");
    } else if (data.type === "audio") {
      const p = pending.get(data.id);
      if (!p) return;
      pending.delete(data.id);
      if (data.wav) p.resolve(data.wav);
      else p.reject(new Error(data.error ?? "failed"));
    }
  };
  worker.onerror = () => fail("The natural voice stopped working.");
  worker.postMessage({ type: "load", voice: settings.voice, speed: settings.speed });
}

function getMode(): Promise<Mode> {
  if (!mode && HOSTED) {
    // Decided right away; the voice settings come from the server, and then the model starts.
    const m: Mode = desktopCapable() ? "browser" : "none";
    currentMode = m;
    setState(m === "browser" ? { status: "loading", progress: null } : { status: "unsupported" });
    mode = Promise.resolve(m);
    settingsReady = fetch("/api/speak")
      .then((r) => r.json())
      .then((status: { voice?: string; speed?: number }) => {
        settings = { voice: status.voice || DEFAULT_VOICE, speed: Number(status.speed) || DEFAULT_SPEED };
      })
      .catch(() => undefined)
      .then(() => {
        if (m === "browser") startWorker();
      });
  }
  if (!mode) {
    mode = fetch("/api/speak")
      .then((r) => r.json())
      .then((status: { off?: boolean; voice?: string; speed?: number }): Mode => {
        if (!status?.off) return "server";
        settings = { voice: status.voice || DEFAULT_VOICE, speed: Number(status.speed) || DEFAULT_SPEED };
        if (!desktopCapable()) return "none";
        return "browser";
      })
      .catch((): Mode => "server")
      .then((m) => {
        currentMode = m;
        if (m === "server") setState({ status: "server" });
        else if (m === "none") setState({ status: "unsupported" });
        else startWorker();
        return m;
      });
  }
  return mode;
}

/** Starts getting the natural voice ready (checks the server, or begins loading the in-browser model). */
export function startVoice() {
  void getMode();
}

// ---------- Pre-made clips for the fixed opening lines ----------

function staticClip(text: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  manifest ??= fetch("/voice/manifest.json")
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
    .catch(() => null);
  return manifest.then(async (m) => {
    if (!m || m.voice !== settings.voice || m.speed !== settings.speed || m.trim !== TRIM_VERSION) return null;
    const file = m.clips[text.trim()];
    if (!file) return null;
    const res = await fetch(`/voice/${file}`, { signal }).catch(() => null);
    return res?.ok ? res.arrayBuffer() : null;
  });
}

// ---------- Speaking ----------

/**
 * How long the player should wait for the first piece of a reply before using the built-in voice.
 * In the browser the model may still be loading, so it waits for it (the status note shows why).
 */
export function firstAudioWaitMs() {
  if (currentMode !== "browser") return 9000;
  // Not ready yet: wait as long as loading keeps moving; a stall or failure rejects the clip sooner.
  return state.status === "ready" ? PIECE_LIMIT_MS : 30 * 60_000;
}

/** Natural-voice audio (WAV) for one short piece of text. Rejects if it isn't available. */
export async function voiceClip(text: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const current = await getMode();
  if (current === "server") {
    const response = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
    if (!response.ok) throw new Error("voice unavailable");
    return response.arrayBuffer();
  }

  const premade = await staticClip(text, signal);
  if (premade) return premade;
  if (current === "none") throw new Error("voice unavailable");

  await settingsReady;
  await whenReady(signal);
  if (signal?.aborted) throw new Error("aborted");
  if (!worker) throw new Error("voice unavailable");
  const id = nextId++;
  // Pieces are made one at a time, so allow for the ones queued ahead of this one.
  const limit = PIECE_LIMIT_MS * (pending.size + 1);
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      worker?.postMessage({ type: "cancel", ids: [id] });
      reject(new Error("voice too slow"));
    }, limit);
    pending.set(id, {
      resolve: (wav) => {
        clearTimeout(timer);
        resolve(wav);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });
    worker!.postMessage({ type: "speak", id, text, voice: settings.voice, speed: settings.speed });
    signal?.addEventListener(
      "abort",
      () => {
        if (!pending.has(id)) return;
        clearTimeout(timer);
        pending.delete(id);
        worker?.postMessage({ type: "cancel", ids: [id] });
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}
