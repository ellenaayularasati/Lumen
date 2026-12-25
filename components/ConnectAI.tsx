"use client";

import { useState } from "react";
import type { AiProvider, AiSettings } from "@/lib/aiHeaders";
import { getAiSettings, setAiSettings } from "@/lib/clientAi";
import { Sheet } from "./Sheet";

const PROVIDERS: { value: AiProvider; label: string; hint: string }[] = [
  { value: "anthropic", label: "Anthropic (Claude)", hint: "Works with everything, including reading a LinkedIn PDF." },
  {
    value: "openai",
    label: "OpenAI-compatible",
    hint: "OpenAI, OpenRouter, Groq, Together and others that use the OpenAI API format.",
  },
];

const BASE_URLS = [
  { label: "OpenAI", url: "https://api.openai.com/v1" },
  { label: "OpenRouter", url: "https://openrouter.ai/api/v1" },
  { label: "Groq", url: "https://api.groq.com/openai/v1" },
];

/**
 * "Connect your AI": each visitor brings their own API key. It stays in this tab's memory and is
 * only sent with their own requests to Lumen's server, which passes it on to their provider.
 */
export function ConnectAI({ onConnected, onClose }: { onConnected: () => void; onClose: () => void }) {
  const current = getAiSettings();
  const [provider, setProvider] = useState<AiProvider>(current?.provider ?? "anthropic");
  const [key, setKey] = useState(current?.key ?? "");
  const [baseUrl, setBaseUrl] = useState(current?.baseUrl || BASE_URLS[0].url);
  const [model, setModel] = useState(current?.model ?? "");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openai = provider === "openai";
  const ready = key.trim().length > 0 && (!openai || (baseUrl.trim() && model.trim()));

  const connect = async () => {
    if (!ready || checking) return;
    const next: AiSettings = {
      provider,
      key: key.trim(),
      baseUrl: openai ? baseUrl.trim() : "",
      model: model.trim(),
    };
    const previous = getAiSettings();
    setAiSettings(next);
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/ai", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "That didn't work. Check your key and try again.");
      onConnected();
    } catch (e) {
      setAiSettings(previous);
      setError(e instanceof Error ? e.message : "That didn't work. Check your key and try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <Sheet title="Connect your AI" onClose={onClose}>
      <p className="text-[15px] leading-relaxed text-ink-soft">
        Lumen uses an AI model for the conversation and your results. Add your own API key to use it. Usage is billed
        to your account with that provider.
      </p>

      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void connect();
        }}
      >
        <fieldset>
          <legend className="text-[14px] font-semibold">Provider</legend>
          <div role="radiogroup" className="mt-2 grid grid-cols-2 gap-1 rounded-full bg-black/[0.05] p-1">
            {PROVIDERS.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={provider === p.value}
                onClick={() => {
                  setProvider(p.value);
                  setError(null);
                }}
                className={`min-h-11 rounded-full px-2 text-[14px] font-semibold transition-colors ${
                  provider === p.value ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] leading-snug text-ink-soft">{PROVIDERS.find((p) => p.value === provider)?.hint}</p>
        </fieldset>

        <label className="block">
          <span className="text-[14px] font-semibold">API key</span>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={openai ? "Your provider's API key" : "sk-ant-…"}
            className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-white/80 px-4 py-3 text-[15px] outline-none focus:border-ink/40"
          />
        </label>

        {openai && (
          <>
            <label className="block">
              <span className="text-[14px] font-semibold">Base URL</span>
              <input
                type="url"
                spellCheck={false}
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-white/80 px-4 py-3 text-[15px] outline-none focus:border-ink/40"
              />
            </label>
            <div className="-mt-2 flex flex-wrap gap-2">
              {BASE_URLS.map((b) => (
                <button key={b.url} type="button" className="btn-pill !min-h-9 !px-3 !text-[13px]" onClick={() => setBaseUrl(b.url)}>
                  {b.label}
                </button>
              ))}
            </div>
          </>
        )}

        <label className="block">
          <span className="text-[14px] font-semibold">Model{openai ? "" : " (optional)"}</span>
          <input
            type="text"
            spellCheck={false}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={openai ? "The model name from your provider" : "claude-opus-5-5"}
            className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-white/80 px-4 py-3 text-[15px] outline-none focus:border-ink/40"
          />
          {openai && (
            <span className="mt-1.5 block text-[12.5px] leading-snug text-ink-soft">
              Pick a capable model that supports JSON output. Small models may give weaker results.
            </span>
          )}
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-pink-soft px-4 py-3 text-[14px] text-pink-ink">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary w-full" disabled={!ready || checking}>
          {checking ? "Checking your key…" : "Connect"}
        </button>
        <p className="text-[12.5px] leading-relaxed text-ink-soft">
          Your key stays in this browser tab only. It&rsquo;s sent with your own requests to Lumen&rsquo;s server, which
          passes it to your provider. It isn&rsquo;t saved or logged, and refreshing the page forgets it.
        </p>
      </form>
    </Sheet>
  );
}
