'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

/** Easter egg: 8 clicks on the 8-ball inside this time roll it into a pocket at the end of the header. */
const CLICKS_TO_SINK = 8;
const CLICK_WINDOW_MS = 4000;

/** Ball radius in px (size-7). The number spot travels this far from the centre as the ball turns. */
const RADIUS = 14;
const SPOT_TRAVEL = 9;

function tween(ms: number, onFrame: (t: number) => void): Promise<void> {
  return new Promise((done) => {
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      onFrame(t);
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Slows down but still has some speed at the end, so it rolls into the pocket. */
const rollIn = (t: number) => t * (1.6 - 0.6 * t);
/** Slows to a stop, for the ball coming back. */
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The site name and 8-ball logo, with a hidden pocket at the right end of the header. */
export function Brand() {
  const ball = useRef<HTMLSpanElement>(null);
  const spot = useRef<HTMLSpanElement>(null);
  const pocket = useRef<HTMLSpanElement>(null);
  const clicks = useRef<number[]>([]);
  const busy = useRef(false);
  const [pocketOpen, setPocketOpen] = useState(false);

  /** Puts the ball x px from home. The spot turns with the ball: it slides across and narrows near the edge. */
  function place(x: number, scale = 1, light = 1) {
    const turn = x / RADIUS;
    ball.current!.style.transform = `translateX(${x}px) scale(${scale})`;
    ball.current!.style.filter = light < 1 ? `brightness(${light})` : '';
    spot.current!.style.transform = `translateX(${Math.sin(turn) * SPOT_TRAVEL}px) scaleX(${Math.max(0, Math.cos(turn))})`;
  }

  async function sink() {
    const b = ball.current!.getBoundingClientRect();
    const p = pocket.current!.getBoundingClientRect();
    const dx = p.left + p.width / 2 - (b.left + b.width / 2);

    setPocketOpen(true);
    await tween(Math.max(700, Math.abs(dx) * 2.2), (t) => place(dx * rollIn(t)));
    // Drop: the ball falls into the pocket, getting smaller and darker.
    await tween(250, (t) => place(dx, 1 - 0.5 * t, 1 - 0.8 * t));
    ball.current!.style.visibility = 'hidden';
    await wait(1200);
    setPocketOpen(false);

    // Back: roll in from off the left edge of the screen.
    const from = -(b.left + b.width + 20);
    place(from);
    ball.current!.style.visibility = '';
    await tween(900, (t) => place(from * (1 - easeOut(t))));
    place(0);
  }

  function onClick() {
    if (busy.current || !ball.current || !spot.current || !pocket.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = Date.now();
    clicks.current = [...clicks.current.filter((t) => now - t < CLICK_WINDOW_MS), now];
    if (clicks.current.length < CLICKS_TO_SINK) return;
    clicks.current = [];
    busy.current = true;
    sink().finally(() => {
      busy.current = false;
    });
  }

  return (
    <>
      <Link href="/" className="flex items-center gap-2" onClick={onClick}>
        <span
          ref={ball}
          aria-hidden
          className="relative z-10 inline-flex size-7 items-center justify-center overflow-hidden rounded-full bg-black ring-2 ring-emerald-500"
        >
          <span
            ref={spot}
            className="inline-flex size-3.5 items-center justify-center rounded-full bg-zinc-50 text-[0.55rem] font-bold leading-none text-black"
          >
            8
          </span>
        </span>
        <span className="font-gothic text-3xl leading-none">Cue Point</span>
      </Link>
      <span
        ref={pocket}
        aria-hidden
        className={`ml-auto size-8 rounded-full bg-black shadow-[inset_0_3px_6px_rgb(0_0_0/0.9)] ring-2 ring-zinc-800 transition-transform duration-200 ${
          pocketOpen ? 'scale-100' : 'scale-0'
        }`}
      />
    </>
  );
}
