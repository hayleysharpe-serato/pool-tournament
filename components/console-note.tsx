'use client';

import { useEffect } from 'react';

/** Easter egg: a pool table with scattered balls, for anyone who opens the browser developer tools. */
const WIDTH = 31;
const HEIGHT = 9;
const POCKET_COLS = [0, (WIDTH - 1) / 2, WIDTH - 1];

const WOOD = '#5a3c22';
const FELT = '#1e4a2f';
const BALLS = [
  '#f5c518', // 1 yellow
  '#1f4fbf', // 2 blue
  '#d62828', // 3 red
  '#6a2c91', // 4 purple
  '#f77f00', // 5 orange
  '#2fae5b', // 6 green
  '#8b1e1e', // 7 maroon
  '#000000', // 8 black
  '#fbf6e9', // cue ball
];

const cell = (bg: string, fg = bg) => `background:${bg};color:${fg};font-family:monospace;font-size:14px;line-height:1.1`;

/** Places each ball on a free felt square, not touching another ball. */
function scatter(): Map<string, string> {
  const taken = new Map<string, string>();
  for (const colour of BALLS) {
    for (let tries = 0; tries < 200; tries++) {
      const row = 1 + Math.floor(Math.random() * (HEIGHT - 2));
      const col = 2 + Math.floor(Math.random() * (WIDTH - 4));
      let clear = true;
      for (let r = row - 1; r <= row + 1; r++) for (let c = col - 2; c <= col + 2; c++) if (taken.has(`${r},${c}`)) clear = false;
      if (clear) {
        taken.set(`${row},${col}`, colour);
        break;
      }
    }
  }
  return taken;
}

function table(): [string, string[]] {
  const balls = scatter();
  let text = '';
  const styles: string[] = [];
  for (let row = 0; row < HEIGHT; row++) {
    if (row > 0) text += '\n';
    const rail = row === 0 || row === HEIGHT - 1;
    for (let col = 0; col < WIDTH; col++) {
      const side = col === 0 || col === WIDTH - 1;
      const ball = balls.get(`${row},${col}`);
      text += '%c';
      if (rail && POCKET_COLS.includes(col)) {
        text += '●';
        styles.push(cell(WOOD, '#000'));
      } else if (rail || side) {
        text += ' ';
        styles.push(cell(WOOD));
      } else if (ball) {
        text += '●';
        styles.push(cell(FELT, ball));
      } else {
        text += ' ';
        styles.push(cell(FELT));
      }
    }
  }
  return [text, styles];
}

let shown = false;

export function ConsoleNote() {
  useEffect(() => {
    if (shown) return;
    shown = true;
    const [text, styles] = table();
    console.log(text, ...styles);
  }, []);
  return null;
}
