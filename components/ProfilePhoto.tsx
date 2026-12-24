import { UserIcon } from "./Icons";

/** A round profile photo, or the username's first letter when there's no photo. */
export function ProfilePhoto({
  photo,
  username,
  size,
  className = "",
}: {
  photo: string | null;
  username: string | null;
  size: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a local data URL; nothing for next/image to optimise
      <img
        src={photo}
        alt={username ? `${username}'s profile photo` : "Your profile photo"}
        style={style}
        className={`shrink-0 rounded-full object-cover ring-2 ring-white/90 ${className}`}
      />
    );
  }
  const initial = username?.trim()[0]?.toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: size * 0.42, background: "linear-gradient(135deg, #e2d9fb, #a8d5f5)" }}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-[#3d2f7a] ring-2 ring-white/90 ${className}`}
    >
      {initial ?? (
        <UserIcon width={size * 0.5} height={size * 0.5} />
      )}
    </span>
  );
}
