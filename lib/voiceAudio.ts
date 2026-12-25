// Shared by the server voice (lib/tts.ts) and the in-browser voice (lib/kokoro.worker.ts), so
// both use the same model, voice settings and pause handling. No Node or browser APIs here.

export const KOKORO_MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** The 8-bit model (about 88 MB). */
export const KOKORO_DTYPE = "q8";
export const DEFAULT_VOICE = "af_heart";
export const DEFAULT_SPEED = 1.15;

// The voice model pads every clip with about 0.3 s of silence before and
// 0.45 s after, and pauses about 0.35 s at commas. Played back to back that
// makes the coach sound hesitant, so the silences are shortened here.
// Bump when the trimming below changes, so cached clips are regenerated.
export const TRIM_VERSION = 4;
const QUIET = 0.012; // below this level counts as silence
const LEAD_MS = 5;
// Kept short: the player also starts each sentence slightly early (see hooks/useSpeech.ts).
const TAIL_AFTER_SENTENCE_MS = 20;
const TAIL_MID_SENTENCE_MS = 20;
// Comma pauses inside a clip are capped here; matches CLAUSE_PAUSE_S in hooks/useSpeech.ts.
const MAX_INNER_PAUSE_MS = 240;

export function tighten(samples: Float32Array, sampleRate: number, endsSentence: boolean): Float32Array {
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
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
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

/** Kokoro output for one piece of text, trimmed and encoded as WAV. */
export function toWav(samples: Float32Array, sampleRate: number, text: string): ArrayBuffer {
  const endsSentence = /[.!?]["')\]]*$/.test(text.trim());
  return encodeWav(tighten(samples, sampleRate, endsSentence), sampleRate);
}
