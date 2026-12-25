/// <reference lib="webworker" />
// The coach's natural voice, run in the visitor's browser when the server's voice is off (as on
// Vercel). Same model, voice, speed and pause handling as lib/tts.ts. Runs in a Web Worker so
// generating speech never blocks the page. Only model files are downloaded (from Hugging Face,
// and the speech runtime from jsDelivr); the text being spoken never leaves the browser.

import { env as hfEnv } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import { KOKORO_DTYPE, KOKORO_MODEL_ID, toWav } from "./voiceAudio";

type Voice = NonNullable<Parameters<KokoroTTS["generate"]>[1]>["voice"];
type Incoming =
  | { type: "load"; voice: string; speed: number }
  | { type: "speak"; id: number; text: string; voice: string; speed: number }
  | { type: "cancel"; ids: number[] };
type Progress = { status?: string; file?: string; loaded?: number; total?: number };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let loading: Promise<KokoroTTS> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const cancelled = new Set<number>();

// Download progress across the model files, by bytes.
const files = new Map<string, { loaded: number; total: number }>();
let lastSent = 0;
function onProgress(p: Progress) {
  if (!p.file || !p.total) return;
  if (p.status === "progress" || p.status === "done") {
    files.set(p.file, { loaded: p.status === "done" ? p.total : (p.loaded ?? 0), total: p.total });
    let loaded = 0;
    let total = 0;
    for (const f of files.values()) {
      loaded += f.loaded;
      total += f.total;
    }
    const now = Date.now();
    if (now - lastSent > 150 || loaded >= total) {
      lastSent = now;
      scope.postMessage({ type: "progress", loaded, total });
    }
  }
}

function load(voice: string, speed: number) {
  if (!loading) {
    loading = (async () => {
      const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
        dtype: KOKORO_DTYPE,
        device: "wasm",
        progress_callback: onProgress,
      });
      scope.postMessage({ type: "warming" });
      // One short line first: fetches the voice file and warms up the engine, so the first real
      // reply isn't the slowest one.
      await tts.generate("Hi.", { voice: voice as Voice, speed });
      return tts;
    })();
    loading.then(
      () =>
        scope.postMessage({
          type: "ready",
          threads: (hfEnv.backends.onnx as { wasm?: { numThreads?: number } }).wasm?.numThreads,
          isolated: scope.crossOriginIsolated,
        }),
      (error: unknown) => {
        loading = null;
        scope.postMessage({ type: "failed", message: error instanceof Error ? error.message : String(error) });
      },
    );
  }
  return loading;
}

scope.onmessage = (event: MessageEvent<Incoming>) => {
  const message = event.data;
  if (message.type === "load") {
    void load(message.voice, message.speed).catch(() => undefined);
  } else if (message.type === "cancel") {
    message.ids.forEach((id) => cancelled.add(id));
  } else if (message.type === "speak") {
    // One at a time, in order, like the server.
    queue = queue.then(async () => {
      const { id, text, voice, speed } = message;
      if (cancelled.delete(id)) return scope.postMessage({ type: "audio", id, error: "cancelled" });
      try {
        const tts = await load(voice, speed);
        const audio = await tts.generate(text, { voice: voice as Voice, speed });
        const wav = toWav(audio.audio as Float32Array, audio.sampling_rate, text);
        scope.postMessage({ type: "audio", id, wav }, [wav]);
      } catch (error) {
        scope.postMessage({ type: "audio", id, error: error instanceof Error ? error.message : "failed" });
      }
    });
  }
};
