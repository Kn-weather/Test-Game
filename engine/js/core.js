/* GameForge engine - core utilities (copied out of Rogue Tyrants [SEC-14]'s
   engine half; the game-specific parts stayed behind). No DOM, no game
   vocabulary: formatting, rng, time. */
'use strict';

/* number formatting: 1234 -> 1.2K, 1500000 -> 1.5M ... */
function fmt(n) {
  n = Math.floor(n);
  if (Math.abs(n) < 1000) return String(n);
  const U = ['K','M','B','T','Qa','Qi','Sx','Sp'];
  let u = -1;
  while (Math.abs(n) >= 1000 && u < U.length - 1) { n /= 1000; u++; }
  return (Math.abs(n) >= 100 ? Math.floor(n) : Math.round(n * 10) / 10) + U[u];
}
function fmtSigned(n){ return (n >= 0 ? '+' : '') + fmt(n); }
function pct(x){ return Math.round(x * 100) + '%'; }

/* rng / picking. The indirections (__rngFn / __nowFn) exist so tests can
   force dice sequences and advance time; default behavior is Math.random
   and Date.now (the RT pattern). */
const __rngFn = { fn: Math.random };
const __nowFn = { fn: () => Date.now() };
const rnd = () => __rngFn.fn();
const R = (a, b) => a + rnd() * (b - a);
const RI = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const pick = arr => arr[RI(0, arr.length - 1)];
function weighted(items) { // [{w, ...}] - pick one by weight
  let tot = 0; for (const it of items) tot += it.w;
  let r = rnd() * tot;
  for (const it of items) { r -= it.w; if (r <= 0) return it; }
  return items[items.length - 1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => __nowFn.fn();
