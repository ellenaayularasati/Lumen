/// <reference lib="webworker" />
// The coach's natural voice, run in the visitor's browser when the server's voice is off (as on
// Vercel). Same model, voice, speed and pause handling as lib/tts.ts. Runs in a Web Worker so
// generating speech never blocks the page. Only model files are downloaded (from Hugging Face);
// the text being spoken never leaves the browser.

import { KokoroTTS } from "kokoro-js";
import { KOKORO_DTYPE, KOKORO_MODEL_ID, toWav } from "./voiceAudio";

type Voice = NonNullable<Parameters<KokoroTTS["generate"]>[1]>["voice"];
type Incoming =
  | { type: "load" }
  | { type: "speak"; id: number; text: string; voice: string; speed: number }
  | { type: "cancel"; ids: number[] };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let loading: Promise<KokoroTTS> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const cancelled = new Set<number>();

function load() {
  if (!loading) {
    loading = KokoroTTS.from_pretrained(KOKORO_MODEL_ID, { dtype: KOKORO_DTYPE, device: "wasm" });
    loading.then(
      () => scope.postMessage({ type: "ready" }),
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
    void load().catch(() => undefined);
  } else if (message.type === "cancel") {
    message.ids.forEach((id) => cancelled.add(id));
  } else if (message.type === "speak") {
    // One at a time, in order, like the server.
    queue = queue.then(async () => {
      const { id, text, voice, speed } = message;
      if (cancelled.delete(id)) return scope.postMessage({ type: "audio", id, error: "cancelled" });
      try {
        const tts = await load();
        const audio = await tts.generate(text, { voice: voice as Voice, speed });
        const wav = toWav(audio.audio as Float32Array, audio.sampling_rate, text);
        scope.postMessage({ type: "audio", id, wav }, [wav]);
      } catch (error) {
        scope.postMessage({ type: "audio", id, error: error instanceof Error ? error.message : "failed" });
      }
    });
  }
};
