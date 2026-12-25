"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getVoiceState, startVoice, subscribeVoice, type VoiceState } from "@/lib/voiceSource";

const SERVER_STATE: VoiceState = { status: "checking" };

function label(state: VoiceState): { text: string; tone: "busy" | "ok" | "warn" } | null {
  switch (state.status) {
    case "loading":
      return {
        text: state.progress === null ? "Preparing the natural voice…" : `Preparing the natural voice… ${Math.floor(state.progress * 100)}%`,
        tone: "busy",
      };
    case "warming":
      return { text: "Natural voice almost ready…", tone: "busy" };
    case "ready":
      return { text: "Natural voice ready", tone: "ok" };
    case "failed":
      return { text: "Natural voice unavailable, using your browser’s voice", tone: "warn" };
    case "unsupported":
      return { text: "The natural voice needs a desktop browser; using your device’s voice", tone: "warn" };
    default:
      return null; // Checking, or the server speaks (local use): nothing to say.
  }
}

/**
 * A small note on hosted deployments saying whether Lumen's natural (Kokoro) voice is loading,
 * ready, or unavailable. Shows nothing when this computer's server provides the voice.
 */
export function VoiceStatus({ className = "" }: { className?: string }) {
  const state = useSyncExternalStore(subscribeVoice, getVoiceState, () => SERVER_STATE);
  // "Ready" only needs saying briefly.
  const [hideReady, setHideReady] = useState(false);
  useEffect(() => startVoice(), []);
  useEffect(() => {
    if (state.status !== "ready") return setHideReady(false);
    const t = setTimeout(() => setHideReady(true), 4000);
    return () => clearTimeout(t);
  }, [state.status]);

  const info = label(state);
  if (!info || (state.status === "ready" && hideReady)) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      title={state.status === "failed" ? state.reason : undefined}
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12.5px] font-medium ${
        info.tone === "ok" ? "bg-mint-soft text-mint-ink" : info.tone === "warn" ? "bg-cream-soft text-cream-ink" : "bg-black/[0.05] text-ink-soft"
      } ${className}`}
    >
      {info.tone === "busy" && (
        <span className="help-dots" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      )}
      {info.text}
    </p>
  );
}
