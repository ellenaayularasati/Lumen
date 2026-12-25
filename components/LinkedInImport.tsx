"use client";

import { useEffect, useRef, useState } from "react";
import { LinkedInSchema, type LinkedIn } from "@/lib/schemas";
import { combineLinkedIn, linkedinCounts } from "@/lib/linkedinImport";
import { Sheet } from "./Sheet";
import { CheckIcon, PageIcon } from "./Icons";

/** "3 roles, 2 certificates, 1 school and 12 skills" */
export function linkedinSummary(data: LinkedIn) {
  const c = linkedinCounts(data);
  const parts = [
    [c.experience, "role", "roles"],
    [c.certifications, "certificate", "certificates"],
    [c.education, "school", "schools"],
    [c.skills, "skill", "skills"],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  if (parts.length === 0) return "nothing we could use";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

type Props = {
  current: LinkedIn | null;
  onImported: (data: LinkedIn) => void;
  onRemove?: () => void;
  onClose: () => void;
};

/** A sheet that explains how to get the LinkedIn PDF, uploads it and shows what was found. */
export function LinkedInImport({ current, onImported, onRemove, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "reading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<LinkedIn | null>(null);
  const [dragging, setDragging] = useState(false);

  // A file dropped just outside the box would otherwise open the PDF in place of the app.
  useEffect(() => {
    const stop = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);
  const shown = found ?? current;

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.type && file.type !== "application/pdf") {
      setState("error");
      setError("That file isn't a PDF. Use LinkedIn's \"Save to PDF\" option.");
      return;
    }
    setState("reading");
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/linkedin", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "Couldn't read that PDF. Please try again.");
      const parsed = LinkedInSchema.parse(data);
      setFound(parsed);
      setState("idle");
      onImported(parsed);
    } catch (e) {
      setState("error");
      setError(e instanceof Error ? e.message : "Couldn't read that PDF. Please try again.");
    }
  };

  return (
    <Sheet title={shown ? "Your LinkedIn" : "Add your LinkedIn"} onClose={onClose}>
      {shown ? (
        <>
          <p className="rounded-2xl bg-aura-mint/50 px-4 py-3 text-[15px] leading-snug">
            <span className="font-semibold"><CheckIcon width={16} height={16} className="inline-block align-[-3px] mr-1" />Added {linkedinSummary(shown)}.</span>{" "}
            {found ? "Lumen won't ask you to list these again." : ""}
          </p>
          <FoundList data={shown} />
          <SkillsPaste
            onAdded={(extra) => {
              const merged = combineLinkedIn(shown, extra);
              setFound(merged);
              onImported(merged);
            }}
          />
          <p className="mt-4 text-[13px] leading-snug text-ink-soft">
            Jobs, studies and certificates count as things you&rsquo;ve actually done. Listed skills count as strengths you
            see in yourself. You can edit or remove any of them on the &ldquo;Does this sound like you?&rdquo; page.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary flex-1" onClick={onClose}>
              Done
            </button>
            <button className="btn-quiet glass flex-1 !min-h-[52px]" onClick={() => fileRef.current?.click()} disabled={state === "reading"}>
              {state === "reading" ? "Reading…" : "Upload a newer PDF"}
            </button>
          </div>
          {onRemove && (
            <button
              className="mt-2 w-full py-2 text-[13px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
              onClick={() => {
                onRemove();
                onClose();
              }}
            >
              Remove my LinkedIn from Lumen
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-[15.5px] leading-relaxed text-ink-soft">
            Skip retyping your studies, jobs and certificates. Download your profile from LinkedIn and Lumen will read it.
          </p>
          <ol className="mt-4 flex flex-col gap-2">
            {[
              <>On a computer, open <span className="font-semibold">your profile</span> on linkedin.com.</>,
              <>
                Under your name, click <span className="font-semibold">More</span> (or{" "}
                <span className="font-semibold">Resources</span>), then <span className="font-semibold">Save to PDF</span>.
              </>,
              <>Upload that PDF here.</>,
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-3 rounded-2xl bg-white/80 px-4 py-3 text-[14.5px] leading-snug ring-1 ring-ink/5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-aura-sky/60 text-[12px] font-semibold">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              if (!dragging) setDragging(true);
            }}
            onDragLeave={(e) => {
              // Only when leaving the box itself, not when moving between its children.
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (state !== "reading") void upload(e.dataTransfer.files?.[0]);
            }}
            className={`mt-5 flex flex-col items-center rounded-[22px] border-2 border-dashed px-5 py-7 text-center transition-colors ${
              dragging ? "border-[#5b7cf7] bg-aura-sky/30" : "border-ink/20 bg-white/60"
            }`}
          >
            {state === "reading" ? (
              <div role="status">
                <p className="text-[15px] font-medium">Reading your LinkedIn… about 20 seconds</p>
                <p className="mx-auto mt-3 max-w-[340px] text-[13.5px] leading-relaxed text-ink-soft">
                  While you wait: the coach won&rsquo;t quiz you about your CV. The questions are about what you enjoy
                  and want, and your matches aren&rsquo;t limited to what&rsquo;s on your LinkedIn. It just saves you
                  retyping your studies and jobs.
                </p>
              </div>
            ) : (
              <>
                <PageIcon width={30} height={30} className="text-ink-soft" />
                <p className="mt-2 text-[15.5px] font-semibold">
                  {dragging ? "Drop it here" : "Drag your LinkedIn PDF here"}
                </p>
                <p className="mt-1 text-[13px] text-ink-soft">or</p>
                <button className="btn-primary mt-2 !min-h-11 !px-6" onClick={() => fileRef.current?.click()}>
                  Choose a file
                </button>
              </>
            )}
          </div>
        </>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void upload(file);
        }}
      />
      {state === "error" && error && (
        <p role="alert" className="mt-3 rounded-2xl bg-pink-soft px-4 py-3 text-[14px] text-pink-ink">
          {error}
        </p>
      )}
      <p className="mt-4 text-[12.5px] leading-snug text-ink-soft">
        Your PDF is sent to Lumen&rsquo;s AI provider (Anthropic) to be read, then discarded. Lumen doesn&rsquo;t save it,
        and leaves out contact details like your email and phone. Lumen never logs in to or changes your LinkedIn.
      </p>
    </Sheet>
  );
}

function FoundList({ data }: { data: LinkedIn }) {
  const groups: [string, string[]][] = [
    ["Experience", data.experience.map((x) => [x.title, x.organisation].filter(Boolean).join(" · "))],
    ["Certificates", data.certifications.map((c) => [c.name, c.issuer].filter(Boolean).join(" · "))],
    ["Studies", data.education.map((e) => [[e.degree, e.field].filter(Boolean).join(", "), e.school].filter(Boolean).join(" · "))],
    ["Skills", data.skills],
  ];
  return (
    <div className="mt-4 flex flex-col gap-4">
      {groups
        .filter(([, items]) => items.length > 0)
        .map(([title, items]) => (
          <div key={title}>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">{title}</h3>
            {title === "Skills" ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {items.map((s, i) => (
                  <li key={i} className="rounded-full bg-aura-sky/45 px-3 py-1 text-[13px]">
                    {s}
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {items.map((s, i) => (
                  <li key={i} className="rounded-2xl bg-white/80 px-3.5 py-2 text-[14px] leading-snug ring-1 ring-ink/5">
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
    </div>
  );
}

/**
 * LinkedIn's PDF only lists the top 3 skills, so people can paste their full skills page here.
 */
function SkillsPaste({ onAdded }: { onAdded: (data: LinkedIn) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const add = async () => {
    setBusy(true);
    setNote(null);
    try {
      const body = new FormData();
      body.append("text", text);
      const res = await fetch("/api/linkedin", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "Couldn't read that. Please try again.");
      const parsed = LinkedInSchema.parse(data);
      if (!parsed.skills.length) throw new Error("No skills found in that text. Copy the list from your Skills page.");
      onAdded(parsed);
      setText("");
      setOpen(false);
      setNote({ ok: true, text: `Skills updated: found ${parsed.skills.length} in what you pasted. Repeats were skipped.` });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "Couldn't read that. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5 rounded-[22px] bg-aura-sky/25 p-4">
      <p className="text-[14.5px] font-semibold">Missing skills?</p>
      <p className="mt-1 text-[13px] leading-snug text-ink-soft">
        LinkedIn&rsquo;s PDF only includes your top 3 skills. To add the rest, open your profile on LinkedIn, go to{" "}
        <span className="font-semibold text-ink">Skills → Show all skills</span>, select the page (⌘A or Ctrl+A), copy and
        paste it here.
      </p>
      {open ? (
        <>
          <label htmlFor="skills-paste" className="sr-only">
            Paste your LinkedIn skills
          </label>
          <textarea
            id="skills-paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={30000}
            placeholder="Paste your skills page here…"
            className="mt-3 w-full resize-y rounded-2xl bg-white px-3.5 py-3 text-[14.5px] outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-[#5b7cf7]"
          />
          <div className="mt-2 flex gap-2">
            <button className="btn-primary flex-1 !min-h-11" disabled={busy || !text.trim()} onClick={() => void add()}>
              {busy ? "Reading…" : "Add these skills"}
            </button>
            <button className="btn-quiet !min-h-11 !px-4 text-ink-soft" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button className="btn-quiet glass mt-3 !min-h-10 !px-4 !text-[14px]" onClick={() => setOpen(true)}>
          Paste my full skills list
        </button>
      )}
      {note && (
        <p role={note.ok ? "status" : "alert"} className={`mt-2 text-[13px] ${note.ok ? "text-success" : "text-danger"}`}>
          {note.ok ? <CheckIcon width={14} height={14} className="inline-block align-[-2px] mr-1" /> : null}
          {note.text}
        </p>
      )}
    </div>
  );
}
