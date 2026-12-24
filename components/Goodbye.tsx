"use client";

import { ProfilePhoto } from "./ProfilePhoto";
import { ArrowLeftIcon } from "./Icons";

/** The last screen: a warm send-off. Refreshing the page starts over as a new person. */
export function Goodbye({
  user = null,
  careers,
  onBack,
}: {
  user?: { username: string; photo: string | null } | null;
  careers: string[];
  onBack: () => void;
}) {
  const shown = careers.slice(0, 3);
  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[520px] flex-col justify-center px-6 pb-10 pt-10 text-center">
      {user ? (
        <ProfilePhoto photo={user.photo} username={user.username} size={120} className="mx-auto" />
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

      <div className="mt-8">
        <button className="btn-quiet w-full !text-[13.5px] text-ink-soft" onClick={onBack}>
          <ArrowLeftIcon width={15} height={15} className="inline-block shrink-0 align-[-3px] mr-1" />Back to my map
        </button>
      </div>
    </main>
  );
}
