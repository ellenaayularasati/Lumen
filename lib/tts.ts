// Server-only. Kokoro is an open-source neural text-to-speech model that runs
// locally on this computer: no API key, and no text or audio leaves the machine.
// The model (about 90 MB) is downloaded once, the first time it is used.

import type { KokoroTTS } from "kokoro-js";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
// "af_heart" is a warm American English female voice. Others to try:
// af_bella, af_nicole, af_sarah, af_aoede, af_kore, af_nova, af_sky.
const VOICE = (process.env.COACH_VOICE || "af_heart") as Parameters<KokoroTTS["generate"]>[1] extends
  | { voice?: infer V }
  | undefined
  ? V
  : never;
const SPEED = Number(process.env.COACH_VOICE_SPEED) || 1.15;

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
      .then(({ KokoroTTS }) => KokoroTTS.from_pretrained(MODEL_ID, { dtype: "q8", device: "cpu" }))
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
  return { ready: state.ready, failed: DISABLED || state.failed };
}

// The voice model pads every clip with about 0.3 s of silence before and
// 0.45 s after, and pauses about 0.35 s at commas. Played back to back that
// makes the coach sound hesitant, so the silences are shortened here.
// Bump when the trimming below changes, so cached clips are regenerated.
const TRIM_VERSION = 4;
const QUIET = 0.012; // below this level counts as silence
const LEAD_MS = 5;
// Kept short: the player also starts each sentence slightly early (see hooks/useSpeech.ts).
const TAIL_AFTER_SENTENCE_MS = 20;
const TAIL_MID_SENTENCE_MS = 20;
// Comma pauses inside a clip are capped here; matches CLAUSE_PAUSE_S in hooks/useSpeech.ts.
const MAX_INNER_PAUSE_MS = 240;

function tighten(samples: Float32Array, sampleRate: number, endsSentence: boolean): Float32Array {
  const ms = (n: number) => Math.round((n / 1000) * sampleRate);
  let start = 0;
  let end = samples.length - 1;
  while (start < samples.length && Math.abs(samples[start]) < QUIET) start++;
  while (end > start && Math.abs(samples[end]) < QUIET) end--;
  if (start >= end) return samples;
  start = Math.max(0, start - ms(LEAD_MS));
  end = Math.min(samples.length - 1, end + ms(endsSentence ? TAIL_AFTER_SENTENCE_MS : TAIL_MID_SENTENCE_MS));

  // Shorten long pauses inside the clip by dropping the middle of each one.
  const maxPause = ms(MAX_INNER_PAUSE_MS);
  const out = new Float32Array(end - start + 1);
  let length = 0;
  let quietRun = 0;
  for (let i = start; i <= end; i++) {
    quietRun = Math.abs(samples[i]) < QUIET ? quietRun + 1 : 0;
    if (quietRun > maxPause) continue;
    out[length++] = samples[i];
  }
  return out.subarray(0, length);
}

/** Standard 16-bit WAV, which every browser can play. */
function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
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
    const endsSentence = /[.!?]["')\]]*$/.test(text.trim());
    const wav = encodeWav(tighten(audio.audio as Float32Array, audio.sampling_rate, endsSentence), audio.sampling_rate);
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
