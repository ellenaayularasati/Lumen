import { useId } from "react";

/**
 * Lumen's little mascot: a soft glowing orb (the same aura colours as the orb on the
 * welcome screen) with a face. It blinks now and then, unless reduced motion is on.
 */
export function LumenBuddy({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={`lumen-buddy shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${id}-pink`} cx="28%" cy="72%" r="60%">
          <stop offset="0" stopColor="#ffb3cf" />
          <stop offset="1" stopColor="#ffb3cf" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-sky`} cx="78%" cy="30%" r="60%">
          <stop offset="0" stopColor="#9fd3ff" />
          <stop offset="1" stopColor="#9fd3ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-mint`} cx="80%" cy="80%" r="55%">
          <stop offset="0" stopColor="#a6ecc8" />
          <stop offset="1" stopColor="#a6ecc8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-glow`} cx="40%" cy="34%" r="45%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Body: lavender base with pink, sky and mint light mixed in. */}
      <circle cx="24" cy="25" r="20" fill="#cbbdff" />
      <circle cx="24" cy="25" r="20" fill={`url(#${id}-pink)`} />
      <circle cx="24" cy="25" r="20" fill={`url(#${id}-sky)`} />
      <circle cx="24" cy="25" r="20" fill={`url(#${id}-mint)`} />
      <circle cx="24" cy="25" r="20" fill={`url(#${id}-glow)`} />
      {/* Face */}
      <g className="lumen-buddy-eyes" fill="#2a2440">
        <ellipse cx="18.5" cy="24" rx="2.2" ry="3" />
        <ellipse cx="29.5" cy="24" rx="2.2" ry="3" />
      </g>
      <path d="M20.5 30.5q3.5 2.6 7 0" stroke="#2a2440" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <circle cx="14.5" cy="29" r="2" fill="#ff8fb8" opacity="0.55" />
      <circle cx="33.5" cy="29" r="2" fill="#ff8fb8" opacity="0.55" />
      {/* A little spark of light */}
      <path d="M40 4.5l1.1 2.9 2.9 1.1-2.9 1.1L40 12.5l-1.1-2.9-2.9-1.1 2.9-1.1z" fill="#ffd66b" />
    </svg>
  );
}
