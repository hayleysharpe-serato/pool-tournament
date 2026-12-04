'use client';

import { useEffect, useState, type CSSProperties } from 'react';

/**
 * Easter egg: hold the mouse button still for 2 seconds to chalk the cue.
 * A chalk cube slides onto the cue tip, twists, then lifts off. The tip stays chalk blue for the rest of the visit.
 */
const HOLD_MS = 2000;
const MAX_MOVE_PX = 6;
const TWIST_MS = 1600;
/** When the twisting ends and the tip is blue (as a share of TWIST_MS). */
const CHALKED_AT = 0.72;

/** Dust specks: where each drifts to, and when it starts (ms). */
const DUST = [
  { x: -6, y: 14, delay: 380 },
  { x: 7, y: 12, delay: 540 },
  { x: -2, y: 18, delay: 700 },
  { x: 10, y: 16, delay: 860 },
  { x: -9, y: 10, delay: 980 },
];
/** While the button is down, the cue tip is this far up and left of the click point (see --cue-poke). */
const POKE_PX = 4;
const STORAGE_KEY = 'cue-chalked';

export function ChalkUp() {
  const [cube, setCube] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (sessionStorage.getItem(STORAGE_KEY)) root.classList.add('chalked');

    let timer: number | undefined;
    let start: { x: number; y: number } | null = null;
    const cancel = () => {
      window.clearTimeout(timer);
      start = null;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || root.classList.contains('chalked')) return;
      cancel();
      start = { x: e.clientX, y: e.clientY };
      const at = start;
      timer = window.setTimeout(() => {
        start = null;
        setCube(at);
        window.setTimeout(() => {
          root.classList.add('chalked');
          sessionStorage.setItem(STORAGE_KEY, '1');
        }, TWIST_MS * CHALKED_AT);
        window.setTimeout(() => setCube(null), TWIST_MS);
      }, HOLD_MS);
    };
    const onMove = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MAX_MOVE_PX) cancel();
    };

    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    return () => {
      cancel();
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
    };
  }, []);

  if (!cube) return null;
  // Seen from above, the cube covers the tip. Its centre sits on the tip, so it twists around it.
  return (
    <div aria-hidden className="pointer-events-none fixed z-50" style={{ left: cube.x - POKE_PX, top: cube.y - POKE_PX }}>
      {DUST.map((d, i) => (
        <span
          key={i}
          className="chalk-dust absolute -left-px -top-px size-[3px] rounded-full bg-[#7fb6e8] opacity-0"
          style={{ animationDelay: `${d.delay}ms`, '--dust-x': `${d.x}px`, '--dust-y': `${d.y}px` } as CSSProperties}
        />
      ))}
      <span className="chalk-on absolute -left-[9px] -top-[9px] block size-[18px] rounded-[3px] border border-[#1f4f80] bg-[linear-gradient(135deg,#8cc0ee,#3b82c4_55%,#2b6aa8)] shadow-[0_3px_4px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.35)]" />
    </div>
  );
}
