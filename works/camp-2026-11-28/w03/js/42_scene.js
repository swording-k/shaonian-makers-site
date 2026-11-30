/* ============================================================
 * 42_scene.js —— 场景栈 / DOM 工具 / 转场
 * 场景统一接口： enter(payload) / exit() / update(dt) / render(alpha) / onPointer(kind,p,e)
 * ============================================================ */
(function () {
  /* 秒 → mm:ss，存档面板和关卡卡片都要用 */
  PVZ.fmtTime = function (sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(s / 60);
    s = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };

  /* 快照里的关卡 id → 关卡定义；关卡被删掉就返回 null */
  PVZ.levelById = function (id) {
    for (var i = 0; i < PVZ.LEVELS.length; i++) {
      if (PVZ.LEVELS[i].id === id) return PVZ.LEVELS[i];
    }
    return null;
  };

  /* 取一个「还能继续」的快照：关卡不存在/没解锁就直接作废，避免菜单出现死按钮 */
  PVZ.resumable = function () {
    var sn = PVZ.store.snapshot();
    if (!sn) return null;
    var lv = PVZ.levelById(sn.lv);
    if (!lv || !PVZ.store.isUnlocked(sn.lv)) { PVZ.store.clearSnapshot(); return null; }
    return { snap: sn, level: lv };
  };

  /* ---------------- DOM 小工具 ---------------- */
  var UI = PVZ.ui = {
    layer: null,

    init: function (layer) { this.layer = layer; },

    el: function (tag, cls, html) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    },

    add: function (e) { if (this.layer) this.layer.appendChild(e); return e; },

    clear: function () { if (this.layer) this.layer.innerHTML = ''; },

    /* 段落式面板脚手架 */
    panel: function (opts) {
      var scrim = this.el('div', 'panel-scrim');
      var box = this.el('div', 'panel');
      if (opts.width) box.style.width = opts.width + 'px';
      if (opts.maxHeight) box.style.maxHeight = opts.maxHeight + 'px';
      if (opts.title) box.appendChild(this.el('h2', null, opts.title));
      if (opts.sub) box.appendChild(this.el('div', 'sub', opts.sub));
      var body = this.el('div', opts.bodyClass || '');
      box.appendChild(body);
      scrim.appendChild(box);
      this.add(scrim);
      return { scrim: scrim, box: box, body: body };
    }
  };

  /* ---------------- 场景管理 ---------------- */
  var S = PVZ.scene = {
    cur: null,
    name: '',
    next: null,
    fadeT: 0,       // 0~1，0.5 时切换
    transitioning: false,

    go: function (name, payload) {
      if (!PVZ.SCENES[name]) {
        PVZ.warn('未知场景: ' + name);
        return;
      }
      if (this.transitioning) return;
      this.next = { name: name, payload: payload };
      this.fadeT = 0.0001;
      this.transitioning = true;
    },

    /* 立即切换，无转场（启动时用） */
    set: function (name, payload) {
      if (this.cur && this.cur.exit) this.cur.exit();
      UI.clear();
      this.name = name;
      this.cur = PVZ.SCENES[name](payload || {});
      if (this.cur.enter) this.cur.enter(payload || {});
      this.fadeT = 0;
      this.transitioning = false;
      this.next = null;
    },

    _applyNext: function () {
      var n = this.next;
      this.next = null;
      if (!n) return;
      if (this.cur && this.cur.exit) this.cur.exit();
      UI.clear();
      this.name = n.name;
      this.cur = PVZ.SCENES[n.name](n.payload || {});
      if (this.cur.enter) this.cur.enter(n.payload || {});
    },

    update: function (dt) {
      if (this.transitioning) {
        this.fadeT += dt / 0.44;
        if (this.fadeT >= 0.5 && this.next) this._applyNext();
        if (this.fadeT >= 1) { this.fadeT = 0; this.transitioning = false; }
      }
      if (this.cur && this.cur.update) this.cur.update(dt);
    },

    render: function (alpha, ctx) {
      if (this.cur && this.cur.render) this.cur.render(alpha, ctx);
      if (this.fadeT > 0) {
        var a = 1 - Math.abs(this.fadeT * 2 - 1);
        ctx.fillStyle = 'rgba(16,12,8,' + a.toFixed(3) + ')';
        ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      }
    }
  };
})();
