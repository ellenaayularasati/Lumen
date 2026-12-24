"use client";

import { useId, useState } from "react";
import { suggestMajors } from "@/lib/majors";

/**
 * Text box for what someone studies, suggesting majors as they type ("A" → Accounting, Actuarial
 * Science, Architecture…). Tap a suggestion or use the arrow keys and Enter. Free typing still works,
 * e.g. "Business, second year".
 */
export function MajorInput(props: Omit<Parameters<typeof SuggestInput>[0], "suggest" | "listLabel">) {
  return <SuggestInput {...props} suggest={suggestMajors} listLabel="Suggested majors" />;
}

/** A text box that suggests names from a list as people type. Free typing still works. */
export function SuggestInput({
  id,
  value,
  onChange,
  placeholder,
  invalid = false,
  describedBy,
  required = false,
  suggest,
  listLabel,
  inputRef,
  onEnter,
}: {
  suggest: (typed: string) => string[];
  listLabel: string;
  inputRef?: React.Ref<HTMLInputElement>;
  /** Enter pressed with no suggestion highlighted. */
  onEnter?: () => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = open ? suggest(value) : [];
  const showing = suggestions.length > 0;

  const pick = (major: string) => {
    onChange(major);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="relative mt-2">
      <input
        id={id}
        value={value}
        maxLength={200}
        autoComplete="off"
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        // Wait a moment so a tap on a suggestion lands before the list closes.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        ref={inputRef}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (!showing || active < 0)) {
            setOpen(false);
            onEnter?.();
            return;
          }
          if (!showing) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(suggestions[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className={`w-full rounded-2xl bg-white/75 px-3.5 py-3 text-[15.5px] outline-none placeholder:text-ink-soft/60 focus:bg-white ${
          invalid ? "ring-2 ring-danger/70" : ""
        }`}
      />
      {showing && (
        <ul
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="glass absolute inset-x-0 top-full z-20 mt-1.5 max-h-[264px] overflow-y-auto rounded-2xl p-1.5 !bg-white shadow-lg"
        >
          {suggestions.map((major, i) => (
            <li
              key={major}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click, so the input doesn't blur first and close the list.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(major);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-xl px-3 py-2.5 text-[15px] ${i === active ? "bg-black/[0.06]" : ""}`}
            >
              <Highlight text={major} typed={value} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Bolds the part of the name that matches what they typed. */
function Highlight({ text, typed }: { text: string; typed: string }) {
  const q = typed.trim().toLowerCase();
  const lower = text.toLowerCase();
  // Prefer a match at the start of a word ("Art" in "Fine Arts", not inside "Earth").
  const wordAt = q ? lower.split("").findIndex((_, i) => (i === 0 || /[\s-]/.test(lower[i - 1])) && lower.startsWith(q, i)) : -1;
  const at = wordAt >= 0 ? wordAt : q ? lower.indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="font-semibold">{text.slice(at, at + q.length)}</span>
      {text.slice(at + q.length)}
    </>
  );
}
