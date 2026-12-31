/* Test Game - the prompt stream engine. Buying a prompt spends tokens,
   fills the context window and streams code words into the log; a
   hallucination can stall it (20% of progress knocked off) until
   Regenerate clears it (the diff reviewer does it automatically). */

'use strict';

function startPrompt(id) {
  const p = P(id);
  if (!p || S.owned[id]) return;
  if (S.stream) { logLine(DATA.copy.log.busy, 'dim'); sfx('cue_buy'); return; }
  if (S.tokens < p.cost) return;
  if (S.context + p.context > contextCap()) {
    logLine(DATA.copy.log.context_full, 'dim');
    return;
  }
  S.tokens -= p.cost;
  S.context += p.context;
  S.stream = { id, progress: 0, words: 0, hal: false, halT: 0 };
  logLine('> ' + p.name, 'good');
  renderStream(); renderHUD(); renderShop(); saveSoon();
}

function updateStream(dt) {
  const st = S.stream;
  if (!st) return;
  const p = P(st.id);
  if (st.hal) {                                   // frozen until Regenerate
    st.halT += dt;
    if (has('diff_reviewer') && st.halT >= DATA.balance.hallucination.reviewer_delay) {
      logLine(DATA.copy.log.auto_regen, 'good');
      regenerate(true);
    }
    return;
  }
  st.progress += (dt * streamSpeed() / p.seconds) * 100;
  /* stream the prompt's script words into the log as it advances */
  const want = Math.min(p.script.length,
    Math.floor(p.script.length * st.progress / 100));
  while (st.words < want) logLine('  ' + p.script[st.words++], 'dim');
  /* hallucination roll: base rate, prompt bias, perk lock, context spike */
  const ctxRatio = S.context / contextCap();
  const spike = ctxRatio > DATA.balance.context.spike_at ? DATA.balance.context.spike_mult : 1;
  const rate = DATA.balance.hallucination.base_rate * p.hall * hallRateMult() * spike;
  if (rnd() < rate * dt) triggerHallucination();
  if (st.progress >= 100) completePrompt();
}

function triggerHallucination() {
  const st = S.stream;
  st.hal = true; st.halT = 0;
  st.progress *= (1 - DATA.balance.hallucination.stall_pct);
  const glitch = pick(DATA.copy.hallucinations.glitches);
  logLine(glitch, 'glitch');
  sfx('cue_hall');
  renderStream();
}

function regenerate(auto) {
  const st = S.stream;
  if (!st || !st.hal) return;
  st.hal = false; st.halT = 0;
  logLine(DATA.copy.log.regenerated, 'good');
  sfx('cue_regen');
  renderStream();
}

function completePrompt() {
  const id = S.stream.id;
  S.stream = null;
  S.owned[id] = true;
  applyFeature(id);
  logLine(P(id).flavor, 'good');
  sfx('cue_unlock');
  renderStream(); renderHUD(); renderShop(); saveSoon();
}

/* what each prompt literally turns on in the live page */
function applyFeature(id) {
  const frame = document.getElementById('frame');
  if (id === 'basic_css') frame.classList.remove('raw');
  else frame.classList.add('has-' + id);
  if (id === 'background_music') musicSync();
  if (id === 'refactor') document.getElementById('perks-wrap').classList.remove('hidden');
  if (id === 'mini_clicker') document.getElementById('preview').classList.remove('hidden');
  if (id === 'ship_it') victorySequence();
}

/* re-derive every era class from owned prompts (boot / load / fork) */
function recomputeEra() {
  const frame = document.getElementById('frame');
  frame.classList.remove('raw');
  for (const id of Object.keys(DATA.prompts)) frame.classList.remove('has-' + id);
  if (!S.owned.basic_css) frame.classList.add('raw');
  for (const id of Object.keys(S.owned)) {
    if (id === 'basic_css') continue;
    frame.classList.add('has-' + id);
  }
  document.getElementById('perks-wrap').classList.toggle('hidden', !S.owned.refactor);
  document.getElementById('preview').classList.toggle('hidden', !S.owned.mini_clicker);
}

/* prestige: fork the repo */
function doFork() {
  const gain = starsFor(S.total);
  S.stars += gain;
  S.forks += 1;
  S.tokens = DATA.balance.economy.start_tokens
    + DATA.prestige.head_start.value * starLv('head_start');
  S.total = 0; S.context = 0; S.owned = {}; S.perks = {}; S.stream = null;
  S.shipped = false;
  S.mini.tokens = 0; S.mini.clicks = 0;
  logLine(DATA.copy.log.forked, 'good');
  AudioSys.music(null);                          // music was a bought feature
  recomputeEra(); renderHUD(); renderShop(); renderStream(); saveSoon();
}
