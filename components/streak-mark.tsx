'use client';

import { useState, type MouseEvent, type ReactNode } from 'react';

/** One mark per streak level. The most a player can win in a row is 5: 3 pool games, the semi-final and the final. */
const LEVELS: { min: number; name: string; icon: ReactNode }[] = [
  {
    min: 5,
    name: 'Unbeaten',
    // A gold 8-ball with a shine.
    icon: (
      <>
        <defs>
          <radialGradient id="streak-gold" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fff3c4" />
            <stop offset="0.45" stopColor="#e8c872" />
            <stop offset="1" stopColor="#8c6a2c" />
          </radialGradient>
        </defs>
        <circle cx="8" cy="8" r="7" fill="url(#streak-gold)" stroke="#5f461b" strokeWidth="0.75" />
        <circle cx="8" cy="8" r="3.2" fill="#fbf6e9" />
        <text x="8" y="10.1" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#22150c" fontFamily="Georgia, serif">
          8
        </text>
      </>
    ),
  },
  {
    min: 4,
    name: 'Running the table',
    // A triangle rack with balls in it.
    icon: (
      <>
        <path d="M8 1.5 15 14H1Z" fill="#1e4a2f" stroke="#a8823f" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="8" cy="6.6" r="1.7" fill="#f5c518" />
        <circle cx="6.2" cy="9.9" r="1.7" fill="#d62828" />
        <circle cx="9.8" cy="9.9" r="1.7" fill="#000" stroke="#555" strokeWidth="0.4" />
      </>
    ),
  },
  {
    min: 3,
    name: 'On a roll',
    // Two crossed cues with chalked tips.
    icon: (
      <>
        <path d="M2.5 2.5 13.5 13.5M13.5 2.5 2.5 13.5" stroke="#22150c" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M3.2 3.2 13 13M12.8 3.2 3 13" stroke="#e8c98f" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M9.5 9.5 13 13M6.5 9.5 3 13" stroke="#7a3b1c" strokeWidth="2" strokeLinecap="round" />
        <path d="M2.6 2.6 3.6 3.6M13.4 2.6 12.4 3.6" stroke="#3b82c4" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    min: 2,
    name: 'Chalked up',
    // A cube of blue cue chalk, with the dent the cue tip leaves on top.
    icon: (
      <>
        <path d="M8 1.5 14 4.5 8 7.5 2 4.5Z" fill="#7fb6e8" />
        <path d="M2 4.5 8 7.5V14.5L2 11.5Z" fill="#3b82c4" />
        <path d="M14 4.5 8 7.5V14.5L14 11.5Z" fill="#285e94" />
        <ellipse cx="8" cy="4.5" rx="2.6" ry="1.2" fill="#4d8fcf" />
      </>
    ),
  },
];

/**
 * Easter egg: a mark next to a player on a win streak. The mark changes as the streak grows.
 * Hover shows the streak. On a phone, a tap shows it, and does not open the match card the name sits in.
 */
export function StreakMark({ wins }: { wins: number }) {
  const [open, setOpen] = useState(false);
  const level = LEVELS.find((l) => wins >= l.min);
  if (!level) return null;
  const text = `${wins} wins in a row: ${level.name}`;

  function onClick(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setOpen((o) => !o);
  }

  return (
    <span
      role="img"
      aria-label={text}
      tabIndex={0}
      onClick={onClick}
      onBlur={() => setOpen(false)}
      className="group relative inline-flex shrink-0 align-[-0.15em] outline-none"
    >
      <svg viewBox="0 0 16 16" className="size-4 drop-shadow-[0_1px_0_rgb(0_0_0/0.6)]" aria-hidden>
        {level.icon}
      </svg>
      <span
        className={`pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-emerald-500 bg-zinc-950 px-2 py-1 text-xs font-normal text-zinc-100 shadow-lg group-hover:block group-focus-visible:block ${
          open ? 'block' : 'hidden'
        }`}
      >
        {text}
      </span>
    </span>
  );
}
