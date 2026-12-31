/* Test Game - boot: input wiring, the one update loop, offline earnings,
   audio start on first gesture. Everything reads DATA; nothing tunable
   lives here. */

'use strict';

/* ── the main click: pay the value, roll the crit, build the heat ── */
function doClick(e) {
  if (S.cooling > 0) return;
  const crit = rnd() < critChance();
  const v = clickValue() * (crit ? DATA.balance.click.crit_mult : 1);
  S.tokens += v; S.total += v;
  S.heat += heatPerClick();
  if (S.heat >= DATA.balance.heat.max) {
    S.heat = DATA.balance.heat.max;
    S.cooling = DATA.balance.heat.cooldown;
    logLine(DATA.copy.log.rate_limited, 'glitch');
    sfx('cue_rate');
  }
  logLine(pick(DATA.copy.fragments.words) + (crit ? ' CRIT x' + DATA.balance.click.crit_mult : ''), crit ? 'good' : null);
  const r = el('generate').getBoundingClientRect();
  const x = e.clientX || (r.left + r.width / 2), y = e.clientY || (r.top + r.height / 3);
  floatNum((crit ? 'CRIT +' : '+') + fmt(v), x, y, crit);
  burst(x, y, crit ? 14 : 7);
  sfx('cue_click');
  renderHUD(); renderShop();
}

el('generate').addEventListener('click', doClick);

/* ── the mini clicker in the preview pane ── */
el('mini-btn').addEventListener('click', e => {
  const v = miniValue();
  S.tokens += v; S.total += v; S.mini.tokens += v; S.mini.clicks += 1;
  logLine('mini-clicker: +' + fmt(v), 'dim');
  floatNum('+' + fmt(v), e.clientX, e.clientY, false);
  burst(e.clientX, e.clientY, 5);
  sfx('cue_click');
  renderHUD();
});

/* ── shop buys (one delegated listener for all three shops) ── */
document.getElementById('shop').addEventListener('click', e => {
  const b = e.target.closest('button[data-kind]');
  if (!b || b.disabled) return;
  const kind = b.dataset.kind, id = b.dataset.id;
  const d = DATA[kind][id];
  if (kind === 'prompts') {
    if (S.tokens < d.cost) return;
    startPrompt(id);
    sfx('cue_buy');
  } else if (kind === 'perks') {
    const c = cost('perks', id);
    const lv = S.perks[id] || 0;
    if (!S.owned.refactor || lv >= d.max || S.tokens < c) return;
    S.tokens -= c; S.perks[id] = lv + 1;
    logLine('perk up: ' + d.name + ' lv ' + (lv + 1), 'good');
    sfx('cue_buy');
    renderHUD(); renderShop(); saveSoon();
  } else if (kind === 'prestige') {
    const c = cost('prestige', id);
    const lv = S.prestige[id] || 0;
    if (lv >= d.max || S.stars < c) return;
    S.stars -= c; S.prestige[id] = lv + 1;
    logLine('star perk: ' + d.name + ' lv ' + (lv + 1), 'good');
    sfx('cue_buy');
    renderHUD(); renderShop(); saveSoon();
  }
});

el('regen-btn').addEventListener('click', () => regenerate(false));
el('fork-btn').addEventListener('click', forkModal);
el('reset-btn').addEventListener('click', resetModal);

/* ── audio toggles ── */
el('music-btn').addEventListener('click', () => {
  S.rates.musicOn = !S.rates.musicOn;
  AudioSys.applyVolumes();
  musicSync();
  renderHUD(); saveSoon();
});
el('sfx-btn').addEventListener('click', () => {
  S.rates.sfxOn = !S.rates.sfxOn;
  AudioSys.applyVolumes();
  renderHUD(); saveSoon();
});

/* ── audio starts on the first user gesture (the engine needs a gesture) ── */
window.addEventListener('pointerdown', function once() {
  window.removeEventListener('pointerdown', once);
  AudioSys.init();
  AudioSys.applyVolumes();
  musicSync();
}, { capture: true, passive: true });

/* ── the one update loop: streams, income, meters, music retries ── */
let _hudT = 0;
Loop.start(dt => {
  updateStream(dt);
  if (!S.cooling) {
    const gain = tokensPerSec() * dt;
    if (gain > 0) { S.tokens += gain; S.total += gain; }
  }
  if (S.cooling > 0) {
    S.cooling = Math.max(0, S.cooling - dt);
    if (S.cooling === 0) S.heat = 0;      // cooldown served: heat vents
  } else {
    S.heat = Math.max(0, S.heat - DATA.balance.heat.decay * dt);
  }
  S.context = Math.max(0, S.context - DATA.balance.context.decay * dt);
  if (S.stream && S.stream.progress > 0) renderStream();
  _hudT += dt;
  if (_hudT > 0.25) { _hudT = 0; renderHUD(); renderShop(); }
  /* the engine decodes audio async; retry starting the owned music once */
  if (S.owned.background_music && S.rates.musicOn && AudioSys.ready && !AudioSys.current)
    AudioSys.music('music_loop');
});
Loop.start(Save.tick.bind(Save));

/* ── offline earnings: what the automation banked while away ── */
function offlineGain() {
  if (!S.lastSeen) return;
  const away = (now() - S.lastSeen) / 1000;
  if (away < DATA.balance.offline.min_seconds) return;
  const capped = Math.min(away, DATA.balance.offline.cap_hours * 3600);
  const gain = tokensPerSec() * capped * offlineEff();
  if (gain <= 0) return;
  S.tokens += gain; S.total += gain;
  logLine('offline: +' + fmt(gain), 'good');
  offlineModal(gain, capped, offlineEff());
  renderHUD();
}

/* ── boot ── */
recomputeEra();
for (const l of DATA.copy.log.boot_lines) logLine(l, 'dim');
renderHUD(); renderShop(); renderStream();
offlineGain();
saveSoon();
