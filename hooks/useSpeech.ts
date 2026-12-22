"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INTRO_LINES } from "@/lib/intro";
import { speechChunks } from "@/lib/speechChunks";

// The coach's voice. Replies are spoken by a natural-sounding voice model that
// runs on this computer (see lib/tts.ts and /api/speak). If that isn't
// available, the browser's built-in voice is used instead.

// ---------- Shared audio player ----------

const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let player: HTMLAudioElement | null = null;

function getPlayer() {
  if (!player && typeof window !== "undefined") player = new Audio();
  return player;
}

/**
 * Call from a click handler before the conversation starts. Browsers only let
 * a page play sound after the person has interacted with it; this "unlocks"
 * the player and starts loading the voice so the first reply isn't delayed.
 */
// Web Audio lets sentences be scheduled back to back with a slight overlap, so
// there's no gap while one clip ends and the next loads.
let context: AudioContext | null = null;
function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  return context;
}

/** Pause where a long sentence was split mid-way (at a comma, semicolon or dash). */
const CLAUSE_PAUSE_S = 0.22;
/** Breathing pause after a full stop, question mark or exclamation mark. */
const SENTENCE_PAUSE_S = 0.38;
/** Short interjections like "Nice." or "Got it." get a lighter pause, growing with length. */
const SHORT_PAUSE_S = 0.14;
const PAUSE_PER_WORD_S = 0.04;
const endsSentence = (piece: string) => /[.!?]["')\]]*$/.test(piece.trim());
const pauseAfter = (piece: string) => {
  const words = piece.trim().split(/\s+/).length;
  return Math.min(SENTENCE_PAUSE_S, SHORT_PAUSE_S + (words - 1) * PAUSE_PER_WORD_S);
};

export function primeVoice() {
  void getContext()?.resume().catch(() => undefined);
  const audio = getPlayer();
  if (audio) {
    audio.src = SILENCE;
    audio.play().catch(() => undefined);
  }
  fetch("/api/speak").catch(() => undefined);
}

// ---------- Built-in voice fallback ----------

const PREFERRED_VOICES = ["Ava", "Zoe", "Allison", "Samantha", "Susan", "Joelle", "Karen", "Moira", "Tessa", "Google US English"];
// Male and novelty voices that must never be used for the coach.
const EXCLUDED_VOICES =
  /albert|aman|bad news|bahh|bells|boing|bubbles|cellos|daniel|wobble|eddy|fred|good news|grandpa|jester|junior|organ|superstar|ralph|reed|rishi|rocko|trinoids|whisper|zarvox|alex|tom|aaron|arthur|gordon|oliver|lee|google uk english male/i;

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith("en") && !EXCLUDED_VOICES.test(v.name));
  // Chrome's online "Google" voices pause between sentences and can stall, so
  // prefer a voice installed on the computer.
  const installed = candidates.filter((v) => v.localService);
  const english = installed.length > 0 ? installed : candidates;
  if (english.length === 0) return null;
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    const idx = PREFERRED_VOICES.findIndex((name) => v.name.includes(name));
    if (idx >= 0) s += 20 - idx;
    if (/premium|enhanced|natural/i.test(v.name)) s += 30;
    if (v.lang === "en-US") s += 3;
    return s;
  };
  return [...english].sort((a, b) => score(b) - score(a))[0];
}

const FIRST_AUDIO_TIMEOUT_MS = 9000;

export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMutedState] = useState(false);
  const mutedRef = useRef(false);
  const runId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const endPlayback = useRef<(() => void) | null>(null);
  const scheduled = useRef<AudioBufferSourceNode[]>([]);

  const halt = useCallback(() => {
    runId.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    for (const source of scheduled.current) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    scheduled.current = [];
    const audio = getPlayer();
    if (audio) audio.pause();
    endPlayback.current?.();
    endPlayback.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  useEffect(() => halt, [halt]);

  const stop = useCallback(() => {
    halt();
    setSpeaking(false);
  }, [halt]);

  /** Plays one audio clip; resolves when it ends or playback is halted. */
  const playClip = useCallback(
    (url: string) =>
      new Promise<void>((resolve, reject) => {
        const audio = getPlayer();
        if (!audio) return reject(new Error("no audio"));
        const finish = () => {
          audio.onended = null;
          audio.onerror = null;
          endPlayback.current = null;
          resolve();
        };
        endPlayback.current = finish;
        audio.onended = finish;
        audio.onerror = () => {
          audio.onended = null;
          audio.onerror = null;
          endPlayback.current = null;
          reject(new Error("playback failed"));
        };
        audio.src = url;
        audio.play().catch(() => {
          endPlayback.current = null;
          reject(new Error("playback blocked"));
        });
      }),
    [],
  );

  /** Fallback: the browser's own voice. */
  const speakBuiltIn = useCallback(async (text: string, id: number, onDone?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeaking(false);
      onDone?.();
      return;
    }
    const synth = window.speechSynthesis;
    // Chrome lists its online voices first and the computer's own a moment later.
    for (let i = 0; i < 30 && !synth.getVoices().some((v) => v.localService); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (id !== runId.current) return;
    const voice = pickVoice(synth.getVoices());
    const done = () => {
      if (id !== runId.current) return;
      clearTimeout(stallTimer);
      runId.current++;
      setSpeaking(false);
      onDone?.();
    };
    // If the browser's speech engine stalls, don't stay stuck on "Speaking".
    const stallTimer = setTimeout(() => {
      if (id !== runId.current) return;
      synth.cancel();
      done();
    }, 6000 + text.length * 110);
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-US";
    utterance.rate = 1.15;
    utterance.onend = done;
    utterance.onerror = done;
    synth.speak(utterance);
  }, []);

  /** Speaks `text`; `onDone` runs when it finishes, is skipped (muted), or fails — not when stopped. */
  const speak = useCallback(
    async (text: string, onDone?: () => void) => {
      halt();
      if (mutedRef.current || !text.trim()) {
        setSpeaking(false);
        onDone?.();
        return;
      }
      const id = runId.current;
      const controller = new AbortController();
      abortRef.current = controller;
      setSpeaking(true);

      // Ask for every piece up front; the server works through them in
      // order, so later sentences are usually ready before they are needed.
      const pieces = speechChunks(text);
      const clips = pieces.map((sentence) =>
        fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: sentence }),
          signal: controller.signal,
        }).then(async (response) => {
          if (!response.ok) throw new Error("voice unavailable");
          return response.arrayBuffer();
        }),
      );
      clips.forEach((clip) => clip.catch(() => undefined));
      const next = (i: number) =>
        i === 0
          ? Promise.race([
              clips[0],
              new Promise<never>((_, reject) => setTimeout(() => reject(new Error("slow")), FIRST_AUDIO_TIMEOUT_MS)),
            ])
          : clips[i];

      let played = 0;
      const ctx = getContext();
      // Unlocking happens on the click that started the conversation, but it finishes a moment later.
      if (ctx && ctx.state !== "running") {
        await Promise.race([ctx.resume().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 300))]);
        if (id !== runId.current) return;
      }
      try {
        if (ctx && ctx.state === "running") {
          // Pause briefly after each full sentence; join mid-sentence pieces seamlessly.
          let endsAt = 0;
          let gap = 0;
          let lastEnded: Promise<void> = Promise.resolve();
          for (let i = 0; i < clips.length; i++) {
            const buffer = await ctx.decodeAudioData((await next(i)).slice(0));
            if (id !== runId.current) return;
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            const startAt = Math.max(ctx.currentTime + 0.02, endsAt + gap);
            source.start(startAt);
            endsAt = startAt + buffer.duration;
            gap = endsSentence(pieces[i]) ? pauseAfter(pieces[i]) : CLAUSE_PAUSE_S;
            scheduled.current.push(source);
            lastEnded = new Promise<void>((resolve) => {
              source.onended = () => resolve();
            });
            played++;
          }
          await lastEnded;
          scheduled.current = [];
        } else {
          // Older path: one audio element, clip after clip.
          for (let i = 0; i < clips.length; i++) {
            const url = URL.createObjectURL(new Blob([await next(i)], { type: "audio/wav" }));
            if (id !== runId.current) {
              URL.revokeObjectURL(url);
              return;
            }
            await playClip(url);
            URL.revokeObjectURL(url);
            if (id !== runId.current) return;
            played++;
            if (i < clips.length - 1) {
              const pause = endsSentence(pieces[i]) ? pauseAfter(pieces[i]) : CLAUSE_PAUSE_S;
              await new Promise((resolve) => setTimeout(resolve, pause * 1000));
              if (id !== runId.current) return;
            }
          }
        }
      } catch {
        if (id !== runId.current) return;
        controller.abort();
        if (played === 0) {
          // The natural voice isn't available (yet): use the built-in one for this reply.
          void speakBuiltIn(text, id, onDone);
          return;
        }
      }
      if (id !== runId.current) return;
      runId.current++;
      setSpeaking(false);
      onDone?.();
    },
    [halt, playClip, speakBuiltIn],
  );

  const setMuted = useCallback(
    (value: boolean) => {
      mutedRef.current = value;
      setMutedState(value);
      if (value) stop();
    },
    [stop],
  );

  return { speaking, muted, setMuted, speak, stop };
}

// ---------- Welcome intro voice ----------


export type SayResult = "played" | "blocked" | "unavailable" | "stopped";

/**
 * Speaks the fixed welcome lines. Clips are requested as soon as the page loads; a
 * line plays in the natural voice if it's ready in time, otherwise in the browser's
 * voice, so the animation never waits long. Browsers block sound until the person has
 * clicked something, which is reported as "blocked".
 */
export function useIntroVoice() {
  const clips = useRef<Promise<string>[]>([]);
  const urls = useRef<string[]>([]);
  const run = useRef(0);
  const finish = useRef<(() => void) | null>(null);

  useEffect(() => {
    clips.current = INTRO_LINES.map((text) =>
      fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      }).then(async (response) => {
        if (!response.ok) throw new Error("voice unavailable");
        const url = URL.createObjectURL(await response.blob());
        urls.current.push(url);
        return url;
      }),
    );
    clips.current.forEach((c) => c.catch(() => undefined));
    return () => {
      run.current++;
      finish.current?.();
      getPlayer()?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      urls.current = [];
    };
  }, []);

  const stop = useCallback(() => {
    run.current++;
    finish.current?.();
    finish.current = null;
    getPlayer()?.pause();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const say = useCallback(async (index: number, waitMs: number): Promise<SayResult> => {
    const id = ++run.current;
    const url = await Promise.race([
      clips.current[index] ?? Promise.reject(new Error("none")),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs)),
    ]).catch(() => null);
    if (id !== run.current) return "stopped";

    return new Promise<SayResult>((resolve) => {
      const done = (result: SayResult) => {
        finish.current = null;
        resolve(result);
      };
      finish.current = () => done("stopped");

      if (url) {
        const audio = getPlayer();
        if (!audio) return done("unavailable");
        audio.onended = () => done("played");
        audio.onerror = () => done("unavailable");
        audio.src = url;
        audio.play().catch((e: unknown) => done(e instanceof DOMException && e.name === "NotAllowedError" ? "blocked" : "unavailable"));
        return;
      }

      // Natural voice not ready yet: use the browser's own voice for this line.
      if (!("speechSynthesis" in window)) return done("unavailable");
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(INTRO_LINES[index]);
      const voice = pickVoice(synth.getVoices());
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "en-US";
      utterance.rate = 1.1;
      utterance.onend = () => done("played");
      utterance.onerror = (e) => done(e.error === "not-allowed" ? "blocked" : "unavailable");
      synth.speak(utterance);
    });
  }, []);

  return useMemo(() => ({ say, stop }), [say, stop]);
}
