/* GameForge engine - the audio engine (copied out of Rogue Tyrants
   [SEC-10], which is engine through and through). WebAudio graph: master /
   music / sfx buses, one-shot decode of the embedded pack, play + music.
   The cues ride ASSETS.audio (embedded at build from settings/audio.yaml);
   with no manifest the engine is simply silent. Volume state is the game's
   - expose window.AUDIO_VOLUMES = () => ({master, music, sfx}) to drive it
   from a settings screen (defaults below). */
const AudioSys = {
  ctx: null, master: null, musicBus: null, sfxBus: null, musicSrc: null,
  current: null, buffers: {}, ready: false,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.applyVolumes();
    const jobs = Object.entries((typeof ASSETS !== 'undefined' && ASSETS.audio) || {})
      .map(([k, uri]) => fetch(uri)
        .then(r => r.arrayBuffer())
        .then(b => this.ctx.decodeAudioData(b))
        .then(buf => { this.buffers[k] = buf; }));
    Promise.all(jobs).then(() => { this.ready = true; })
                     .catch(e => console.warn('audio decode fail', e));
  },
  applyVolumes() {
    if (!this.ctx) return;
    const v = (typeof AUDIO_VOLUMES === 'function' ? AUDIO_VOLUMES() : {})
              || {};
    this.master.gain.value = v.master ?? 1;
    this.musicBus.gain.value = v.music ?? 0.5;
    this.sfxBus.gain.value = v.sfx ?? 0.8;
  },
  play(name, rate) {
    if (!this.ctx || !this.buffers[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    if (rate) src.playbackRate.value = rate;
    src.connect(this.sfxBus);
    src.start();
  },
  music(name) {
    if (!this.ctx || this.current === name) return;
    if (this.musicSrc) { try { this.musicSrc.stop(); } catch (e) {} this.musicSrc = null; }
    if (!name || !this.buffers[name]) { this.current = null; return; }
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.loop = true;
    src.connect(this.musicBus);
    src.start();
    this.musicSrc = src; this.current = name;
  },
};
