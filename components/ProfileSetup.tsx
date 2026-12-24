"use client";

import { useEffect, useRef, useState } from "react";
import { USERNAME_HELP, makeProfilePhoto, usernameProblem } from "@/lib/identity";
import { ProfilePhoto } from "./ProfilePhoto";
import { ArrowLeftIcon, CheckIcon, CloseIcon } from "./Icons";

type Check = { state: "idle" | "checking" | "ok" | "bad"; message: string };

type Props = {
  username: string | null;
  token: string | null;
  photo: string | null;
  /** True when the plan will download right after saving. */
  saving: boolean;
  onDone: (profile: { username: string; token: string; photo: string | null }) => void;
  onBack: () => void;
};

/** Pick a unique username and, optionally, upload a profile photo. Used to label saved plans. */
export function ProfileSetup({ username, token, photo: initialPhoto, saving, onDone, onBack }: Props) {
  const [photo, setPhoto] = useState<string | null>(initialPhoto);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [name, setName] = useState(username ?? "");
  const [check, setCheck] = useState<Check>({ state: "idle", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const trimmed = name.trim();
  const isMine = !!username && trimmed.toLowerCase() === username.toLowerCase();

  // Check the username as they type, after a short pause.
  useEffect(() => {
    const problem = usernameProblem(trimmed);
    if (!trimmed) return setCheck({ state: "idle", message: "" });
    if (problem) return setCheck({ state: "bad", message: problem });
    if (isMine) return setCheck({ state: "ok", message: "This is your username." });
    setCheck({ state: "checking", message: "Checking…" });
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/username?name=${encodeURIComponent(trimmed)}`, {
        headers: token ? { "x-lumen-token": token } : {},
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((data: { available?: boolean; reason?: string | null }) =>
          setCheck(
            data.available
              ? { state: "ok", message: `${trimmed} is available.` }
              : { state: "bad", message: data.reason ?? "That username is taken. Try another." },
          ),
        )
        .catch(() => {
          if (!controller.signal.aborted) setCheck({ state: "idle", message: "" });
        });
    }, 450);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, isMine, token]);

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      setPhoto(await makeProfilePhoto(file));
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    const problem = usernameProblem(trimmed);
    if (problem) return setCheck({ state: "bad", message: problem });
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmed, token, previous: username }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 409) {
        setCheck({ state: "bad", message: data?.error ?? "That username is taken. Try another." });
        return;
      }
      if (!res.ok || !data?.token) throw new Error(data?.error ?? "Couldn't save your profile. Please try again.");
      onDone({ username: data.username, token: data.token, photo });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen-enter mx-auto w-full max-w-[520px] px-4 pb-16 pt-8 sm:px-5">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />Back
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your profile</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Set up your profile</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
        Add a photo and a username. Your username goes on your saved plan, so you can find it later.
      </p>

      <section className="glass mt-6 flex flex-col items-center rounded-[28px] p-6" aria-labelledby="photo-label">
        <h2 id="photo-label" className="sr-only">
          Profile photo
        </h2>
        <ProfilePhoto photo={photo} username={trimmed || null} size={132} />
        <p className="mt-3 min-h-7 text-[19px] font-semibold tracking-[-0.01em]">{trimmed || "Your username"}</p>
        <input
          ref={fileRef}
          id="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => choosePhoto(e.target.files?.[0])}
        />
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button className="btn-quiet glass !min-h-10 !px-4 !text-[14px]" onClick={() => fileRef.current?.click()}>
            {photo ? "Change photo" : "Upload a photo"}
          </button>
          {photo && (
            <button className="btn-quiet !min-h-10 !px-4 !text-[14px] text-ink-soft" onClick={() => setPhoto(null)}>
              Remove
            </button>
          )}
        </div>
        <p className="mt-2 text-[12.5px] text-ink-soft">Optional. JPG, PNG or WebP. We&rsquo;ll crop it to a circle.</p>
        {photoError && (
          <p role="alert" className="mt-2 text-[13px] text-danger">
            {photoError}
          </p>
        )}
      </section>

      <section className="glass mt-3 rounded-[26px] p-5">
        <label htmlFor="username" className="text-[17px] font-semibold tracking-[-0.01em]">
          Username
        </label>
        <p className="mt-1 text-[13px] text-ink-soft">{USERNAME_HELP} Each one is unique.</p>
        <input
          id="username"
          value={name}
          maxLength={20}
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. alex.tan"
          aria-describedby="username-status"
          aria-invalid={check.state === "bad" || undefined}
          onChange={(e) => setName(e.target.value.replace(/\s/g, ""))}
          className={`mt-3 w-full rounded-2xl bg-white/80 px-3.5 py-3 text-[16px] font-semibold outline-none ring-1 focus-visible:outline-none focus:ring-2 ${
            check.state === "bad" ? "ring-[#d8798f] focus:ring-[#d8798f]" : "ring-ink/10 focus:ring-[#5b7cf7]"
          }`}
        />
        <p
          id="username-status"
          aria-live="polite"
          className={`mt-1.5 min-h-5 px-1 text-[13px] ${
            check.state === "ok" ? "text-success" : check.state === "bad" ? "text-danger" : "text-ink-soft"
          }`}
        >
          {check.state === "ok" ? <CheckIcon width={14} height={14} className="inline-block align-[-2px] mr-1" /> : check.state === "bad" ? <CloseIcon width={14} height={14} className="inline-block align-[-2px] mr-1" /> : null}
          {check.message}
        </p>
      </section>

      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-pink-soft px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}
      <button
        className="btn-primary mt-4 w-full"
        onClick={save}
        disabled={busy || check.state === "bad" || check.state === "checking" || !trimmed}
      >
        {busy ? "Saving…" : saving ? "Save profile and download my plan" : "Save profile"}
      </button>
      <p className="mt-3 px-1 text-[12.5px] leading-snug text-ink-soft">
        Only your username is kept on this server, so no one else can take it. Your photo never leaves this browser,
        except inside the plan file you choose to download.
      </p>
    </main>
  );
}
