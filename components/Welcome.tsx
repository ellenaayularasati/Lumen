"use client";

import { useEffect, useRef, useState } from "react";
import { useIntroVoice } from "@/hooks/useSpeech";
import { INTRO_LINES } from "@/lib/intro";
import { AuraOrb } from "./Aura";

export function Welcome({
  onStart,
  onSample,
  onOpenPlan,
  openError,
}: {
  onStart: () => void;
  onSample: () => void;
  onOpenPlan: (file: File) => void;
  openError: string | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { phase, blocked, replay } = useIntro();
  const done = phase === "done";

  return (
    // Exactly one screen tall: everything shrinks to fit rather than scrolling.
    <main className="mx-auto flex h-dvh w-full max-w-[460px] flex-col items-center overflow-hidden px-7 pb-[max(1rem,2.5vh)] pt-[max(1rem,4vh)] text-center">
      <p className={`intro-fade text-[13px] text-ink-soft ${done ? "is-in" : ""}`}>
        <span className="font-semibold uppercase tracking-[0.22em]">Lumen</span>{" "}
        <span className="font-medium tracking-[0.02em]">By Ellena Ayu Larasati</span>
      </p>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[clamp(0.75rem,4vh,2.5rem)] py-[2vh]">
        {/* The orb arrives first and "speaks" while it says hello. */}
        <AuraOrb state={phase === "hello" ? "speaking" : "idle"} className="intro-orb welcome-orb" />
        <div>
          <p
            className={`intro-hello font-serif text-[clamp(24px,4vh,34px)] leading-tight tracking-[-0.02em] ${phase !== "orb" ? "is-in" : ""} ${
              done ? "is-settled" : ""
            }`}
            aria-hidden={phase === "orb"}
          >
            {INTRO_LINES[0].replace("'", "’")}
          </p>
          <h1
            className={`intro-fade mt-[1.2vh] font-serif text-[clamp(24px,4.6vh,42px)] leading-[1.1] tracking-[-0.02em] ${done ? "is-in" : ""}`}
          >
            {INTRO_LINES[1].replace("'", "’")}
          </h1>
          {blocked && done && (
            <button className="btn-quiet mx-auto mt-3 !min-h-9 !px-3 !text-[13.5px] text-ink-soft" onClick={replay}>
              <span aria-hidden="true">🔊</span> Hear Lumen
            </button>
          )}
          <p
            className={`intro-fade intro-delay-1 mx-auto mt-[2vh] max-w-[340px] [@media(max-height:640px)]:hidden text-[clamp(15px,2.1vh,17px)] leading-relaxed text-ink-soft ${done ? "is-in" : ""}`}
          >
            A short conversation about what you enjoy and the life you want. Then a map of careers worth exploring.
          </p>
        </div>
      </div>

      <div
        className={`intro-fade intro-delay-2 flex w-full shrink-0 flex-col items-center gap-[clamp(0.25rem,1vh,0.75rem)] ${done ? "is-in" : "pointer-events-none"}`}
        aria-hidden={!done}
      >
        <button className="btn-primary w-full" onClick={onStart}>
          Let&rsquo;s go
        </button>
        {/* Side by side so both always fit on screen. */}
        <div className="flex w-full items-center justify-center gap-1">
          <button className="btn-quiet flex-1 whitespace-nowrap !px-2 !text-[clamp(13px,3.6vw,15px)] text-ink-soft" onClick={onSample}>
            See a sample first
          </button>
          <span aria-hidden="true" className="h-4 w-px bg-ink/15" />
          <button className="btn-quiet flex-1 whitespace-nowrap !px-2 !text-[clamp(13px,3.6vw,15px)] text-ink-soft" onClick={() => fileRef.current?.click()}>
            Continue a saved plan
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onOpenPlan(file);
          }}
        />
        {openError && (
          <p role="alert" className="text-[13.5px] text-[#6d1c3a]">
            {openError}
          </p>
        )}
        <p className="max-w-[360px] text-[12px] leading-snug text-ink-soft">
          About 7 minutes. Speak or type, your choice. This is for exploration, not a diagnosis or an assessment.
        </p>
      </div>
    </main>
  );
}

type Phase = "orb" | "hello" | "done";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Plays each time the welcome screen appears: the orb arrives and says "Hi, I'm Lumen",
 * then the rest of the page fades in as it says the tagline. Any click or key press
 * skips ahead and stops the voice. If the browser blocks sound (nothing clicked yet on
 * this page), the intro runs silently and offers a button to hear it.
 * Reduced-motion users see the finished page straight away, without voice.
 */
function useIntro() {
  const [phase, setPhase] = useState<Phase>("orb");
  const [blocked, setBlocked] = useState(false);
  const [run, setRun] = useState(0);
  const voice = useIntroVoice();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }
    let cancelled = false;
    setPhase("orb");
    setBlocked(false);

    const skip = () => {
      cancelled = true;
      voice.stop();
      setPhase("done");
    };

    (async () => {
      await wait(900);
      if (cancelled) return;
      setPhase("hello");
      // Hold the greeting for at least 1.6 s, and at most 3.5 s even if the voice is slow.
      const [greeting] = await Promise.all([Promise.race([voice.say(0, 700), wait(3500).then(() => "slow" as const)]), wait(1600)]);
      if (cancelled) return;
      setPhase("done");
      if (greeting === "blocked") {
        setBlocked(true);
        return;
      }
      if (greeting === "played") await voice.say(1, 1500);
    })();

    // Listen from the next tick so the click that started a replay doesn't skip it.
    const listen = window.setTimeout(() => {
      window.addEventListener("pointerdown", skip, { once: true });
      window.addEventListener("keydown", skip, { once: true });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(listen);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      voice.stop();
    };
  }, [run, voice]);

  return { phase, blocked, replay: () => setRun((n) => n + 1) };
}
