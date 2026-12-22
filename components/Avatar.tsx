"use client";

import { useId } from "react";
import { EYE_HEX, HAIR_HEX, SKIN_HEX, type Avatar as AvatarData } from "@/lib/avatar";

// A hand-drawn style chibi head built from simple shapes. A light displacement
// filter wobbles the outlines so they look sketched in crayon.

const LINE = "#4b4950";
const BLUSH = "#f5a3b7";

type Props = { avatar: AvatarData; size?: number; className?: string; title?: string };

export function Avatar({ avatar, size = 160, className = "", title }: Props) {
  const uid = useId().replace(/:/g, "");
  const rough = `rough-${uid}`;
  const hair = HAIR_HEX[avatar.hairColor];
  const skin = SKIN_HEX[avatar.skin];
  const iris = EYE_HEX[avatar.eyes];
  const stroke = { stroke: LINE, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

  return (
    <svg
      viewBox="0 0 200 220"
      width={size}
      height={(size * 220) / 200}
      className={className}
      role="img"
      aria-label={title ?? "Profile avatar"}
    >
      <defs>
        <filter id={rough} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="2.6" />
        </filter>
        <filter id={`${rough}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>

      <g filter={`url(#${rough})`}>
        <BackHair style={avatar.hair} color={hair} stroke={stroke} />

        {/* Ears and face */}
        <circle cx="40" cy="126" r="13" fill={skin} {...stroke} />
        <circle cx="160" cy="126" r="13" fill={skin} {...stroke} />
        {/* Wide face with flat-ish cheeks and a soft, broad jaw rather than a round ball. */}
        <path
          d="M40 104 C40 82 62 76 100 76 C138 76 160 82 160 104 L160 132 C160 158 140 170 100 170 C60 170 40 158 40 132 Z"
          fill={skin}
          {...stroke}
        />

        {/* Soft blush and a tiny nose */}
        <g filter={`url(#${rough}-soft)`}>
          <ellipse cx="64" cy="146" rx="16" ry="8.5" fill={BLUSH} opacity="0.6" />
          <ellipse cx="136" cy="146" rx="16" ry="8.5" fill={BLUSH} opacity="0.6" />
        </g>
        <path d="M99 140 q1.5 1.2 3 0" fill="none" {...stroke} strokeWidth={1.8} />

        <Eyes shape={avatar.eyeShape ?? "round"} iris={iris} uid={uid} />
        <Mouth expression={avatar.expression} stroke={stroke} />

        <Bangs style={avatar.hair} color={hair} stroke={stroke} />
        <Accessory kind={avatar.accessory} hair={avatar.hair} stroke={stroke} />
      </g>
    </svg>
  );
}

type Stroke = { stroke: string; strokeWidth: number; strokeLinejoin: "round"; strokeLinecap: "round" };

function BackHair({ style, color, stroke }: { style: AvatarData["hair"]; color: string; stroke: Stroke }) {
  const cap = <path d="M36 128 C28 66 62 32 100 32 C138 32 172 66 164 128 Z" fill={color} {...stroke} />;
  switch (style) {
    case "long":
      return (
        <>
          <path d="M40 96 L30 206 L38 199 L45 208 L52 199 L58 205 L62 150 Z" fill={color} {...stroke} />
          <path d="M160 96 L170 206 L162 199 L155 208 L148 199 L142 205 L138 150 Z" fill={color} {...stroke} />
          {cap}
          <path d="M44 150 L40 196 M152 150 L157 196" fill="none" {...stroke} strokeWidth={1.5} opacity="0.5" />
        </>
      );
    case "bob":
      return <path d="M30 160 C22 70 60 30 100 30 C140 30 178 70 170 160 C160 166 150 160 146 150 L54 150 C50 160 40 166 30 160 Z" fill={color} {...stroke} />;
    case "buns":
      return (
        <>
          <circle cx="50" cy="52" r="24" fill={color} {...stroke} />
          <circle cx="150" cy="52" r="24" fill={color} {...stroke} />
          {cap}
        </>
      );
    case "braids":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <ellipse cx={44 - i * 3} cy={146 + i * 15} rx="9" ry="9" fill={color} {...stroke} />
              <ellipse cx={156 + i * 3} cy={146 + i * 15} rx="9" ry="9" fill={color} {...stroke} />
            </g>
          ))}
          <path d="M28 196 l4 14 l4 -8 l4 8 l3 -14 Z" fill={color} {...stroke} />
          <path d="M172 196 l-4 14 l-4 -8 l-4 8 l-3 -14 Z" fill={color} {...stroke} />
          {cap}
        </>
      );
    case "short":
    case "spiky":
      return <path d="M38 116 C32 62 64 34 100 34 C136 34 168 62 162 116 Z" fill={color} {...stroke} />;
    case "curly":
      return (
        <>
          {[
            [46, 104, 14],
            [154, 104, 14],
            [50, 76, 17],
            [150, 76, 17],
            [70, 52, 19],
            [130, 52, 19],
            [100, 42, 21],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={color} {...stroke} />
          ))}
          <path d="M40 112 C36 66 64 40 100 40 C136 40 164 66 160 112 Z" fill={color} />
        </>
      );
    case "pigtails":
      return (
        <>
          <path d="M46 140 C30 156 22 180 34 204 C40 196 44 196 48 202 C46 182 52 164 58 150 Z" fill={color} {...stroke} />
          <path d="M154 140 C170 156 178 180 166 204 C160 196 156 196 152 202 C154 182 148 164 142 150 Z" fill={color} {...stroke} />
          {cap}
        </>
      );
  }
}

/** Blunt fringe across the forehead, like the reference style. */
function Bangs({ style, color, stroke }: { style: AvatarData["hair"]; color: string; stroke: Stroke }) {
  if (style === "short") {
    // Side-swept crop that shows some forehead.
    return (
      <>
        <path
          d="M40 114 C36 62 66 38 100 38 C134 38 164 62 160 114 C157 102 152 94 144 90 C124 86 104 96 80 88 C62 90 48 100 40 114 Z"
          fill={color}
          {...stroke}
        />
        <path d="M84 62 C96 72 116 78 136 76 M70 70 C82 80 96 86 110 88" fill="none" {...stroke} strokeWidth={1.4} opacity="0.45" />
      </>
    );
  }
  if (style === "spiky") {
    return (
      <path
        d="M40 112 C36 82 42 62 52 50 L48 34 L66 42 L70 24 L84 36 L94 18 L104 34 L118 20 L122 38 L138 30 L136 46 L152 44 C160 60 164 84 160 112 C156 100 150 94 142 92 L132 100 L124 90 L112 99 L102 89 L90 99 L80 90 L70 99 L60 92 C50 96 44 102 40 112 Z"
        fill={color}
        {...stroke}
      />
    );
  }
  if (style === "curly") {
    return (
      <>
        {[
          [56, 92, 12],
          [76, 88, 12],
          [98, 86, 12],
          [120, 88, 12],
          [142, 92, 12],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={color} {...stroke} />
        ))}
      </>
    );
  }
  return (
    <>
      <path
        d="M40 120 C36 64 66 36 100 36 C134 36 164 64 160 120 C156 110 152 104 146 101 L54 101 C48 104 44 110 40 120 Z"
        fill={color}
        {...stroke}
      />
      <path d="M72 84 L70 100 M92 80 L91 100 M112 80 L113 100 M132 84 L134 100" fill="none" {...stroke} strokeWidth={1.4} opacity="0.45" />
    </>
  );
}

type EyeProps = { id: string; cx: number; cy: number; iris: string; side: -1 | 1 };

/** Eye shapes commonly offered in avatar makers. `side` is -1 for the left eye, 1 for the right. */
function Eyes({ shape, iris, uid }: { shape: AvatarData["eyeShape"]; iris: string; uid: string }) {
  const left = { id: `${uid}-l`, cx: 72, cy: 126, iris, side: -1 as const };
  const right = { id: `${uid}-r`, cx: 128, cy: 126, iris, side: 1 as const };
  const Shape = { round: RoundEye, almond: AlmondEye, dot: DotEye, sparkly: SparklyEye, happy: HappyEye, sleepy: SleepyEye, wink: RoundEye }[shape];
  return (
    <>
      <Shape {...left} />
      {shape === "wink" ? <HappyEye {...right} /> : <Shape {...right} />}
    </>
  );
}

function RoundEye({ cx, cy, iris }: EyeProps) {
  return (
    <>
      <circle cx={cx} cy={cy} r="13" fill="#fff" stroke={LINE} strokeWidth={2.4} />
      <circle cx={cx} cy={cy + 1.5} r="8.5" fill={iris} />
      <circle cx={cx} cy={cy + 1.5} r="4.2" fill="#1f1e24" />
      <circle cx={cx - 3} cy={cy - 2} r="2.6" fill="#fff" />
      <circle cx={cx + 3} cy={cy + 4.5} r="1.2" fill="#fff" />
    </>
  );
}

function AlmondEye({ id, cx, cy, iris, side }: EyeProps) {
  // Lifted at the outer corner.
  const outer = cx + side * 17;
  const inner = cx - side * 16;
  const shape = `M${inner} ${cy + 1} Q${cx} ${cy - 14} ${outer} ${cy - 3} Q${cx + side * 2} ${cy + 12} ${inner} ${cy + 1} Z`;
  return (
    <>
      <clipPath id={id}>
        <path d={shape} />
      </clipPath>
      <path d={shape} fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={cy} r="8.5" fill={iris} />
        <circle cx={cx} cy={cy} r="4" fill="#1f1e24" />
        <circle cx={cx - 2.5} cy={cy - 3} r="2.2" fill="#fff" />
      </g>
      <path d={shape} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
      {/* Heavier upper lid with a little flick at the outer corner */}
      <path
        d={`M${inner} ${cy + 1} Q${cx} ${cy - 14} ${outer} ${cy - 3} l${side * 4} -3`}
        fill="none"
        stroke={LINE}
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function DotEye({ cx, cy, iris }: EyeProps) {
  return (
    <>
      <ellipse cx={cx} cy={cy} rx="6" ry="7.5" fill={iris} />
      <ellipse cx={cx} cy={cy} rx="6" ry="7.5" fill="#1f1e24" opacity="0.45" />
      <circle cx={cx - 2} cy={cy - 3} r="1.8" fill="#fff" />
    </>
  );
}

function SparklyEye({ id, cx, cy, iris }: EyeProps) {
  return (
    <>
      <clipPath id={id}>
        <ellipse cx={cx} cy={cy} rx="13.5" ry="16" />
      </clipPath>
      <ellipse cx={cx} cy={cy} rx="13.5" ry="16" fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <ellipse cx={cx} cy={cy + 2} rx="11" ry="14" fill={iris} />
        {/* Darker top half, lighter bottom, like glossy anime eyes */}
        <ellipse cx={cx} cy={cy - 6} rx="11" ry="8" fill="#1f1e24" opacity="0.35" />
        <ellipse cx={cx} cy={cy + 2} rx="5" ry="6.5" fill="#1f1e24" opacity="0.7" />
        <ellipse cx={cx} cy={cy + 11} rx="7" ry="3.5" fill="#fff" opacity="0.25" />
      </g>
      <ellipse cx={cx - 4} cy={cy - 5} rx="3.6" ry="4.4" fill="#fff" />
      <circle cx={cx + 4.5} cy={cy + 5} r="1.8" fill="#fff" />
      <ellipse cx={cx} cy={cy} rx="13.5" ry="16" fill="none" stroke={LINE} strokeWidth={1.8} />
      {/* Thick upper lid following the top of the eye */}
      <path d={`M${cx - 13.5} ${cy - 1} A13.5 16 0 0 1 ${cx + 13.5} ${cy - 1}`} fill="none" stroke={LINE} strokeWidth={3.8} strokeLinecap="round" />
    </>
  );
}

function HappyEye({ cx, cy }: EyeProps) {
  return <path d={`M${cx - 12} ${cy + 4} Q${cx} ${cy - 11} ${cx + 12} ${cy + 4}`} fill="none" stroke={LINE} strokeWidth={3.4} strokeLinecap="round" />;
}

function SleepyEye({ id, cx, cy, iris }: EyeProps) {
  const lid = cy - 1;
  const shape = `M${cx - 14} ${lid} L${cx + 14} ${lid} A14 11 0 0 1 ${cx - 14} ${lid} Z`;
  return (
    <>
      <clipPath id={id}>
        <path d={shape} />
      </clipPath>
      <path d={shape} fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={lid + 3} r="8" fill={iris} />
        <circle cx={cx} cy={lid + 3} r="3.8" fill="#1f1e24" />
      </g>
      <path d={shape} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
      <path d={`M${cx - 15} ${lid} L${cx + 15} ${lid}`} stroke={LINE} strokeWidth={3.4} strokeLinecap="round" />
    </>
  );
}


function Mouth({ expression, stroke }: { expression: AvatarData["expression"]; stroke: Stroke }) {
  switch (expression) {
    case "calm":
      return <path d="M96 154 Q100 155.5 104 154" fill="none" {...stroke} strokeWidth={2} />;
    case "smile":
      return <path d="M92 151 Q100 160 108 151" fill="none" {...stroke} strokeWidth={2.2} />;
    case "surprised":
      return <ellipse cx="100" cy="155" rx="3.4" ry="4.3" fill="#c9667e" {...stroke} strokeWidth={1.8} />;
    case "pout":
      return <path d="M96 156 Q100 151 104 156" fill="none" {...stroke} strokeWidth={2} />;
  }
}

function Accessory({ kind, hair, stroke }: { kind: AvatarData["accessory"]; hair: AvatarData["hair"]; stroke: Stroke }) {
  switch (kind) {
    case "none":
      return null;
    case "headband": {
      // Polka-dot band following the top of the head.
      const dots = Array.from({ length: 9 }, (_, i) => {
        const t = (i + 0.5) / 9;
        const x = bezier(t, 44, 56, 144, 156);
        const y = bezier(t, 88, 44, 44, 88);
        return <circle key={i} cx={x} cy={y + (i % 2 ? 3 : -3)} r="2.6" fill={LINE} />;
      });
      return (
        <>
          <path d="M44 88 C56 44 144 44 156 88" fill="none" stroke={LINE} strokeWidth={21} strokeLinecap="round" />
          <path d="M44 88 C56 44 144 44 156 88" fill="none" stroke="#fffdfb" strokeWidth={16.5} strokeLinecap="round" />
          {dots}
        </>
      );
    }
    case "beanie": {
      const stars = [
        [70, 58],
        [100, 48],
        [130, 58],
        [86, 78],
        [116, 78],
      ];
      return (
        <>
          <path d="M44 46 L50 18 L70 36 Z" fill="#2f2f35" {...stroke} />
          <path d="M156 46 L150 18 L130 36 Z" fill="#2f2f35" {...stroke} />
          <path d="M36 96 C32 50 62 26 100 26 C138 26 168 50 164 96 Z" fill="#2f2f35" {...stroke} />
          {stars.map(([x, y], i) => (
            <path key={i} d={star(x, y, 7)} fill="#6fb6f0" />
          ))}
        </>
      );
    }
    case "strawberry":
      return (
        <>
          <path d="M126 82 L148 74" stroke="#f3d35b" strokeWidth={6} strokeLinecap="round" />
          <path d="M126 82 L148 74" stroke={LINE} strokeWidth={1.2} strokeLinecap="round" opacity="0.5" />
          <path d="M48 62 C40 74 52 92 62 94 C74 90 82 74 74 62 C66 56 56 56 48 62 Z" fill="#f28ca0" {...stroke} />
          <path d="M52 60 L58 52 L61 58 L66 51 L70 60 Z" fill="#8fd18b" {...stroke} strokeWidth={1.8} />
          {[
            [56, 70],
            [66, 70],
            [60, 79],
            [69, 80],
            [55, 84],
          ].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="1.2" ry="1.8" fill="#fff3a8" />
          ))}
        </>
      );
    case "headphones":
      return (
        <>
          <path d="M38 118 C30 48 170 48 162 118" fill="none" stroke={LINE} strokeWidth={14} strokeLinecap="round" />
          <path d="M38 118 C30 48 170 48 162 118" fill="none" stroke="#d6c9f3" strokeWidth={10} strokeLinecap="round" />
          <ellipse cx="38" cy="126" rx="15" ry="21" fill="#d6c9f3" {...stroke} />
          <ellipse cx="162" cy="126" rx="15" ry="21" fill="#d6c9f3" {...stroke} />
          <Flower x={38} y={126} />
          <Flower x={162} y={126} />
        </>
      );
    case "bonnet": {
      const scallops = Array.from({ length: 10 }, (_, i) => {
        const x = 40 + i * 13.3;
        return `${i === 0 ? "M" : ""}${x} 92 q6.6 10 13.3 0`;
      }).join(" ");
      return (
        <>
          <path d="M34 96 C30 44 64 22 100 22 C136 22 170 44 166 96 Z" fill="#fff8fb" {...stroke} />
          <path d={`${scallops}`} fill="#fff8fb" {...stroke} strokeWidth={2} />
          <path d="M58 42 L58 92 M80 30 L80 92 M100 26 L100 92 M120 30 L120 92 M142 42 L142 92 M40 70 L160 70 M44 52 L156 52" stroke="#f6c5d6" strokeWidth={1.6} opacity="0.8" />
          <path d="M56 70 c-4 -6 -12 -2 -8 4 l8 8 l8 -8 c4 -6 -4 -10 -8 -4 Z" fill="#f28ca0" {...stroke} strokeWidth={1.6} />
        </>
      );
    }
    case "bows": {
      const y = hair === "braids" || hair === "pigtails" ? 140 : 108;
      return (
        <>
          <Bow x={38} y={y} />
          <Bow x={162} y={y} />
        </>
      );
    }
  }
}

function Bow({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x} ${y} l-12 -8 l0 16 Z M${x} ${y} l12 -8 l0 16 Z`} fill="#f9c4d4" stroke={LINE} strokeWidth={1.8} strokeLinejoin="round" />
      <path d={`M${x - 2} ${y + 2} l-5 16 M${x + 2} ${y + 2} l5 16`} stroke="#f2a2ba" strokeWidth={3} strokeLinecap="round" />
      <circle cx={x} cy={y} r="3" fill="#f2a2ba" stroke={LINE} strokeWidth={1.4} />
    </g>
  );
}

function Flower({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((deg) => {
        const r = (deg * Math.PI) / 180;
        return <circle key={deg} cx={x + Math.cos(r) * 4.5} cy={y + Math.sin(r) * 4.5} r="3.4" fill="#fff" stroke={LINE} strokeWidth={1} />;
      })}
      <circle cx={x} cy={y} r="2.4" fill="#f5d36b" />
    </g>
  );
}

function bezier(t: number, a: number, b: number, c: number, d: number) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

function star(cx: number, cy: number, r: number) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + Math.cos(a) * radius).toFixed(1)} ${(cy + Math.sin(a) * radius).toFixed(1)}`;
  });
  return `M${points.join(" L")} Z`;
}
