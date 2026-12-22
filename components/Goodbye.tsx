"use client";

import { DEFAULT_AVATAR, type Avatar as AvatarData } from "@/lib/avatar";
import { Avatar } from "./Avatar";

/** The last screen: a warm send-off, then a clean reset for the next participant. */
export function Goodbye({
  user = null,
  careers,
  onSavePlan,
  onBack,
  onReset,
}: {
  user?: { username: string; avatar: AvatarData | null } | null;
  careers: string[];
  onSavePlan?: () => void;
  onBack: () => void;
  onReset: () => void;
}) {
  const shown = careers.slice(0, 3);
  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[520px] flex-col justify-center px-6 pb-10 pt-10 text-center">
      {user ? (
        <Avatar avatar={user.avatar ?? DEFAULT_AVATAR} size={130} className="mx-auto" title={`${user.username}'s avatar`} />
      ) : (
        <span aria-hidden="true" className="mx-auto text-[44px] leading-none">
          ✦
        </span>
      )}
      <h1 className="mt-5 font-serif text-[40px] leading-[1.08] tracking-[-0.02em]">
        Good luck out there{user ? `, ${user.username}` : ""}
      </h1>
      <p className="mt-5 text-[17px] leading-relaxed text-ink-soft">
        Thank you for exploring with me. Whichever path you take, whether it&rsquo;s one on your map or one you
        haven&rsquo;t discovered yet, I hope it leads to a life that feels like yours.
      </p>

      {shown.length > 0 && (
        <div className="glass mt-7 rounded-[26px] p-5 text-left">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Paths you might explore</p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {shown.map((c) => (
              <li key={c} className="text-[16px] font-semibold tracking-[-0.01em]">
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13.5px] leading-snug text-ink-soft">
            Start small: one conversation, one short course, one tiny project. You can always change direction.
          </p>
        </div>
      )}

      <p className="mt-7 font-serif text-[21px] leading-snug">
        Whenever you want to think things through again, Lumen will be here to guide you.
      </p>

      <div className="mt-8 flex flex-col gap-2">
        {onSavePlan && (
          <button className="btn-quiet glass w-full !min-h-[52px]" onClick={onSavePlan}>
            Save my plan to keep
          </button>
        )}
        <button className="btn-primary w-full" onClick={onReset}>
          Finish and reset for the next person
        </button>
        <button className="btn-quiet w-full !text-[13.5px] text-ink-soft" onClick={onBack}>
          ← Back to my map
        </button>
      </div>
      <p className="mt-4 text-[12.5px] text-ink-soft">Resetting clears everything from this device.</p>
    </main>
  );
}
