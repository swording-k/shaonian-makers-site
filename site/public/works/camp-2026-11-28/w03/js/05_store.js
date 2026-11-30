/* ============================================================
 * 05_store.js —— 存档
 * localStorage['pvzf.save']，带版本号与顺序迁移链；
 * 坏档不崩游戏：另存一份 .corrupt 后重置为默认。
 * ============================================================ */
(function () {
  var KEY = 'pvzf.save';
  var V = 4;
  var SNAP_V = 1;        // 战斗快照结构版本，结构一改就 +1，旧快照自动作废

  function defaults() {
    return {
      v: V,
      at: Date.now(),
      /* 作品提交版：默认开放全部关卡（含无尽），方便直接体验任意关卡 */
      progress: { unlocked: 999, stars: {} },
      codex: [],
      stats: { kills: 0, fusions: 0, zfusions: 0, cleared: 0, suns: 0 },
      best: { endless: 0 },
      settings: { sfx: true, shake: true },
      snapshot: null       // 未完成的战斗；null 表示没有可继续的进度
    };
  }

  /* 迁移链：每步只做一件事，缺失字段由 normalize 兜底 */
  var MIGRATIONS = {
    1: function (s) { s.codex = s.codex || []; s.v = 2; },
    2: function (s) {
      s.settings = s.settings || { sfx: true, shake: true };
      s.best = s.best || { endless: 0 };
      s.v = 3;
    },
    3: function (s) { s.snapshot = s.snapshot || null; s.v = 4; }
  };

  /* 快照只做结构校验：宁可丢弃也不要拿半截数据去还原，否则会炸在战斗里 */
  function checkSnap(sn) {
    if (!sn || typeof sn !== 'object') return null;
    if (sn.sv !== SNAP_V) return null;
    if (typeof sn.lv !== 'number' || !isFinite(sn.lv)) return null;
    if (!Array.isArray(sn.plants) || !Array.isArray(sn.zombies)) return null;
    if (typeof sn.t !== 'number' || !isFinite(sn.t) || sn.t < 0) return null;
    return sn;
  }

  function normalize(s) {
    var d = defaults();
    if (!s || typeof s !== 'object') return d;
    s.v = V;
    s.progress = s.progress || d.progress;
    if (typeof s.progress.unlocked !== 'number' || s.progress.unlocked < 1) s.progress.unlocked = 1;
    if (!s.progress.stars || typeof s.progress.stars !== 'object') s.progress.stars = {};
    if (!Array.isArray(s.codex)) s.codex = [];
    s.stats = Object.assign({}, d.stats, s.stats || {});
    s.settings = Object.assign({}, d.settings, s.settings || {});
    s.best = Object.assign({}, d.best, s.best || {});
    /* codex 里只留字符串，防止旧版存了对象导致渲染崩溃 */
    s.codex = s.codex.filter(function (x) { return typeof x === 'string'; });
    s.snapshot = checkSnap(s.snapshot);
    return s;
  }

  var S = PVZ.store = {
    data: defaults(),
    _dirty: false,
    _timer: 0,

    load: function () {
      var raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { }
      if (!raw) { this.data = defaults(); return this.data; }
      var s = null;
      try { s = JSON.parse(raw); } catch (e) { s = null; }
      if (!s || typeof s !== 'object') {
        try { localStorage.setItem(KEY + '.corrupt', raw); } catch (e2) { }
        this.data = defaults();
        return this.data;
      }
      try {
        while (s.v && s.v < V) {
          var fn = MIGRATIONS[s.v];
          if (!fn) { s.v = (s.v || 0) + 1; continue; }
          fn(s);
        }
      } catch (e3) { s = defaults(); }
      this.data = normalize(s);
      return this.data;
    },

    save: function () {
      this.data.at = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { }
    },

    /* 合并写入，避免高频调用 */
    touch: function () {
      var self = this;
      this._dirty = true;
      if (this._timer) return;
      this._timer = setTimeout(function () {
        self._timer = 0;
        if (self._dirty) { self._dirty = false; self.save(); }
      }, 400);
    },

    reset: function () {
      this.data = defaults();
      this.save();
    },

    /* ---------- 进度 ----------
     * 作品提交版：所有关卡（含无尽）常驻开放，方便评审直接任选关卡体验。
     * 恒放行可覆盖「浏览器里已有旧存档」的情况；若需恢复逐关解锁，
     * 把本行改回 `return lvId <= this.data.progress.unlocked;` 即可。
     */
    isUnlocked: function () { return true; },

    unlock: function (lvId) {
      if (lvId > this.data.progress.unlocked) {
        this.data.progress.unlocked = Math.min(lvId, PVZ.LEVELS.length + 1);
        this.touch();
      }
    },

    stars: function (lvId) { return this.data.progress.stars[lvId] || 0; },

    setStars: function (lvId, n) {
      if (n > this.stars(lvId)) {
        this.data.progress.stars[lvId] = n;
        this.touch();
      }
    },

    totalStars: function () {
      var t = 0, st = this.data.progress.stars;
      for (var k in st) if (st.hasOwnProperty(k)) t += st[k];
      return t;
    },

    /* ---------- 图鉴 ---------- */
    hasCodex: function (id) { return this.data.codex.indexOf(id) >= 0; },

    addCodex: function (id) {
      if (this.hasCodex(id)) return false;
      this.data.codex.push(id);
      this.touch();
      return true;
    },

    /* ---------- 统计 ---------- */
    bump: function (k, n) {
      this.data.stats[k] = (this.data.stats[k] || 0) + (n == null ? 1 : n);
      this.touch();
    },

    setBest: function (k, v) {
      if (v > (this.data.best[k] || 0)) { this.data.best[k] = v; this.touch(); }
    },

    /* ---------- 战斗快照（未打完的那一局） ----------
     * 不合并写入：玩家随时可能直接关掉浏览器，400ms 的防抖窗口
     * 足够丢掉最后一次进度，所以这里一律同步落盘。
     */
    snapshot: function () { return this.data.snapshot; },

    hasSnapshot: function () { return !!this.data.snapshot; },

    setSnapshot: function (sn) {
      this.data.snapshot = sn;
      this.save();
    },

    clearSnapshot: function () {
      if (!this.data.snapshot) return;
      this.data.snapshot = null;
      this.save();
    }
  };
})();
