"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Lumen's orb, made to play with while results load.
 * - Move a cursor or finger over it: the colours lean towards you.
 * - Press a colour: it swells from where you pressed.
 * - Keep holding: it spreads until it fills the whole orb.
 * - Let go: it shrinks back and the other colours return.
 * Keyboard: hold Space or Enter to spread the next colour.
 */

const COLORS = [
  { name: "pink", rgb: [244, 166, 198] },
  { name: "lavender", rgb: [184, 166, 243] },
  { name: "sky", rgb: [134, 196, 242] },
  { name: "mint", rgb: [142, 218, 182] },
  { name: "butter", rgb: [255, 222, 150] },
] as const;

/** Seconds of holding for a colour to take over the whole orb. */
const TAKEOVER_SECONDS = 1.6;

type Blob = { angle: number; orbit: number; speed: number; x: number; y: number; grow: number };

export function TouchOrb({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hint, setHint] = useState("Press and hold a colour");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let size = 0;
    let dpr = 1;
    const resize = () => {
      size = canvas.clientWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const blobs: Blob[] = COLORS.map((_, i) => ({
      angle: (i / COLORS.length) * Math.PI * 2,
      orbit: 0.26 + (i % 2) * 0.06,
      speed: (i % 2 ? 1 : -1) * (0.09 + i * 0.012),
      x: 0,
      y: 0,
      grow: 0,
    }));

    // Pointer state, in orb units (-1..1 from the centre).
    const lean = { x: 0, y: 0, tx: 0, ty: 0 };
    const press = { active: -1, x: 0, y: 0, held: 0, down: false };
    let keyColour = -1;
    let buzzed = false;
    let last = performance.now();
    let frame = 0;

    const toOrb = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((clientX - r.left) / r.width) * 2 - 1, y: ((clientY - r.top) / r.height) * 2 - 1 };
    };

    /** Which colour is strongest at this point: the nearest blob centre, weighted by size. */
    const colourAt = (x: number, y: number) => {
      let best = 0;
      let bestScore = -Infinity;
      blobs.forEach((b, i) => {
        const d = Math.hypot(b.x - x, b.y - y);
        const score = -d / (1 + b.grow);
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      });
      return best;
    };

    const start = (index: number, x: number, y: number) => {
      press.active = index;
      press.x = x;
      press.y = y;
      press.held = 0;
      press.down = true;
      buzzed = false;
      setHint(`${COLORS[index].name[0].toUpperCase()}${COLORS[index].name.slice(1)}… keep holding`);
    };
    const end = () => {
      if (!press.down) return;
      press.down = false;
      setHint("Press and hold a colour");
    };

    const onMove = (e: PointerEvent) => {
      const p = toOrb(e.clientX, e.clientY);
      lean.tx = Math.max(-1, Math.min(1, p.x));
      lean.ty = Math.max(-1, Math.min(1, p.y));
      if (press.down) {
        press.x = p.x;
        press.y = p.y;
      }
    };
    const onDown = (e: PointerEvent) => {
      const p = toOrb(e.clientX, e.clientY);
      if (Math.hypot(p.x, p.y) > 1) return;
      canvas.setPointerCapture(e.pointerId);
      start(colourAt(p.x, p.y), p.x, p.y);
    };
    const onUp = () => end();
    const onLeave = () => {
      lean.tx = 0;
      lean.ty = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "Enter") && !press.down) {
        e.preventDefault();
        keyColour = (keyColour + 1) % COLORS.length;
        const b = blobs[keyColour];
        start(keyColour, b.x, b.y);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") end();
    };
    const noMenu = (e: Event) => e.preventDefault();

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("keydown", onKeyDown);
    canvas.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("contextmenu", noMenu);

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || size === 0) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;

      lean.x += (lean.tx - lean.x) * Math.min(1, dt * 5);
      lean.y += (lean.ty - lean.y) * Math.min(1, dt * 5);
      if (press.down) press.held += dt;
      const target = press.down ? Math.min(press.held / TAKEOVER_SECONDS, 1) : 0;
      const takeover = press.active >= 0 ? blobs[press.active].grow : 0;
      if (press.down && target >= 1 && !buzzed) {
        buzzed = true;
        navigator.vibrate?.(12);
        setHint(`All ${COLORS[press.active].name}! Let go to mix it back`);
      }

      const R = size / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();

      // A body under the colours holds them together so it always reads as one round orb.
      // On white it's almost white. In dark mode it's a slowly turning rainbow, softly blurred, like the
      // orb on the home screen, so the orb glows on the dark page instead of looking like a flat disc.
      const dark = document.documentElement.dataset.theme === "dark";
      if (dark) {
        ctx.save();
        ctx.filter = `blur(${Math.round(R * 0.14)}px)`;
        const ring = ctx.createConicGradient(reduceMotion ? 0 : t * 0.25, R, R);
        const stops = [...COLORS, COLORS[0]];
        stops.forEach((c, i) => ring.addColorStop(i / (stops.length - 1), `rgb(${c.rgb.join(",")})`));
        ctx.fillStyle = ring;
        ctx.beginPath();
        ctx.arc(R, R, R * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const body = ctx.createRadialGradient(R * 0.8, R * 0.75, 0, R, R, R);
        body.addColorStop(0, "rgba(248, 245, 255, 0.95)");
        body.addColorStop(1, "rgba(236, 230, 252, 0.9)");
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(R, R, R, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw the pressed colour last so it spreads over the others.
      const order = blobs.map((_, i) => i).filter((i) => i !== press.active);
      if (press.active >= 0) order.push(press.active);

      for (const i of order) {
        const b = blobs[i];
        const isActive = i === press.active;
        // Ease towards the target: quick to grow, a little slower to settle back.
        const goal = isActive ? target : 0;
        b.grow += (goal - b.grow) * Math.min(1, dt * (goal > b.grow ? 3.2 : 2.4));
        if (!reduceMotion) b.angle += b.speed * dt * (1 - takeover * 0.8);

        const homeX = Math.cos(b.angle) * b.orbit + lean.x * 0.14;
        const homeY = Math.sin(b.angle) * b.orbit + lean.y * 0.14;
        // While growing, the colour moves to where it was pressed, then to the centre as it takes over.
        const pull = isActive ? Math.min(1, b.grow * 1.6) : 0;
        const toCentre = isActive ? b.grow * b.grow : 0;
        const pressX = press.x * (1 - toCentre);
        const pressY = press.y * (1 - toCentre);
        b.x = homeX + (pressX - homeX) * pull;
        b.y = homeY + (pressY - homeY) * pull;

        const breathe = reduceMotion ? 1 : 1 + Math.sin(t * 0.9 + i * 1.7) * 0.05;
        const radius = R * 0.58 * breathe * (1 + b.grow * 1.9);
        const fade = isActive ? 1 : 1 - takeover * 0.92;
        const [r, g, bl] = COLORS[i].rgb;
        const cx = R + b.x * R;
        const cy = R + b.y * R;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(${r},${g},${bl},${0.95 * fade})`);
        grad.addColorStop(0.55, `rgba(${r},${g},${bl},${0.6 * fade})`);
        grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shine, shifting opposite the pointer as if the orb were glass.
      const sx = R * (0.72 - lean.x * 0.12);
      const sy = R * (0.64 - lean.y * 0.12);
      const shine = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.6);
      shine.addColorStop(0, "rgba(255,255,255,0.85)");
      shine.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.arc(sx, sy, R * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Keep it round with a soft edge.
      ctx.globalCompositeOperation = "destination-in";
      const pulse = 1 + takeover * 0.03;
      const mask = ctx.createRadialGradient(R, R, R * 0.8 * pulse, R, R, R * 0.97);
      mask.addColorStop(0, "rgba(0,0,0,1)");
      mask.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = "source-over";
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("contextmenu", noMenu);
    };
  }, []);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative">
      {/* Soft coloured glow around the orb, shown in dark mode only (see .touch-orb-halo). */}
      <span aria-hidden="true" className="touch-orb-halo" />
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label="Lumen's orb. Press and hold a colour to spread it; let go to mix it back. With a keyboard, hold Space."
        className="aspect-square w-[min(72vw,300px)] cursor-pointer touch-none select-none rounded-full outline-none [-webkit-touch-callout:none] [-webkit-user-select:none] focus-visible:ring-2 focus-visible:ring-[#5b7cf7] focus-visible:ring-offset-4 relative"
      />
      </div>
      <p aria-hidden="true" className="mt-2 min-h-5 text-[13px] font-medium text-ink-soft">
        {hint}
      </p>
    </div>
  );
}
