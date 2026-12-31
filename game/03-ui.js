/* Test Game - the UI layer: HUD meters, the three shops, the console log,
   floating numbers, particles, modals (victory test, fork, offline, reset). */

'use strict';

const el = id => document.getElementById(id);
const consoleEl = el('console');

/* ── the console log (the game's voice) ── */
function logLine(text, cls) {
  const d = document.createElement('div');
  d.className = 'ln' + (cls ? ' ' + cls : '');
  d.textContent = text;
  consoleEl.appendChild(d);
  while (consoleEl.childNodes.length > 40) consoleEl.removeChild(consoleEl.firstChild);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

/* ── floating numbers (gated by the floating_numbers prompt) ── */
function floatNum(text, x, y, crit) {
  if (!S.owned.floating_numbers) return;
  const frame = el('frame').getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'float' + (crit ? ' crit' : '');
  d.textContent = text;
  d.style.left = (x - frame.left) + 'px';
  d.style.top = (y - frame.top - 30) + 'px';
  el('frame').appendChild(d);
  setTimeout(() => d.remove(), 950);
}

/* ── particles (gated by the particles prompt) ── */
function burst(x, y, n) {
  if (!S.owned.particles) return;
  const frame = el('frame').getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'particle';
    const ang = rnd() * Math.PI * 2, dist = R(30, 90);
    d.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    d.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
    d.style.setProperty('--rot', RI(-270, 270) + 'deg');
    d.style.left = (x - frame.left) + 'px';
    d.style.top = (y - frame.top) + 'px';
    el('frame').appendChild(d);
    setTimeout(() => d.remove(), 700);
  }
}

/* ── sfx shorthand (respects the toggle) ── */
function sfx(cue) {
  if (S.rates.sfxOn) AudioSys.play(cue);
}
function musicSync() {
  if (S.owned.background_music && S.rates.musicOn && AudioSys.ready)
    AudioSys.music('music_loop');
  else
    AudioSys.music(null);
}

/* ── HUD ── */
function renderHUD() {
  el('title').textContent = GAME.name;
  el('tokens').textContent = fmt(S.tokens);
  const tps = tokensPerSec();
  el('tps').textContent = tps > 0 ? '+' + fmt(tps) + '/s' : '';
  const cap = contextCap();
  el('ctx-fill').style.width = clamp(S.context / cap * 100, 0, 100) + '%';
  el('ctx-val').textContent = pct(clamp(S.context / cap, 0, 1));
  el('ctx-meter').classList.toggle('spike', S.context / cap > DATA.balance.context.spike_at);
  el('heat-fill').style.width = clamp(S.heat / DATA.balance.heat.max * 100, 0, 100) + '%';
  el('heat-val').textContent = S.cooling > 0 ? Math.ceil(S.cooling) + 's' : pct(S.heat / DATA.balance.heat.max);
  el('heat-meter').classList.toggle('hot', S.heat > DATA.balance.heat.max * 0.7);
  el('stars-line').classList.toggle('hidden', S.stars <= 0 && S.forks <= 0);
  el('stars').textContent = fmt(S.stars);
  el('fork-btn').classList.toggle('hidden', !S.shipped);
  el('music-btn').classList.toggle('off', !S.rates.musicOn);
  el('sfx-btn').classList.toggle('off', !S.rates.sfxOn);
  el('mini-tokens').textContent = fmt(S.mini.tokens);
  const cv = clickValue();
  el('gen-label').textContent = DATA.copy.misc.generate_label + ' '
    + (cv < 10 ? Math.round(cv * 10) / 10 : fmt(cv)) + ' '
    + (cv === 1 ? DATA.copy.misc.token_word : DATA.copy.misc.tokens_word);
  el('generate').classList.toggle('cool', S.cooling > 0);
}

/* ── the stream panel ── */
function renderStream() {
  const wrap = el('stream');
  const st = S.stream;
  wrap.classList.toggle('hidden', !st);
  if (st) {
    el('stream-name').textContent = P(st.id).name;
    el('stream-fill').style.width = st.progress + '%';
    el('stream-pct').textContent = Math.floor(st.progress) + '%';
    wrap.classList.toggle('hall', st.hal);
    el('regen-btn').classList.toggle('hidden', !st.hal);
  }
}

/* ── the shops: prompts / perks / prestige ── */
function shopRow(kind, id, d, extra) {
  const row = document.createElement('div');
  row.className = 'up' + (extra.owned ? ' owned' : '');
  row.innerHTML = gi(d.icon) + '<div class="body">'
    + '<div class="nm">' + d.name + '<span class="lv"></span></div>'
    + '<div class="ds">' + d.desc + '</div></div>'
    + '<button data-kind="' + kind + '" data-id="' + id + '">' + extra.price + '</button>';
  return row;
}

function renderShop() {
  const pw = el('prompts'), kw = el('perks'), gw = el('prestige');
  if (!pw.childNodes.length) {
    for (const id of Object.keys(DATA.prompts))
      pw.appendChild(shopRow('prompts', id, DATA.prompts[id],
        { owned: false, lv: 0, price: '' }));
    for (const id of Object.keys(DATA.perks))
      kw.appendChild(shopRow('perks', id, DATA.perks[id],
        { owned: false, lv: 0, price: '' }));
    for (const id of Object.keys(DATA.prestige))
      gw.appendChild(shopRow('prestige', id, DATA.prestige[id],
        { owned: false, lv: 0, price: '' }));
  }
  const set = (wrap, kind) => {
    for (const id of Object.keys(DATA[kind])) {
      const d = DATA[kind][id];
      const row = wrap.querySelector('button[data-id="' + id + '"]').closest('.up');
      const b = row.querySelector('button');
      const owned = kind === 'prompts' ? S.owned[id]
        : (S[kind === 'perks' ? 'perks' : 'prestige'][id] || 0) >= (d.max || 1e9);
      const lv = kind === 'prompts' ? 0 : (S[kind === 'perks' ? 'perks' : 'prestige'][id] || 0);
      row.classList.toggle('owned', !!owned);
      row.querySelector('.lv').textContent = lv > 0 ? ' lv ' + lv : '';
      if (kind === 'prompts') {
        b.innerHTML = owned ? gi('check') + DATA.copy.misc.done
          : fmt(d.cost) + ' ' + DATA.copy.misc.tokens_word;
        b.disabled = !!owned || S.tokens < d.cost;
      } else if (kind === 'perks') {
        b.innerHTML = owned ? gi('check') + DATA.copy.misc.done : fmt(cost(kind, id));
        b.disabled = !!owned || S.tokens < cost(kind, id) || !S.owned.refactor;
      } else {
        b.innerHTML = owned ? gi('check') + DATA.copy.misc.done : fmt(cost(kind, id)) + ' stars';
        b.disabled = !!owned || S.stars < cost(kind, id);
      }
    }
  };
  set(pw, 'prompts'); set(kw, 'perks'); set(gw, 'prestige');
  el('perks-wrap').classList.toggle('hidden', !S.owned.refactor);
  el('prestige-wrap').classList.toggle('hidden', !(S.shipped || S.stars > 0));
}

/* ── modals ── */
function showModal(html) {
  el('modal').innerHTML = html;
  el('overlay').classList.remove('hidden');
  el('modal').querySelectorAll('[data-gi]').forEach(n => { n.innerHTML = gi(n.dataset.gi); });
}
function hideModal() { el('overlay').classList.add('hidden'); }

/* the victory test: 10 seconds of clicking your own build */
let vRun = null;
function victorySequence() {
  S.shipped = true;
  sfx('cue_victory');
  burst(innerWidth / 2, innerHeight / 2, 24);
  const secs = DATA.balance.mini.victory_seconds;
  showModal('<h3><span data-gi="trophy"></span>' + DATA.copy.victory.title + '</h3>'
    + '<p>' + DATA.copy.victory.sub.replace('{s}', secs) + '</p>'
    + '<div class="timer" id="v-timer">' + secs + '</div>'
    + '<button class="big-btn" id="v-btn" aria-label="Click your build">'
    + '<span data-gi="golem" class="v-icon"></span></button>'
    + '<p class="score" id="v-score">0 clicks</p>');
  vRun = { left: secs, clicks: 0 };
  const btn = el('v-btn');
  btn.addEventListener('click', e => {
    if (!vRun || vRun.left <= 0) return;
    vRun.clicks += 1;
    el('v-score').textContent = vRun.clicks + ' clicks';
    burst(e.clientX, e.clientY, 6);
    floatNum('+' + fmt(miniValue()), e.clientX, e.clientY, false);
    S.mini.tokens += miniValue(); S.tokens += miniValue(); S.total += miniValue();
    sfx('cue_click');
  });
  const tick = setInterval(() => {
    if (!vRun) { clearInterval(tick); return; }
    vRun.left -= 0.25;
    el('v-timer').textContent = Math.max(0, Math.ceil(vRun.left));
    if (vRun.left <= 0) {
      clearInterval(tick);
      const n = vRun.clicks;
      S.mini.best = Math.max(S.mini.best, n);
      vRun = null;
      const gain = starsFor(S.total);
      showModal('<h3><span data-gi="trophy"></span>' + DATA.copy.victory.title + '</h3>'
        + '<p>' + DATA.copy.victory.result.replace('{n}', n).replace('{b}', S.mini.best) + '</p>'
        + '<p>' + DATA.copy.victory.fork_line.replace('{n}', gain) + '</p>'
        + '<div class="row"><button class="btn" id="v-fork">'
        + '<span data-gi="swap"></span> Fork Repo</button>'
        + '<button class="btn" id="v-stay"> keep building</button></div>');
      el('v-fork').addEventListener('click', () => { hideModal(); doFork(); });
      el('v-stay').addEventListener('click', () => { hideModal(); renderHUD(); saveSoon(); });
      renderHUD(); saveSoon();
    }
  }, 250);
}

function forkModal() {
  const gain = starsFor(S.total);
  showModal('<h3><span data-gi="swap"></span>Fork Repo</h3>'
    + '<p>' + DATA.copy.victory.fork_line.replace('{n}', gain) + '</p>'
    + '<p class="dim">resets prompts, tokens and perks - keeps stars and forks</p>'
    + '<div class="row"><button class="btn" id="f-go"> fork it</button>'
    + '<button class="btn danger" id="f-no"> not yet</button></div>');
  el('f-go').addEventListener('click', () => { hideModal(); doFork(); });
  el('f-no').addEventListener('click', hideModal);
}

function offlineModal(n, t, eff) {
  showModal('<h3><span data-gi="tent"></span>' + DATA.copy.offline.title + '</h3>'
    + '<p>' + DATA.copy.offline.body.replace('{n}', fmt(n))
      .replace('{t}', Math.floor(t / 60) + 'm').replace('{p}', pct(eff)) + '</p>'
    + '<div class="row"><button class="btn" id="o-ok">' + DATA.copy.offline.ok + '</button></div>');
  el('o-ok').addEventListener('click', hideModal);
}

function resetModal() {
  showModal('<h3><span data-gi="warning"></span>Reset save</h3>'
    + '<p>wipe everything - tokens, prompts, perks, stars?</p>'
    + '<div class="row"><button class="btn danger" id="r-go"> wipe it</button>'
    + '<button class="btn" id="r-no"> keep playing</button></div>');
  el('r-go').addEventListener('click', () => { Save.hardReset(); location.reload(); });
  el('r-no').addEventListener('click', hideModal);
}
