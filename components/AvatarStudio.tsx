"use client";

import { useEffect, useState } from "react";
import {
  ACCESSORIES,
  DEFAULT_AVATAR,
  EXPRESSIONS,
  EYE_COLORS,
  EYE_HEX,
  EYE_SHAPES,
  HAIR_COLORS,
  HAIR_HEX,
  HAIR_STYLES,
  LABELS,
  SKIN_HEX,
  SKIN_TONES,
  USERNAME_HELP,
  randomAvatar,
  usernameProblem,
  type Avatar as AvatarData,
} from "@/lib/avatar";
import { Avatar } from "./Avatar";
import { Choice } from "./Choice";

type Check = { state: "idle" | "checking" | "ok" | "bad"; message: string };

type Props = {
  username: string | null;
  token: string | null;
  avatar: AvatarData | null;
  /** True when the plan will download right after saving. */
  saving: boolean;
  onDone: (profile: { username: string; token: string; avatar: AvatarData }) => void;
  onBack: () => void;
};

/** Make an avatar and pick a unique username, used to label saved plans. */
export function AvatarStudio({ username, token, avatar, saving, onDone, onBack }: Props) {
  const [look, setLook] = useState<AvatarData>(avatar ?? DEFAULT_AVATAR);
  const [name, setName] = useState(username ?? "");
  const [check, setCheck] = useState<Check>({ state: "idle", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof AvatarData>(key: K, value: AvatarData[K]) => setLook((l) => ({ ...l, [key]: value }));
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
      onDone({ username: data.username, token: data.token, avatar: look });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen-enter mx-auto w-full max-w-[860px] px-4 pb-16 pt-8 sm:px-5">
      <button className="btn-quiet -ml-3 !min-h-9 !px-3 !text-[13px] text-ink-soft" onClick={onBack}>
        ← Back
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink-soft">Your profile</p>
      <h1 className="mt-3 font-serif text-[34px] leading-[1.1] tracking-[-0.02em]">Make it yours</h1>
      <p className="mt-3 max-w-[560px] text-[16px] leading-relaxed text-ink-soft">
        Pick a look and a username. Your username goes on your saved plan, so you can find it later.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-[280px_1fr]">
        {/* Preview */}
        <div className="md:sticky md:top-6 md:self-start">
          <div className="glass flex flex-col items-center rounded-[28px] p-5">
            <Avatar avatar={look} size={200} title={`Avatar preview${trimmed ? ` for ${trimmed}` : ""}`} />
            <p className="mt-2 min-h-7 text-[19px] font-semibold tracking-[-0.01em]">{trimmed || "Your name here"}</p>
            <button className="btn-quiet mt-1 !min-h-9 !px-3 !text-[13.5px] text-ink-soft" onClick={() => setLook(randomAvatar())}>
              ✦ Surprise me
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {/* Username */}
          <section className="glass rounded-[26px] p-5">
            <label htmlFor="username" className="text-[17px] font-semibold tracking-[-0.01em]">
              Username
            </label>
            <p className="mt-1 text-[13px] text-ink-soft">{USERNAME_HELP} Each one is unique. Better not to use your full real name.</p>
            <input
              id="username"
              value={name}
              maxLength={20}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. sunny.explorer"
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
                check.state === "ok" ? "text-[#1f6b45]" : check.state === "bad" ? "text-[#a3324f]" : "text-ink-soft"
              }`}
            >
              {check.state === "ok" ? "✓ " : check.state === "bad" ? "✕ " : ""}
              {check.message}
            </p>
          </section>

          {/* Look */}
          <section className="glass flex flex-col gap-5 rounded-[26px] p-5" aria-label="Customise your avatar">
            <Row title="Hair">
              <Choice
                name="hair"
                label="Hair style"
                options={HAIR_STYLES.map((v) => ({ value: v, label: LABELS.hair[v] }))}
                value={look.hair}
                onChange={(v) => set("hair", v)}
                size="sm"
              />
            </Row>
            <Row title="Hair colour">
              <Swatches name="hair-color" label="Hair colour" options={HAIR_COLORS} hex={HAIR_HEX} value={look.hairColor} onChange={(v) => set("hairColor", v)} />
            </Row>
            <Row title="Eye shape">
              <Choice
                name="eye-shape"
                label="Eye shape"
                options={EYE_SHAPES.map((v) => ({ value: v, label: LABELS.eyeShape[v] }))}
                value={look.eyeShape ?? "round"}
                onChange={(v) => set("eyeShape", v)}
                size="sm"
              />
            </Row>
            <Row title="Eye colour">
              <Swatches name="eye-color" label="Eye colour" options={EYE_COLORS} hex={EYE_HEX} value={look.eyes} onChange={(v) => set("eyes", v)} />
            </Row>
            <Row title="Skin tone">
              <Swatches name="skin" label="Skin tone" options={SKIN_TONES} hex={SKIN_HEX} value={look.skin} onChange={(v) => set("skin", v)} />
            </Row>
            <Row title="Expression">
              <Choice
                name="expression"
                label="Expression"
                options={EXPRESSIONS.map((v) => ({ value: v, label: LABELS.expression[v] }))}
                value={look.expression}
                onChange={(v) => set("expression", v)}
                size="sm"
              />
            </Row>
            <Row title="Hair accessory">
              <Choice
                name="accessory"
                label="Hair accessory"
                options={ACCESSORIES.map((v) => ({ value: v, label: LABELS.accessory[v] }))}
                value={look.accessory}
                onChange={(v) => set("accessory", v)}
                size="sm"
              />
            </Row>
          </section>

          {error && (
            <p role="alert" className="rounded-2xl bg-[#fde3ea] px-4 py-3 text-[14px] text-[#7a1f37]">
              {error}
            </p>
          )}
          <button className="btn-primary w-full" onClick={save} disabled={busy || check.state === "bad" || check.state === "checking" || !trimmed}>
            {busy ? "Saving…" : saving ? "Save profile and download my plan" : "Save profile"}
          </button>
          <p className="px-1 text-[12.5px] leading-snug text-ink-soft">
            Only your username is kept on this server, so no one else can take it. Your avatar and plan stay in this
            browser and in the file you download.
          </p>
        </div>
      </div>
    </main>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[14px] font-semibold">{title}</p>
      {children}
    </div>
  );
}

function Swatches<T extends string>({
  name,
  label,
  options,
  hex,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly T[];
  hex: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option) => {
          const selected = option === value;
          return (
            <label
              key={option}
              title={option[0].toUpperCase() + option.slice(1)}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-105 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#5b7cf7] ${
                selected ? "ring-2 ring-ink ring-offset-2 ring-offset-white" : "ring-1 ring-ink/15"
              }`}
              style={{ background: hex[option] }}
            >
              <input
                type="radio"
                name={name}
                value={option}
                checked={selected}
                onChange={() => onChange(option)}
                aria-label={option[0].toUpperCase() + option.slice(1)}
                className="sr-only"
              />
              {selected && (
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-white shadow" />
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
