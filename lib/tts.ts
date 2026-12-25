// Server-only. Kokoro is an open-source neural text-to-speech model that runs
// locally on this computer: no API key, and no text or audio leaves the machine.
// The model (about 90 MB) is downloaded once, the first time it is used.

import type { KokoroTTS } from "kokoro-js";
import { DEFAULT_SPEED, DEFAULT_VOICE, KOKORO_DTYPE, KOKORO_MODEL_ID as MODEL_ID, toWav, TRIM_VERSION } from "./voiceAudio";
// "af_heart" is a warm American English female voice. Others to try:
// af_bella, af_nicole, af_sarah, af_aoede, af_kore, af_nova, af_sky.
const VOICE = (process.env.COACH_VOICE || DEFAULT_VOICE) as Parameters<KokoroTTS["generate"]>[1] extends
  | { voice?: infer V }
  | undefined
  ? V
  : never;
const SPEED = Number(process.env.COACH_VOICE_SPEED) || DEFAULT_SPEED;

type State = { loading: Promise<KokoroTTS> | null; ready: boolean; failed: boolean; queue: Promise<unknown> };
// Kept on globalThis so the model survives hot reloads in development.
const g = globalThis as unknown as { __lumenTts?: State };
const state: State = (g.__lumenTts ??= { loading: null, ready: false, failed: false, queue: Promise.resolve() });

// On a hosted deployment the local model is too big to ship, so the browser's own voice is used.
const DISABLED = Boolean(process.env.VERCEL) && process.env.LUMEN_SERVER_VOICE !== "true";

export function loadVoice(): Promise<KokoroTTS> {
  if (DISABLED) {
    state.failed = true;
    return Promise.reject(new Error("The server voice is off on this deployment."));
  }
  if (!state.loading) {
    state.failed = false;
    state.loading = import("kokoro-js")
      .then(({ KokoroTTS }) => KokoroTTS.from_pretrained(MODEL_ID, { dtype: KOKORO_DTYPE, device: "cpu" }))
      .then((tts) => {
        state.ready = true;
        return tts;
      })
      .catch((error) => {
        console.error("[tts] could not load the voice model:", error instanceof Error ? error.message : error);
        state.loading = null;
        state.failed = true;
        throw error;
      });
  }
  return state.loading;
}

export function voiceStatus() {
  // Voice and speed let the in-browser voice match this one when the server's is off.
  // "off" means this server never runs the voice (a hosted deployment), so the browser can run it.
  return { ready: state.ready, failed: DISABLED || state.failed, off: DISABLED, voice: VOICE as string, speed: SPEED };
}

// Recently spoken phrases, so the fixed opening lines play instantly.
const cache: Map<string, ArrayBuffer> = ((g as { __lumenTtsCache?: Map<string, ArrayBuffer> }).__lumenTtsCache ??=
  new Map());
const CACHE_LIMIT = 60;

/** Turns one short piece of text into WAV audio. Requests are handled one at a time. */
export function synthesize(text: string): Promise<ArrayBuffer> {
  const key = `${TRIM_VERSION}:${text}`;
  const cached = cache.get(key);
  if (cached) return Promise.resolve(cached);
  const job = state.queue.then(async () => {
    const again = cache.get(key);
    if (again) return again;
    const tts = await loadVoice();
    const audio = await tts.generate(text, { voice: VOICE, speed: SPEED });
    const wav = toWav(audio.audio as Float32Array, audio.sampling_rate, text);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, wav);
    return wav;
  });
  state.queue = job.catch(() => undefined);
  return job;
}

/** Prepares fixed phrases ahead of time (for example the coach's opening). */
export function prepare(phrases: string[]) {
  for (const phrase of phrases) void synthesize(phrase).catch(() => undefined);
}
