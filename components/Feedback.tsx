"use client";

import { useState } from "react";
import { ArrowLeftIcon } from "./Icons";

const QUESTIONS = [
  { id: "useful", label: "Was this useful?" },
  { id: "surprising", label: "Did anything surprise you?" },
  { id: "accurate", label: "Did it feel accurate to you?" },
] as const;
const OPTIONS = ["Yes", "Somewhat", "No"] as const;

export function Feedback({ onBack, onFinish }: { onBack: () => void; onFinish: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [explore, setExplore] = useState("");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = [
      ...QUESTIONS.map((q) => `${q.label} ${answers[q.id] ?? "(no answer)"}`),
      `What would you explore next? ${explore.trim() || "(no answer)"}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[520px] flex-col px-6 pb-8 pt-8">
      <button className="btn-quiet -ml-3 self-start !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />Back to my map
      </button>
      <h1 className="mt-4 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Before you go</h1>
      <p className="mt-3 text-[16px] text-ink-soft">Four quick questions. Your answers stay on this screen unless you copy them.</p>

      <div className="mt-7 flex flex-col gap-4">
        {QUESTIONS.map((q) => (
          <fieldset key={q.id} className="glass rounded-[26px] p-5">
            <legend className="float-left mb-3 w-full text-[17px] font-semibold tracking-[-0.01em]">{q.label}</legend>
            <div className="clear-both grid grid-cols-3 gap-2">
              {OPTIONS.map((option) => {
                const selected = answers[q.id] === option;
                return (
                  <label
                    key={option}
                    className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full text-[15px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                      selected ? "bg-ink text-white" : "bg-white/70 hover:bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={option}
                      checked={selected}
                      onChange={() => {
                        setAnswers((a) => ({ ...a, [q.id]: option }));
                        setCopied(false);
                      }}
                      className="sr-only"
                    />
                    {option}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="glass rounded-[26px] p-5">
          <label htmlFor="explore" className="text-[17px] font-semibold tracking-[-0.01em]">
            What would you explore next?
          </label>
          <textarea
            id="explore"
            rows={3}
            value={explore}
            onChange={(e) => {
              setExplore(e.target.value);
              setCopied(false);
            }}
            placeholder="A role, a skill, a question you now have…"
            className="mt-3 w-full resize-none rounded-2xl bg-white/70 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/70"
          />
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-2">
        <button className="btn-primary w-full" onClick={onFinish}>
          Finish
        </button>
        <button className="btn-quiet w-full text-ink-soft" onClick={copy}>
          {copied ? "Copied" : "Copy my feedback"}
        </button>
      </div>
    </main>
  );
}
