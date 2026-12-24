import { matchBand, matchColor } from "@/lib/match";

/**
 * The match % as a progress ring: the ring fills to the % in a colour that follows it
 * (green for the closest matches through blue and purple to pink). The number and a word band
 * are always shown too, so it never relies on colour alone.
 */
export function MatchRing({
  percent,
  size = 58,
  showBand = true,
  className = "",
}: {
  percent: number | null;
  size?: number;
  /** Show "Close match" etc. under the ring. */
  showBand?: boolean;
  className?: string;
}) {
  const stroke = Math.max(4, Math.round(size * 0.1));
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = ((percent ?? 0) / 100) * circumference;
  const label = percent === null ? "Match not known yet" : `${percent}% match, ${matchBand(percent).toLowerCase()}`;
  const roomy = size >= 54;

  return (
    <span className={`inline-flex shrink-0 flex-col items-center ${className}`} role="img" aria-label={label}>
      <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(20,18,31,0.08)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={matchColor(percent)}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
          />
        </svg>
        <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="font-semibold tracking-[-0.02em] text-ink" style={{ fontSize: Math.round(size * (roomy ? 0.27 : 0.3)) }}>
            {percent === null ? "–" : `${percent}%`}
          </span>
          {roomy && (
            <span className="mt-0.5 font-medium text-ink-soft" style={{ fontSize: Math.max(9, Math.round(size * 0.16)) }}>
              match
            </span>
          )}
        </span>
      </span>
      {showBand && (
        <span aria-hidden="true" className="mt-1 whitespace-nowrap text-[11px] font-medium text-ink-soft">
          {matchBand(percent)}
        </span>
      )}
    </span>
  );
}
