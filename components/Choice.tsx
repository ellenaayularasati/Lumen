"use client";

import { CheckIcon, PlusIcon } from "./Icons";

/** Pill-shaped choices. Single choice behaves as a radio group, multiple as checkboxes. */
export function Choice<T extends string | number>({
  name,
  label,
  options,
  value,
  onChange,
  size = "md",
}: {
  name: string;
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <label
              key={String(option.value)}
              className={`flex cursor-pointer items-center justify-center rounded-full font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                size === "sm" ? "min-h-9 px-3.5 text-[13.5px]" : "min-h-11 px-4 text-[14.5px]"
              } ${selected ? "bg-ink text-white" : "bg-white/75 text-ink hover:bg-white"}`}
            >
              <input
                type="radio"
                name={name}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function MultiChoice<T extends string>({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  values: T[];
  onChange: (values: T[]) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = values.includes(option.value);
          return (
            <label
              key={option.value}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[14.5px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                selected ? "bg-ink text-white" : "bg-white/75 text-ink hover:bg-white"
              }`}
            >
              <input
                type="checkbox"
                checked={selected}
                onChange={() =>
                  onChange(selected ? values.filter((v) => v !== option.value) : [...values, option.value])
                }
                className="sr-only"
              />
              {selected ? <CheckIcon width={14} height={14} className="shrink-0" /> : <PlusIcon width={14} height={14} className="shrink-0" />}
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
