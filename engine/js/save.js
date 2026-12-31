/* GameForge engine - the save system (copied out of Rogue Tyrants [SEC-11]'s
   engine half, made schema-agnostic: the game registers its own defaults,
   collect() and apply()). The proven semantics ride along:

   - a FAILED load preserves the raw bytes in the backup slot and locks
     saving, so nothing overwrites the evidence until the player imports
     or restores (or hard-resets on purpose);
   - importSave validates FIRST - a bad paste touches nothing - and backs
     up the current save BEFORE replacing it;
   - restoreBackup brings back the pre-import save;
   - autosave is driven by Loop (Save.tick(dt)) plus a beforeunload save. */
const Save = {
  _cfg: null, _locked: false, _acc: 0,

  /* cfg: { key, backupKey?, defaults(), collect(), apply(obj), autosave? } */
  init(cfg) {
    this._cfg = Object.assign({ autosave: 10, backupKey: cfg.key + '_backup' }, cfg);
    window.addEventListener('beforeunload', () => this.save());
    return this.load();
  },
  get locked() { return this._locked; },
  get data() { return this._cfg ? this._cfg.defaults() : null; },

  save() {
    if (!this._cfg || this._locked) return false;
    try {
      localStorage.setItem(this._cfg.key,
        JSON.stringify({ v: 1, savedAt: now(), data: this._cfg.collect() }));
      return true;
    } catch (e) { console.warn('save fail', e); return false; }
  },

  load() {
    if (!this._cfg) return null;
    try {
      const raw = localStorage.getItem(this._cfg.key);
      if (!raw) { this._cfg.apply(this._cfg.defaults()); return this._cfg.defaults(); }
      const p = JSON.parse(raw);
      if (!p || p.v !== 1 || typeof p.data !== 'object' || !p.data)
        throw new Error('shape');
      const merged = Object.assign(this._cfg.defaults(), p.data);
      this._cfg.apply(merged);
      this._locked = false;
      return merged;
    } catch (e) {
      /* unreadable: preserve the raw bytes, lock auto-save (RT's rule) */
      console.warn('load fail', e);
      try {
        const raw = localStorage.getItem(this._cfg.key);
        if (raw) localStorage.setItem(this._cfg.backupKey, raw);
        this._locked = true;
      } catch (e2) {}
      this._cfg.apply(this._cfg.defaults());
      return null;
    }
  },

  exportSave() {
    this.save();
    return btoa(unescape(encodeURIComponent(
      JSON.stringify({ v: 1, savedAt: now(), data: this._cfg.collect() }))));
  },
  importSave(str) {
    let p;
    try {
      p = JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))));
      if (!p || p.v !== 1 || typeof p.data !== 'object' || !p.data) throw new Error('shape');
    } catch (e) { return false; }              // a bad paste touches nothing
    try {
      const prev = localStorage.getItem(this._cfg.key);
      if (prev) localStorage.setItem(this._cfg.backupKey, prev);
    } catch (e) {}
    this._cfg.apply(Object.assign(this._cfg.defaults(), p.data));
    this._locked = false;
    this.save();
    return true;
  },

  restoreBackup() {
    let raw = null;
    try { raw = localStorage.getItem(this._cfg.backupKey); } catch (e) {}
    if (!raw) return false;
    try {
      localStorage.setItem(this._cfg.key, raw);
      this._locked = false;
      return this.load() !== null;
    } catch (e) { return false; }
  },

  hardReset() {
    try { localStorage.removeItem(this._cfg.key); } catch (e) {}
    this._locked = false;
    this._cfg.apply(this._cfg.defaults());
    this.save();
  },

  tick(dt) {                                    // driven by Loop
    this._acc += dt;
    if (this._acc >= this._cfg.autosave) { this._acc = 0; this.save(); }
  },
};
