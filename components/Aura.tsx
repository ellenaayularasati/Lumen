export function AuraBackground({ tone }: { tone: "light" | "dusk" }) {
  return (
    <div className="aura-bg" data-tone={tone} aria-hidden="true">
      <div className="aura-blob b1" />
      <div className="aura-blob b2" />
      <div className="aura-blob b3" />
      <div className="aura-blob b4" />
      <div className="aura-veil" />
    </div>
  );
}

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

export function AuraOrb({ state, className = "" }: { state: OrbState; className?: string }) {
  return (
    <div className={`orb ${className}`} data-state={state} aria-hidden="true">
      <div className="orb-layer orb-halo" />
      <div className="orb-layer orb-core" />
      <div className="orb-layer orb-shine" />
    </div>
  );
}
