"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDictation } from "@/hooks/useDictation";
import { useSpeech } from "@/hooks/useSpeech";
import type { Session } from "@/hooks/useSession";
import { FIRST_QUESTION, LINKEDIN_OPENING_NOTE, OPENING } from "@/lib/prompts";
import type { ChatMessage, CoachTurn } from "@/lib/schemas";
import { linkedinBackground } from "@/lib/linkedinImport";
import { AuraOrb, type OrbState } from "./Aura";
import { ArrowUpIcon, CloseIcon, ListIcon, MicIcon, StopIcon, VolumeIcon, VolumeOffIcon } from "./Icons";
import { Sheet } from "./Sheet";
import { TopicTracker } from "./TopicTracker";

type Props = {
  session: Session;
  update: (patch: Partial<Session> | ((s: Session) => Partial<Session>)) => void;
  onFinish: () => void;
  onReset: () => void;
};

export function Conversation({ session, update, onFinish, onReset }: Props) {
  const { messages, covered, currentTopic, readyForReview, startedAt } = session;

  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showMicConsent, setShowMicConsent] = useState(false);
  const [micConsented, setMicConsented] = useState(false);

  const inputRef = useRef("");
  inputRef.current = input;
  const dictationBase = useRef("");
  const voiceMode = useRef(false);
  const readyRef = useRef(readyForReview);
  readyRef.current = readyForReview;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const speech = useSpeech();
  const dictation = useDictation((heard) => {
    setInput(`${dictationBase.current} ${heard}`.trim());
  });

  const startListening = useCallback(() => {
    dictationBase.current = inputRef.current.trim();
    dictation.start();
  }, [dictation]);

  // After the coach finishes speaking, reopen the mic if the person chose to speak.
  const afterSpeak = useCallback(() => {
    if (voiceMode.current && !readyRef.current) startListening();
  }, [startListening]);

  // Begin the conversation: the coach speaks first.
  useEffect(() => {
    if (messages.length > 0) return;
    const opening = session.linkedin ? `${OPENING} ${LINKEDIN_OPENING_NOTE}` : OPENING;
    update({
      messages: [
        { role: "coach", text: opening },
        { role: "coach", text: FIRST_QUESTION },
      ],
      startedAt: Date.now(),
      currentTopic: "interests",
    });
    speech.speak(`${opening} ${FIRST_QUESTION}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open the server's connection to the AI while the coach speaks its first question.
  useEffect(() => {
    void fetch("/api/coach").catch(() => undefined);
  }, []);

  // Mic problems fall back to typing.
  useEffect(() => {
    if (dictation.error) {
      voiceMode.current = false;
      textareaRef.current?.focus();
    }
  }, [dictation.error]);

  // Grow the text box with its content.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, Math.round(window.innerHeight * 0.36))}px`;
  }, [input]);

  const requestTurn = useCallback(
    async (history: ChatMessage[]) => {
      setThinking(true);
      setError(null);
      try {
        const response = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history,
            covered: session.covered,
            elapsedSeconds: startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0,
            ...(session.linkedin ? { background: linkedinBackground(session.linkedin) } : {}),
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) {
          throw new Error(data?.error || "The coach couldn't reply. Please try again.");
        }
        const turn = data as CoachTurn;
        const ready = turn.status !== "interviewing";
        readyRef.current = ready;
        update({
          messages: [...history, { role: "coach", text: turn.reply }],
          covered: turn.covered_checkpoints,
          currentTopic: ready ? null : turn.next_checkpoint,
          readyForReview: ready,
        });
        setThinking(false);
        speech.speak(turn.reply, afterSpeak);
      } catch (e) {
        setThinking(false);
        setError(e instanceof Error ? e.message : "The coach couldn't reply. Please try again.");
      }
    },
    [afterSpeak, session.covered, speech, startedAt, update],
  );

  const send = useCallback(
    (override?: string) => {
      const text = (override ?? inputRef.current).trim();
      if (!text || thinking) return;
      dictation.stop();
      speech.stop();
      const history: ChatMessage[] = [...messages, { role: "user", text }];
      update({ messages: history });
      setInput("");
      void requestTurn(history);
    },
    [dictation, messages, requestTurn, speech, thinking, update],
  );

  const toggleMic = () => {
    if (dictation.listening) {
      voiceMode.current = false;
      dictation.stop();
      return;
    }
    if (!micConsented) {
      setShowMicConsent(true);
      return;
    }
    speech.stop();
    voiceMode.current = true;
    startListening();
  };

  const acceptMic = () => {
    setMicConsented(true);
    setShowMicConsent(false);
    speech.stop();
    voiceMode.current = true;
    startListening();
  };

  const confirmReset = () => {
    if (window.confirm("Start over? This clears the conversation.")) {
      speech.stop();
      dictation.stop();
      onReset();
    }
  };

  const finish = () => {
    speech.stop();
    dictation.stop();
    onFinish();
  };

  const lastCoachIndex = messages.findLastIndex((m) => m.role === "coach");

  // Fit the coach area to the screen: shrink the orb, spacing and text together instead of scrolling.
  const coachRef = useRef<HTMLElement>(null);
  const coachInnerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const box = coachRef.current;
      const inner = coachInnerRef.current;
      if (!box || !inner) return;
      let f = 1;
      box.style.setProperty("--fit", "1");
      for (let i = 0; i < 6; i++) {
        const need = inner.offsetHeight;
        const have = box.clientHeight;
        if (need <= have || f <= 0.5) break;
        f = Math.max(0.5, f * (have / need) * 0.98);
        box.style.setProperty("--fit", f.toFixed(3));
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [lastCoachIndex, messages.length, error, readyForReview, dictation.error]);
  const coachText = lastCoachIndex >= 0 ? messages[lastCoachIndex].text : "";
  const isOpening = messages.length === 2 && messages.every((m) => m.role === "coach");
  const waitingOnRetry = messages.length > 0 && messages[messages.length - 1].role === "user" && !thinking;
  const hasAnswered = messages.some((m) => m.role === "user");

  const orbState: OrbState = speech.speaking
    ? "speaking"
    : thinking
      ? "thinking"
      : dictation.listening
        ? "listening"
        : "idle";
  const statusWord = {
    speaking: "Speaking",
    thinking: "Thinking",
    listening: "Listening",
    idle: readyForReview ? "All set" : "Your turn",
  }[orbState];

  return (
    <main className="screen-enter mx-auto flex h-dvh w-full max-w-[520px] flex-col px-5 pb-5 pt-4 text-ink">
      {/* Top bar */}
      <header className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => speech.setMuted(!speech.muted)}
            aria-pressed={speech.muted}
            aria-label={speech.muted ? "Turn the coach's voice on" : "Mute the coach's voice"}
            title={speech.muted ? "Voice off" : "Voice on"}
            className="glass flex h-11 w-11 items-center justify-center rounded-full"
          >
            {speech.muted ? <VolumeOffIcon /> : <VolumeIcon />}
          </button>
          <button
            onClick={() => setShowTranscript(true)}
            aria-label="Show the conversation so far"
            title="Conversation so far"
            className="glass flex h-11 w-11 items-center justify-center rounded-full"
          >
            <ListIcon />
          </button>
        </div>
        <button
          onClick={confirmReset}
          aria-label="Start over"
          title="Start over"
          className="glass flex h-11 w-11 items-center justify-center rounded-full"
        >
          <CloseIcon />
        </button>
      </header>

      {/* Topics: each circle fills with its aura colour once explored; the ringed one is in progress. */}
      <div className="mt-5">
        <TopicTracker covered={covered} current={readyForReview ? null : currentTopic} />
      </div>

      {/* Coach */}
      {/* Shrinks to fit the screen (via --fit) rather than scrolling. */}
      {/* Not clipped, so the orb's glow stays a full circle. The three parts spread evenly down the space. */}
      <section ref={coachRef} className="-mx-5 flex min-h-0 flex-1 flex-col px-5 text-center">
        <div
          ref={coachInnerRef}
          className="flex min-h-full shrink-0 flex-col items-center justify-evenly gap-[calc(1.25rem*var(--fit,1))] py-[calc(1.5rem*var(--fit,1))]"
        >
        <button
          onClick={() => speech.speaking && speech.stop()}
          aria-label={speech.speaking ? "Stop the coach speaking" : "Coach"}
          className="rounded-full"
          tabIndex={speech.speaking ? 0 : -1}
        >
          <AuraOrb state={orbState} className="!w-[calc(min(46vw,190px)*var(--fit,1))]" />
        </button>

        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ink-soft" aria-live="polite">
          {statusWord}
          {orbState === "thinking" && (
            <span className="dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          )}
        </p>



        <div aria-live="polite" className="w-full">
          {isOpening && (
            <p className="fade-in mx-auto mb-[calc(1.25rem*var(--fit,1))] max-w-[400px] text-[calc(15px*max(var(--fit,1),0.87))] leading-relaxed text-ink-soft">
              {messages[0]?.role === "coach" ? messages[0].text : OPENING}
            </p>
          )}
          <p
            key={lastCoachIndex}
            className={`fade-in mx-auto max-w-[440px] font-serif leading-[1.25] tracking-[-0.01em] transition-opacity duration-500 ${
              coachText.length > 220 ? "text-[calc(21px*max(var(--fit,1),0.8))]" : "text-[calc(26px*max(var(--fit,1),0.72))]"
            } ${thinking ? "opacity-40" : "opacity-100"}`}
          >
            {coachText}
          </p>
        </div>
        </div>
      </section>

      {/* Errors */}
      {error && (
        <div role="alert" className="glass fade-in mb-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-[14px]">
          <span>{error}</span>
          {waitingOnRetry && (
            <button
              className="shrink-0 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white"
              onClick={() => void requestTurn(messages)}
            >
              Try again
            </button>
          )}
        </div>
      )}
      {dictation.error && (
        <p role="status" className="mb-3 text-center text-[13px] leading-relaxed text-ink-soft">
          {dictation.error === "denied"
            ? "The microphone is blocked for this page. You can keep going by typing, or allow the mic in your browser's site settings."
            : dictation.error === "unsupported"
              ? "This browser can't do voice input here. Type instead, or use macOS dictation (press Fn twice) in the box below."
              : "The microphone stopped unexpectedly. You can type instead, or tap the mic to try again."}
        </p>
      )}

      {/* Review button */}
      {readyForReview && !thinking && (
        <button className="btn-primary fade-in mb-3 w-full" onClick={finish}>
          See what I heard
        </button>
      )}

      {/* Input */}
      <form
        className="glass flex items-end gap-2 rounded-[28px] p-2 pl-4"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor="answer" className="sr-only">
          Your answer
        </label>
        <textarea
          id="answer"
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => {
            if (dictation.listening) {
              voiceMode.current = false;
              dictation.stop();
            }
            setInput(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={
            dictation.listening ? "Listening… speak, then send" : readyForReview ? "Add or correct anything…" : "Type or tap the mic…"
          }
          className="max-h-[36dvh] min-h-[44px] flex-1 resize-none bg-transparent py-[11px] text-[16px] leading-snug text-ink outline-none placeholder:text-ink-soft/70"
        />
        <button
          type="button"
          onClick={toggleMic}
          aria-pressed={dictation.listening}
          aria-label={dictation.listening ? "Stop listening" : "Answer by voice"}
          title={dictation.listening ? "Stop listening" : "Answer by voice"}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
            dictation.listening ? "bg-aura-pink text-ink" : "bg-black/5 text-ink hover:bg-black/10"
          }`}
        >
          {dictation.listening ? <StopIcon /> : <MicIcon />}
        </button>
        <button
          type="submit"
          disabled={!input.trim() || thinking}
          aria-label="Send answer"
          title="Send"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-opacity disabled:opacity-30"
        >
          <ArrowUpIcon />
        </button>
      </form>

      <div className="mt-2 flex items-center justify-center gap-1 text-ink-soft">
        {!readyForReview && (
          <button className="btn-quiet !text-[14px]" disabled={thinking} onClick={() => send("I'd like to skip this question.")}>
            Skip this question
          </button>
        )}
        {!readyForReview && hasAnswered && (
          <button className="btn-quiet !text-[14px]" disabled={thinking} onClick={finish}>
            Finish early
          </button>
        )}
      </div>
      <p className="mt-1 text-center text-[11.5px] text-ink-soft/80">Exploration, not diagnosis. Share only what you&rsquo;re comfortable with.</p>

      {showTranscript && (
        <Sheet title="Conversation so far" onClose={() => setShowTranscript(false)}>
          <ol className="flex flex-col gap-4">
            {messages.map((m, i) => (
              <li key={i} className={m.role === "user" ? "self-end rounded-[20px] bg-ink px-4 py-2.5 text-[15px] text-white" : "max-w-[92%] text-[15px] leading-relaxed text-ink"}>
                <span className="sr-only">{m.role === "user" ? "You: " : "Coach: "}</span>
                {m.text}
              </li>
            ))}
          </ol>
        </Sheet>
      )}

      {showMicConsent && (
        <Sheet title="Answer by voice?" onClose={() => setShowMicConsent(false)}>
          <p className="text-[15px] leading-relaxed text-ink-soft">
            Your browser will ask for microphone access. Your browser&rsquo;s speech service (Google in Chrome, Apple in
            Safari) turns your voice into text, which appears in the box so you can fix it before sending. This app
            doesn&rsquo;t keep any audio. The mic pauses while the coach is talking.
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            Prefer your own tool? macOS dictation (press Fn twice) and Wispr Flow both work in the text box.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button className="btn-primary w-full" onClick={acceptMic}>
              Use my microphone
            </button>
            <button
              className="btn-quiet w-full text-ink-soft"
              onClick={() => {
                setShowMicConsent(false);
                textareaRef.current?.focus();
              }}
            >
              I&rsquo;ll type instead
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
