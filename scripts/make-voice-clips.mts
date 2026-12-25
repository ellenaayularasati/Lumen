// Renders the fixed opening lines (welcome greeting and the coach's first question) with the same
// Kokoro model, voice, speed and pause trimming as the server, into public/voice/. A hosted
// deployment plays these instantly, so the greeting is the natural voice from the first second.
// Run after changing those lines or the voice settings:  node scripts/make-voice-clips.mts
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KokoroTTS } from "kokoro-js";
import { INTRO_LINES } from "../lib/intro.ts";
import { FIRST_QUESTION } from "../lib/prompts.ts";
import { speechChunks } from "../lib/speechChunks.ts";
import { DEFAULT_SPEED, DEFAULT_VOICE, KOKORO_DTYPE, KOKORO_MODEL_ID, toWav, TRIM_VERSION } from "../lib/voiceAudio.ts";

const OUT = path.join(process.cwd(), "public", "voice");
const texts = [...new Set([...INTRO_LINES, ...speechChunks(FIRST_QUESTION)])];

mkdirSync(OUT, { recursive: true });
for (const file of readdirSync(OUT)) if (file.endsWith(".wav")) rmSync(path.join(OUT, file));

const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, { dtype: KOKORO_DTYPE, device: "cpu" });
const clips: Record<string, string> = {};
for (const text of texts) {
  const audio = await tts.generate(text, { voice: DEFAULT_VOICE, speed: DEFAULT_SPEED });
  const wav = toWav(audio.audio as Float32Array, audio.sampling_rate, text);
  const name = `${createHash("sha1").update(`${DEFAULT_VOICE}|${DEFAULT_SPEED}|${TRIM_VERSION}|${text}`).digest("hex").slice(0, 12)}.wav`;
  writeFileSync(path.join(OUT, name), Buffer.from(wav));
  clips[text] = name;
  console.log(`${name}  ${(wav.byteLength / 1024).toFixed(0)} KB  ${JSON.stringify(text)}`);
}
writeFileSync(
  path.join(OUT, "manifest.json"),
  JSON.stringify({ voice: DEFAULT_VOICE, speed: DEFAULT_SPEED, trim: TRIM_VERSION, clips }, null, 2) + "\n",
);
