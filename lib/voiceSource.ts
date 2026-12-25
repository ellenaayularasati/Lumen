"use client";

import { DEFAULT_SPEED, DEFAULT_VOICE } from "./voiceAudio";

// Where the coach's natural voice comes from:
// - "server": this computer runs Kokoro (/api/speak). Local use, unchanged.
// - "browser": the server's voice is off (a hosted deployment), so Kokoro runs in a Web Worker in
//   this browser with the same model, voice, speed and pause handling. Desktop only.
// - "none": neither; the browser's built-in voice is used.
// Until the in-browser voice has loaded, or if it fails, clips reject and the caller falls back to
// the built-in voice.

type Mode = "server" | "browser" | "none";
type Pending = { resolve: (wav: ArrayBuffer) => void; reject: (error: Error) => void };

let mode: Promise<Mode> | null = null;
let worker: Worker | null = null;
let browserReady = false;
let browserFailed = false;
let settings = { voice: DEFAULT_VOICE, speed: DEFAULT_SPEED };
let nextId = 1;
const pending = new Map<number, Pending>();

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

function failAll(message: string) {
  browserFailed = true;
  browserReady = false;
  for (const p of pending.values()) p.reject(new Error(message));
  pending.clear();
}

function startWorker() {
  if (worker || browserFailed) return;
  try {
    worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" });
  } catch {
    failAll("worker unavailable");
    return;
  }
  worker.onmessage = (event: MessageEvent) => {
    const data = event.data as
      | { type: "ready" }
      | { type: "failed"; message: string }
      | { type: "audio"; id: number; wav?: ArrayBuffer; error?: string };
    if (data.type === "ready") browserReady = true;
    else if (data.type === "failed") failAll(data.message);
    else if (data.type === "audio") {
      const p = pending.get(data.id);
      if (!p) return;
      pending.delete(data.id);
      if (data.wav) p.resolve(data.wav);
      else p.reject(new Error(data.error ?? "failed"));
    }
  };
  worker.onerror = () => failAll("worker error");
  worker.postMessage({ type: "load" });
}

function getMode(): Promise<Mode> {
  if (!mode) {
    mode = fetch("/api/speak")
      .then((r) => r.json())
      .then((status: { off?: boolean; voice?: string; speed?: number }) => {
        if (!status?.off) return "server" as const;
        if (!desktopCapable()) return "none" as const;
        settings = { voice: status.voice || DEFAULT_VOICE, speed: Number(status.speed) || DEFAULT_SPEED };
        startWorker();
        return "browser" as const;
      })
      .catch(() => "server" as const);
  }
  return mode;
}

/** Starts getting the natural voice ready (checks the server, or begins loading the in-browser model). */
export function startVoice() {
  void getMode();
}

/** Natural-voice audio (WAV) for one short piece of text. Rejects if it isn't available right now. */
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
  if (current === "none" || !worker || browserFailed) throw new Error("voice unavailable");
  // Still downloading the model: use the built-in voice for now rather than making them wait.
  if (!browserReady) throw new Error("voice loading");
  if (signal?.aborted) throw new Error("aborted");
  const id = nextId++;
  return new Promise<ArrayBuffer>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker!.postMessage({ type: "speak", id, text, voice: settings.voice, speed: settings.speed });
    signal?.addEventListener(
      "abort",
      () => {
        if (!pending.has(id)) return;
        pending.delete(id);
        worker?.postMessage({ type: "cancel", ids: [id] });
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}
