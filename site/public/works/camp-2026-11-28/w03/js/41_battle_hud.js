/* ============================================================
 * 41_battle_hud.js —— 战斗 HUD（DOM 层）
 * ------------------------------------------------------------
 * 用 DOM 而不是 Canvas 的原因：卡片点击热区、文字排版、滚动、
 * 暂停面板这些用 DOM 是几行 CSS 的事，用 Canvas 要自己写命中测试。
 * HUD 全部按 960×600 的坐标写死，随 #stage 一起缩放。
 * ============================================================ */
(function () {
  /* 注意：42_scene.js 在本文件之后加载，PVZ.ui 必须延迟到运行时取 */
  var M = PVZ.M;

  PVZ.BattleHUD = function (battle) {
    var UI = PVZ.ui;
    var self = {
      battle: battle,
      cards: {},
      lastSun: -1,
      el: {},
      destroyed: false
    };

    /* ---------------- 顶部条 ---------------- */
    var top = UI.el('div', 'hud-top');

    var sunBadge = UI.el('div', 'sun-badge',
      '<div class="orb"></div><span class="v">' + battle.sun + '</span>');
    top.appendChild(sunBadge);
    self.el.sunBadge = sunBadge;
    self.el.sunVal = sunBadge.querySelector('.v');

    var bar = UI.el('div', 'card-bar');
    top.appendChild(bar);

    for (var i = 0; i < battle.level.cards.length; i++) {
      var id = battle.level.cards[i];
      var def = PVZ.PLANTS[id];
      if (!def) continue;
      var card = UI.el('div', 'card');
      var thumb = PVZ.plantThumb(def, 52, 44, 'mid');
      card.appendChild(thumb);
      card.appendChild(UI.el('div', 'cost', def.cost));
      var cd = UI.el('div', 'cd');
      var cdText = UI.el('div', 'cd-text');
      card.appendChild(cd);
      card.appendChild(cdText);
      card.dataset.id = id;

      (function (cid, cdef, el, cdEl, cdTx) {
        el.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (battle.isPaused() || battle.state !== 'play') return;
          if (!battle.canAfford(cid)) {
            battle.toast(battle.sun < cdef.cost ? '阳光不足' : '卡片冷却中');
            self.flashCard(cid);
            return;
          }
          var pt = PVZ.input.fromClient(e.clientX, e.clientY);
          battle.beginDrag({ type: 'card', id: cid, def: cdef }, pt);
        });
        self.cards[cid] = { el: el, cd: cdEl, cdText: cdTx, def: cdef };
      })(id, def, card, cd, cdText);

      bar.appendChild(card);
    }

    /* 铲子 */
    var shovel = UI.el('div', 'shovel',
      '<svg width="26" height="26" viewBox="0 0 24 24">' +
      '<path d="M9 2.5l4.5-1 1 4.2-4.2 1z" fill="#c9a86a" stroke="#2b2118" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<rect x="10.4" y="6" width="3" height="9.5" rx="1" fill="#a9784a" stroke="#2b2118" stroke-width="1.4"/>' +
      '<path d="M6.8 14.5h10l-1.8 6.2H8.6z" fill="#c3cbd3" stroke="#2b2118" stroke-width="1.4" stroke-linejoin="round"/>' +
      '</svg>');
    shovel.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      battle.shovelMode = !battle.shovelMode;
      if (battle.shovelMode) {
        battle.selected = null;
        self.setSelected(null);
      }
      self.setShovel(battle.shovelMode);
      PVZ.sfx.play('click');
    });
    top.appendChild(shovel);
    self.el.shovel = shovel;

    top.appendChild(UI.el('div', 'spacer'));

    var speedBtn = UI.el('div', 'hud-btn', '1x');
    speedBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      PVZ.speed = PVZ.speed === 1 ? 2 : 1;
      self.setSpeed(PVZ.speed);
      PVZ.sfx.play('click');
    });
    top.appendChild(speedBtn);
    self.el.speed = speedBtn;

    var pauseBtn = UI.el('div', 'hud-btn', '❚❚');
    pauseBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      battle.paused = !battle.paused;
      if (battle.paused) battle.saveSnapshot();   // 暂停即存档
      self.showPause(battle.paused);
      PVZ.sfx.play('click');
    });
    top.appendChild(pauseBtn);

    UI.add(top);
    self.el.top = top;

    /* ---------------- 波次进度 ---------------- */
    var wave = UI.el('div', 'wave', '<span class="lbl">进度</span><div class="track"><div class="fill"></div></div>');
    var track = wave.querySelector('.track');
    var fill = wave.querySelector('.fill');
    /* 旗帜标记 */
    for (var f = 0; f < (battle.level.flags || 0); f++) {
      var pos = 0.35 + f * (0.6 / Math.max(1, battle.level.flags));
      var flag = UI.el('div', 'flag', '<i></i>');
      flag.style.left = (pos * 100).toFixed(1) + '%';
      track.appendChild(flag);
    }
    UI.add(wave);
    self.el.wave = wave;
    self.el.waveFill = fill;
    self.el.waveLbl = wave.querySelector('.lbl');

    /* ---------------- Toast ---------------- */
    var toastEl = UI.el('div', '', '');
    toastEl.id = 'toast';
    UI.add(toastEl);
    self.el.toast = toastEl;
    self._toastTimer = 0;

    /* ---------------- 方法 ---------------- */
    self.setSpeed = function (v) {
      self.el.speed.textContent = v + 'x';
      self.el.speed.classList.toggle('on', v === 2);
    };

    self.setShovel = function (on) {
      self.el.shovel.classList.toggle('active', !!on);
    };

    self.setSelected = function (id) {
      for (var k in self.cards) {
        if (!self.cards.hasOwnProperty(k)) continue;
        self.cards[k].el.classList.toggle('selected', k === id);
      }
    };

    self.flashCard = function (id) {
      if (!id) return;
      var c = self.cards[id];
      if (!c) return;
      c.el.classList.remove('shake');
      void c.el.offsetWidth;
      c.el.classList.add('shake');
      setTimeout(function () { c.el.classList.remove('shake'); }, 240);
    };

    self.bumpSun = function () {
      var b = self.el.sunBadge;
      b.classList.remove('bump');
      void b.offsetWidth;
      b.classList.add('bump');
    };

    self.toast = function (msg) {
      if (!msg) return;
      self.el.toast.textContent = msg;
      self.el.toast.classList.add('show');
      self._toastTimer = 1.5;
    };

    self.onFusion = function (def) {
      var isNew = !PVZ.store.hasCodex(def.id);
      self.toast((isNew ? '新融合：' : '融合完成：') + def.name);
    };

    /* 暂停面板
     * opts.resume：从存档还原进来的那一局，文案改成「继续上次的进度」，
     * 让玩家明确知道这是原来那一局，而不是新开的。
     */
    self.showPause = function (on, opts) {
      opts = opts || {};
      if (self._pausePanel) {
        self._pausePanel.scrim.remove();
        self._pausePanel = null;
      }
      if (!on) { PVZ.paused = false; return; }

      var lv = battle.level;
      var sub;
      if (opts.resume) {
        var alive = 0;
        for (var i = 0; i < battle.zombies.length; i++) if (!battle.zombies[i].dead) alive++;
        sub = (lv.endless ? '无尽模式' : '第 ' + lv.id + ' 关 · ' + lv.name) +
          '　已进行 ' + PVZ.fmtTime(battle.t) +
          '　场上 ' + battle.plants.length + ' 株植物 / ' + alive + ' 只僵尸' +
          '<br>进度已经停在这里，准备好了再按继续。';
      } else {
        sub = '提示：拖卡片到植物上可以融合，拖植物到植物上也可以。空格键切换 2 倍速。';
      }

      var p = UI.panel({
        title: opts.resume ? '继续上次的进度' : '已暂停',
        sub: sub,
        width: opts.resume ? 470 : 420
      });

      var row = UI.el('div', 'row');
      var b1 = UI.el('button', 'btn', opts.resume ? '继续战斗' : '继续');
      b1.onclick = function () {
        battle.paused = false;
        self.showPause(false);
      };
      var b2 = UI.el('button', 'btn ghost', '重新开始');
      b2.onclick = function () {
        battle.paused = false;
        self.showPause(false);
        battle.discardSave = true;      // 别在 exit 时把旧局又写回去
        PVZ.store.clearSnapshot();
        PVZ.scene.go('battle', { level: battle.level });
      };
      var b3 = UI.el('button', 'btn ghost', '退出');
      b3.onclick = function () {
        battle.paused = false;
        self.showPause(false);
        /* 退出前先落盘，回到菜单还能接着打 */
        battle.saveSnapshot();
        PVZ.scene.go('levels');
      };
      row.appendChild(b1); row.appendChild(b2); row.appendChild(b3);
      p.box.appendChild(row);
      self._pausePanel = p;
    };


    self.update = function (dt) {
      if (self.destroyed) return;

      var sun = Math.floor(battle.sun);
      if (sun !== self.lastSun) {
        self.lastSun = sun;
        self.el.sunVal.textContent = sun;
      }

      for (var id in self.cards) {
        if (!self.cards.hasOwnProperty(id)) continue;
        var c = self.cards[id];
        var cd = battle.cool[id] || 0;
        var pct = c.def.cooldown > 0 ? Math.min(1, cd / c.def.cooldown) : 0;
        c.cd.style.height = (pct * 100).toFixed(1) + '%';
        c.cdText.textContent = cd > 1 ? Math.ceil(cd) : '';
        var poor = battle.sun < c.def.cost;
        if (poor !== c._poor) {
          c._poor = poor;
          c.el.classList.toggle('poor', poor);
        }
      }

      /* 波次进度 */
      var prog;
      if (battle.endless) {
        prog = (battle.wave % 5) / 5;
        self.el.waveLbl.textContent = '第 ' + Math.max(1, battle.wave) + ' 波';
      } else {
        prog = M.clamp(battle.t / battle.duration, 0, 1);
        self.el.waveLbl.textContent = '进度';
      }
      self.el.waveFill.style.width = (prog * 100).toFixed(1) + '%';

      if (self._toastTimer > 0) {
        self._toastTimer -= dt;
        if (self._toastTimer <= 0) self.el.toast.classList.remove('show');
      }
    };

    self.destroy = function () {
      self.destroyed = true;
      if (self._pausePanel) { self._pausePanel.scrim.remove(); self._pausePanel = null; }
      self.cards = {};
      self.el = {};
    };

    /* 初始状态同步 */
    self.lastSun = Math.floor(battle.sun);
    self.setSpeed(PVZ.speed);

    return self;
  };
})();
