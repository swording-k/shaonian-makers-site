/* ============================================================
 * 45_debug.js —— 调试面板（F2）
 * 只在战斗场景里有意义，其他场景也能开，用于加阳光 / 秒杀 / 跳关。
 * ============================================================ */
(function () {
  var UI = PVZ.ui;
  var panel = null;

  function currentBattle() {
    var c = PVZ.scene.cur;
    if (c && c.plants && c.zombies) return c;
    return null;
  }

  var D = PVZ.debug = {
    on: false,

    toggle: function (force) {
      this.on = force == null ? !this.on : !!force;
      if (this.on) this.mount();
      else if (panel) { panel.remove(); panel = null; }
    },

    mount: function () {
      if (panel) return;
      panel = UI.el('div', '');
      panel.id = 'debug';
      panel.className = 'show';

      var title = UI.el('div', null, '<b>DEBUG</b> F2 关闭');
      panel.appendChild(title);

      var info = UI.el('div', null, '');
      info.id = 'dbgInfo';
      panel.appendChild(info);

      function btn(label, fn) {
        var b = UI.el('button', null, label);
        b.onclick = function (e) { e.preventDefault(); fn(); };
        panel.appendChild(b);
        return b;
      }

      btn('+1000 阳光', function () {
        var b = currentBattle();
        if (b) { b.sun += 1000; b.hud && b.hud.bumpSun(); }
      });
      btn('秒杀全场', function () {
        var b = currentBattle();
        if (!b) return;
        for (var i = b.zombies.length - 1; i >= 0; i--) b.hurtZombie(b.zombies[i], 99999, {});
      });
      btn('直接胜利', function () {
        var b = currentBattle();
        if (!b) return;
        b.ti = b.tl.length;
        for (var i = b.zombies.length - 1; i >= 0; i--) b.removeZombie(b.zombies[i]);
      });
      btn('立刻融合风暴', function () {
        var b = currentBattle();
        if (b) b.startStorm(15);
      });
      btn('清空冷却', function () {
        var b = currentBattle();
        if (!b) return;
        for (var k in b.cool) b.cool[k] = 0;
      });
      btn('全部解锁', function () {
        PVZ.store.data.progress.unlocked = PVZ.LEVELS.length;
        PVZ.store.data.codex = [];
        for (var id in PVZ.PLANTS) {
          var d = PVZ.PLANTS[id];
          if (d.tier > 0 && d.from) PVZ.store.data.codex.push(id);
        }
        PVZ.store.save();
      });
      btn('重置存档', function () {
        PVZ.store.reset();
      });

      document.getElementById('uiLayer').appendChild(panel);
      this._info = info;
    },

    refresh: function () {
      if (!this.on || !this._info) return;
      var b = currentBattle();
      if (!b) { this._info.textContent = 'fps ' + PVZ.fps; return; }
      this._info.textContent = 'fps ' + PVZ.fps +
        ' | 植物 ' + b.plants.length +
        ' | 僵尸 ' + b.zombies.length +
        ' | 弹药 ' + PVZ.projectiles.pool.live;
    }
  };
})();
