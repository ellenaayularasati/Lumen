"use client";

import { useEffect, useRef, useState } from "react";
import { HELP_TARGET_LABELS, type HelpReply, type HelpTarget } from "@/lib/help";
import { LumenBuddy } from "./LumenBuddy";
import { ArrowUpIcon, ChevronIcon, CloseIcon } from "./Icons";

type Message = { role: "user" | "assistant"; content: string; action?: HelpTarget | null };

const WIDE = "(min-width: 1280px)";

const STARTERS: Record<string, string[]> = {
  default: ["What can I do in Lumen?", "How do I save my plan?", "Is my data stored anywhere?"],
  results: ["Why is my top match first?", "How do I see majors instead?", "What do the colours mean?"],
  plan: ["How do I update my matches?", "How do I mark a course as done?", "Where's my full career map?"],
  conversation: ["Can I type instead of talking?", "Can I skip a question?", "How long does this take?"],
  welcome: ["What happens if I press Let's go?", "Do I need LinkedIn?", "Can I just type instead of talking?"],
};

/**
 * "Ask me anything" helper. On wide screens it sits in the empty space to the right of
 * the page; on narrower ones it's a round button in the corner that opens a panel.
 * The chat lives only in memory, like the rest of the session.
 */
export function HelpChat({
  screen,
  starterKey = "default",
  available,
  context,
  onGo,
  canDock = true,
}: {
  /** Plain-English name of the screen they're on. */
  screen: string;
  starterKey?: keyof typeof STARTERS;
  available: HelpTarget[];
  context: string;
  onGo: (target: HelpTarget) => void;
  /** Wide pages need the side space, so the helper stays a corner button there. */
  canDock?: boolean;
}) {
  const [wide, setWide] = useState(false);
  const [open, setOpen] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const docked = wide && canDock;
  // Open by default where there's room for it; otherwise wait to be asked.
  const isOpen = open ?? docked;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, isOpen]);

  async function ask(text: string, history: Message[] = messages) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...history, { role: "user", content: question }];
    setMessages(next);
    setDraft("");
    setError(null);
    setBusy(true);
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ac.signal,
        body: JSON.stringify({
          messages: next.slice(-12).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })),
          screen,
          available,
          context,
        }),
      });
      const data = (await res.json().catch(() => null)) as (HelpReply & { error?: string }) | null;
      if (!res.ok || !data || typeof data.reply !== "string") {
        throw new Error(data?.error || "I couldn't answer just now. Please try again.");
      }
      setMessages((m) => [...m, { role: "assistant", content: data.reply, action: data.action }]);
    } catch (e) {
      if (ac.signal.aborted) return;
      setError(e instanceof Error ? e.message : "I couldn't answer just now. Please try again.");
    } finally {
      if (controller.current === ac) setBusy(false);
    }
  }

  function retry() {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const idx = messages.lastIndexOf(lastUser);
    ask(lastUser.content, messages.slice(0, idx));
  }

  // Marks that the corner button area is in use, so pages keep room for it. It stays the same
  // whether the chat is open or closed, so opening it never makes the page jump.
  const space = docked ? null : <span className="help-space" hidden />;

  if (!isOpen) {
    return (
      <>
      {space}
      <button
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
        aria-label="Ask Lumen anything"
        title="Ask Lumen anything"
        className="help-bubble fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[14px] font-semibold transition-transform hover:-translate-y-0.5"
      >
        <LumenBuddy size={38} />
        Ask me
      </button>
      </>
    );
  }

  const starters = STARTERS[starterKey] ?? STARTERS.default;

  return (
    <>
    {space}
    <aside
      aria-label="Ask Lumen"
      className={`help-panel fixed z-30 flex flex-col overflow-hidden rounded-[24px] ${
        docked ? "help-docked" : "help-floating bottom-3 right-3"
      }`}
    >
      <header className="flex items-center gap-2.5 border-b border-ink/8 px-4 py-3">
        <LumenBuddy size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-tight">Ask Lumen</p>
          <p className="truncate text-[12px] text-ink-soft">Help with the app and your results</p>
        </div>
        <button
          onClick={() => setOpen(false)}
          aria-label={docked ? "Minimise the helper" : "Close the helper"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-black/5"
        >
          {docked ? <ChevronIcon width={18} height={18} /> : <CloseIcon width={18} height={18} />}
        </button>
      </header>

      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3" aria-live="polite">
        <div className="rounded-2xl rounded-tl-md bg-black/[0.04] px-3.5 py-2.5 text-[14px] leading-snug">
          Hi! Ask me anything about Lumen, like where to find something or what your results mean.
        </div>
        {messages.length === 0 && (
          <div className="mt-3 flex flex-col items-start gap-1.5">
            {starters.map((s) => (
              <button
                key={s}
                onClick={() => ask(s)}
                className="rounded-full border border-ink/10 px-3 py-1.5 text-left text-[13px] font-medium text-ink hover:bg-black/5"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="mt-3 flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-ink px-3.5 py-2.5 text-[14px] leading-snug text-white">
                {m.content}
              </p>
            </div>
          ) : (
            <div key={i} className="mt-3">
              <p className="max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-tl-md bg-black/[0.04] px-3.5 py-2.5 text-[14px] leading-snug">
                {m.content}
              </p>
              {m.action && (
                <button
                  onClick={() => {
                    onGo(m.action!);
                    if (!docked) setOpen(false);
                  }}
                  className="mt-1.5 inline-flex min-h-9 items-center gap-1 rounded-full bg-aura-sky px-3.5 text-[13px] font-semibold text-sky-ink"
                >
                  Take me there: {HELP_TARGET_LABELS[m.action]}
                  <ChevronIcon width={15} height={15} className="shrink-0" />
                </button>
              )}
            </div>
          ),
        )}
        {busy && (
          <p className="mt-3 inline-flex rounded-2xl rounded-tl-md bg-black/[0.04] px-3.5 py-2.5 text-[14px] text-ink-soft">
            <span className="help-dots" aria-label="Thinking">
              <span>•</span>
              <span>•</span>
              <span>•</span>
            </span>
          </p>
        )}
        {error && (
          <div className="mt-3 rounded-2xl bg-pink-soft px-3.5 py-2.5 text-[13.5px] text-pink-ink" role="alert">
            {error}{" "}
            <button onClick={retry} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}
      </div>

      <form
        className="border-t border-ink/8 px-3 pb-3 pt-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <div className="flex items-end gap-2">
          <label htmlFor="help-input" className="sr-only">
            Ask Lumen anything
          </label>
          <textarea
            id="help-input"
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={1000}
            placeholder="Ask me anything…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(draft);
              }
            }}
            className="field max-h-28 min-h-11 flex-1 resize-none rounded-[20px] bg-white/70 px-3.5 py-2.5 text-[14px] leading-snug outline-none"
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            aria-label="Send question"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white disabled:opacity-40"
          >
            <ArrowUpIcon width={18} height={18} />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] leading-snug text-ink-soft">
          AI answers can be wrong. This chat isn&rsquo;t saved and clears when you refresh.
        </p>
      </form>
    </aside>
    </>
  );
}
