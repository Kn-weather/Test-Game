/* Test Game - state + save (the pattern every GameForge game keeps:
   read DATA, save via Save.init, run on Loop). The save key is permanent. */

'use strict';

const S = {
  tokens: 0, total: 0,          // total = earned this repo (prestige input)
  context: 0, heat: 0, cooling: 0,
  owned: {},                    // prompt ids bought (one-shot features)
  perks: {},                    // perk id -> level
  prestige: {},                 // star perk id -> level
  stars: 0, forks: 0, shipped: false,
  mini: { tokens: 0, clicks: 0, best: 0 },
  stream: null,                 // {id, progress, words, hal, halT} transient-ish
  rates: { musicOn: true, sfxOn: true },
  lastSeen: 0,
};

Save.init({
  key: 'gameforge_test_game_ai_v1',
  autosave: DATA.balance.autosave.seconds,
  defaults: () => ({
    tokens: DATA.balance.economy.start_tokens, total: 0,
    context: 0, owned: {}, perks: {}, prestige: {},
    stars: 0, forks: 0, shipped: false,
    mini: { tokens: 0, clicks: 0, best: 0 },
    stream: null, rates: { musicOn: true, sfxOn: true }, lastSeen: 0,
  }),
  collect: () => ({
    tokens: S.tokens, total: S.total,
    context: S.context, owned: Object.assign({}, S.owned),
    perks: Object.assign({}, S.perks), prestige: Object.assign({}, S.prestige),
    stars: S.stars, forks: S.forks, shipped: S.shipped,
    mini: { tokens: Math.floor(S.mini.tokens), clicks: S.mini.clicks, best: S.mini.best },
    stream: S.stream ? { id: S.stream.id, progress: S.stream.progress, words: S.stream.words } : null,
    rates: Object.assign({}, S.rates), lastSeen: now(),
  }),
  apply(obj) {
    const ids = (src, table) => {
      const out = {};
      if (src && typeof src === 'object')
        for (const id of Object.keys(src))
          if (table[id]) out[id] = true;      // only real ids survive
      return out;
    };
    const lvs = (src, table) => {
      const out = {};
      if (src && typeof src === 'object')
        for (const id of Object.keys(src)) {
          if (!table[id]) continue;
          const m = table[id].max || 1e9;
          out[id] = clamp(Math.floor(Number(src[id]) || 0), 0, m);
        }
      return out;
    };
    S.tokens = Math.max(0, Number(obj.tokens) || 0);
    S.total = Math.max(0, Number(obj.total) || 0);
    S.context = clamp(Number(obj.context) || 0, 0, 1e9);
    S.owned = ids(obj.owned, DATA.prompts);
    S.perks = lvs(obj.perks, DATA.perks);
    S.prestige = lvs(obj.prestige, DATA.prestige);
    S.stars = Math.max(0, Math.floor(Number(obj.stars) || 0));
    S.forks = Math.max(0, Math.floor(Number(obj.forks) || 0));
    S.shipped = !!obj.shipped;
    const m = obj.mini || {};
    S.mini = {
      tokens: Math.max(0, Number(m.tokens) || 0),
      clicks: Math.max(0, Math.floor(Number(m.clicks) || 0)),
      best: Math.max(0, Math.floor(Number(m.best) || 0)),
    };
    const st = obj.stream;
    S.stream = (st && DATA.prompts[st.id] && !S.owned[st.id])
      ? { id: st.id, progress: clamp(Number(st.progress) || 0, 0, 100),
          words: Math.max(0, Math.floor(Number(st.words) || 0)), hal: false, halT: 0 }
      : null;
    const r = obj.rates || {};
    S.rates.musicOn = r.musicOn !== false;
    S.rates.sfxOn = r.sfxOn !== false;
    S.lastSeen = Number(obj.lastSeen) || 0;
    S.heat = 0; S.cooling = 0;                  // fresh session: no burst heat
  },
});

/* ── derived numbers, all from DATA ── */
const P = id => DATA.prompts[id];
const has = id => !!S.owned[id];
const perkLv = id => S.perks[id] || 0;
const starLv = id => S.prestige[id] || 0;

const starMult = () => 1 + DATA.prestige.star_boost.value * starLv('star_boost');
const clickValue = () => DATA.balance.click.base * starMult();
const critChance = () =>
  clamp(DATA.balance.click.crit_chance + DATA.perks.few_shot.value * perkLv('few_shot'), 0, 1);
const autoClicksPerSec = () =>
  has('tab_autocomplete') ? DATA.balance.automation.tab_clicks_per_sec : 0;
const agentTokensPerSec = () =>
  has('background_agent') ? DATA.balance.automation.agent_tokens_per_sec * starMult() : 0;
const tokensPerSec = () =>
  (autoClicksPerSec() * clickValue() + agentTokensPerSec());
const streamSpeed = () =>
  1 + DATA.perks.chain_of_thought.value * perkLv('chain_of_thought')
    + DATA.prestige.turbo_stream.value * starLv('turbo_stream');
const hallRateMult = () =>
  Math.max(0.1, 1 - DATA.perks.system_prompt_lock.value * perkLv('system_prompt_lock'));
const contextCap = () =>
  DATA.balance.context.cap + DATA.perks.extend_context.value * perkLv('extend_context');
const heatPerClick = () =>
  DATA.balance.heat.per_click * Math.max(0.2, 1 - DATA.prestige.calm_model.value * starLv('calm_model'));
const miniValue = () =>
  (DATA.balance.mini.click_tokens + DATA.perks.mini_upgrade.value * perkLv('mini_upgrade')) * starMult();
const offlineEff = () =>
  clamp(DATA.balance.offline.efficiency + DATA.prestige.offline_team.value * starLv('offline_team'), 0, 1);

const cost = (kind, id) => {         // kind: 'prompts' | 'perks' | 'prestige'
  const d = DATA[kind][id];
  if (kind === 'prompts') return d.cost;             // one-shot price
  const lv = (S[kind === 'perks' ? 'perks' : 'prestige'][id] || 0);
  return Math.round(d.base_cost * Math.pow(d.growth, lv));
};
const starsFor = total =>
  total < DATA.balance.prestige.min_tokens
    ? 0
    : Math.floor(Math.pow(total / DATA.balance.prestige.star_divisor, DATA.balance.prestige.star_exp));

/* audio volumes for the engine's settings hook */
window.AUDIO_VOLUMES = () => ({
  master: 1,
  music: S.rates.musicOn ? 0.5 : 0,
  sfx: S.rates.sfxOn ? 0.8 : 0,
});

let _saveT = null;
function saveSoon() {                // burst-safe: save 400 ms after the last edit
  clearTimeout(_saveT);
  _saveT = setTimeout(() => Save.save(), 400);
}
