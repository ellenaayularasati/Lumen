"use client";

import { AI_HEADERS, type AiSettings } from "./aiHeaders";

// The visitor's own AI key lives only in this tab's memory: a refresh forgets it, the same way
// a refresh starts Lumen over for the next person. It's sent only to this site's own /api routes.
let settings: AiSettings | null = null;
let installed = false;

export function getAiSettings() {
  return settings;
}

export function setAiSettings(next: AiSettings | null) {
  settings = next;
}

/** Adds the visitor's AI settings to every request to this site's /api routes. */
export function installAiFetch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const sameSite = url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);
    if (!sameSite) return original(input, init);
    if (!settings) return original(input, init).then(watch);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(AI_HEADERS.provider, settings.provider);
    headers.set(AI_HEADERS.key, settings.key);
    if (settings.baseUrl) headers.set(AI_HEADERS.baseUrl, settings.baseUrl);
    if (settings.model) headers.set(AI_HEADERS.model, settings.model);
    return original(input, { ...init, headers }).then(watch);
  };
}

/** A request with no key, or a rejected one: let the page ask them to connect. */
function watch(res: Response) {
  if (res.status === 503) {
    void res
      .clone()
      .json()
      .then((data: { code?: string } | null) => {
        if (data?.code === "no_key" || data?.code === "auth") window.dispatchEvent(new Event("lumen-ai-needed"));
      })
      .catch(() => undefined);
  }
  return res;
}
