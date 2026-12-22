"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typings for the browser speech recognition API (Chrome and Safari).
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getRecognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as (new () => Recognition) | null;
}

export type DictationError = "denied" | "unsupported" | "failed" | null;

/**
 * Speech-to-text using the browser's built-in recognition.
 * `onTranscript` receives the full text heard since `start()` was called.
 */
export function useDictation(onTranscript: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<DictationError>(null);

  const recognitionRef = useRef<Recognition | null>(null);
  const wantListening = useRef(false);
  const committed = useRef(""); // final text from earlier auto-restarted sessions
  const callbackRef = useRef(onTranscript);
  callbackRef.current = onTranscript;

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
    return () => {
      wantListening.current = false;
      recognitionRef.current?.abort();
    };
  }, []);

  const begin = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setError("unsupported");
      return;
    }
    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    let sessionFinal = "";
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) sessionFinal += result[0].transcript;
        else interim += result[0].transcript;
      }
      callbackRef.current(`${committed.current} ${sessionFinal} ${interim}`.replace(/\s+/g, " ").trim());
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wantListening.current = false;
        setError("denied");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        wantListening.current = false;
        setError("failed");
      }
    };
    recognition.onend = () => {
      committed.current = `${committed.current} ${sessionFinal}`.trim();
      // Browsers end recognition after a pause; keep going until the user stops.
      if (wantListening.current) {
        try {
          begin();
          return;
        } catch {
          wantListening.current = false;
        }
      }
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, []);

  const start = useCallback(() => {
    if (wantListening.current) return;
    setError(null);
    committed.current = "";
    wantListening.current = true;
    try {
      begin();
    } catch {
      wantListening.current = false;
      setListening(false);
      setError("failed");
    }
  }, [begin]);

  const stop = useCallback(() => {
    wantListening.current = false;
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, error, start, stop };
}
