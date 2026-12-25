import { OUTLOOK_LABELS, type Outlook } from "@/lib/schemas";

const TINT: Record<Outlook, string> = {
  growing: "bg-mint-soft text-mint-ink",
  in_demand: "bg-mint-soft text-mint-ink",
  well_paid: "bg-cream-soft text-cream-ink",
  competitive: "bg-black/[0.06] text-ink",
  changing_with_ai: "bg-black/[0.06] text-ink",
  shrinking: "bg-pink-soft text-pink-ink",
};

/** Small label for a career or major's general outlook. Renders nothing when there isn't one. */
export function OutlookTag({ outlook, className = "" }: { outlook?: Outlook | null; className?: string }) {
  if (!outlook) return null;
  return (
    <span
      title="General trend, not live job data. It varies by country and employer."
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TINT[outlook]} ${className}`}
    >
      {OUTLOOK_LABELS[outlook]}
    </span>
  );
}
