"use client";

import { useEffect, useState } from "react";
import { currentTheme, setTheme, type Theme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./Icons";

/** A small sun/moon switch for light and dark mode. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setLocal] = useState<Theme>("light");
  useEffect(() => setLocal(currentTheme()), []);
  const dark = theme === "dark";

  return (
    <button
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={() => {
        const next: Theme = dark ? "light" : "dark";
        setTheme(next);
        setLocal(next);
      }}
      className={`glass flex h-9 items-center gap-1 rounded-full p-1 text-[13px] ${className}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${dark ? "text-ink-soft" : "bg-ink text-white"}`}
      >
        <SunIcon width={16} height={16} />
      </span>
      <span
        aria-hidden="true"
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${dark ? "bg-ink text-white" : "text-ink-soft"}`}
      >
        <MoonIcon width={16} height={16} />
      </span>
    </button>
  );
}
