/* GameForge engine - the frame loop (copied out of Rogue Tyrants
   [SEC-16]'s engine half, with [SEC-17]'s lesson baked in: a throwing
   update is logged, never allowed to freeze the loop).

   The loop starts exactly once, ever (a second start() must never stack a
   duplicate rAF chain - the RT bug). Games register update callbacks:

       Loop.start(dt => { ... });        // as many as you like
       Loop.start(Save.tick.bind(Save)); // the engine's own autosave hook

   dt is clamped to 0.1 s so a background tab's giant frame delta can never
   teleport game state. */
const Loop = {
  _on: false, _fns: [], _last: 0,

  start(fn) {
    if (typeof fn === 'function' && !this._fns.includes(fn)) this._fns.push(fn);
    if (this._on) return;
    this._on = true;
    this._last = performance.now();
    requestAnimationFrame(t => this._frame(t));
  },

  _frame(t) {
    requestAnimationFrame(tt => this._frame(tt));   // first, always: the loop never dies
    const dt = clamp((t - this._last) / 1000, 0, 0.1);
    this._last = t;
    for (const fn of this._fns) {
      try { fn(dt); }
      catch (e) { console.error('[loop] update threw - the loop continues', e); }
    }
  },
};
