/* ============================================================
 * 32_sun.js —— 阳光
 * 天空掉落 / 植物产出 两种来源，点击（或手指扫过）收集，
 * 收集后飞向左上角的阳光计数器。
 * ============================================================ */
(function () {
  var M = PVZ.M;
  var CAP = 20;
  var list = [];

  function newSun() {
    return { alive: false, x: 0, y: 0, vy: 0, ty: 0, value: 25, life: 0, fromSky: false, state: 'fall', scale: 1, ft: 0, sx: 0, sy: 0 };
  }
  for (var i = 0; i < CAP; i++) list.push(newSun());

  function alloc() {
    for (var i = 0; i < CAP; i++) if (!list[i].alive) return list[i];
    /* 满了：让最老的一颗立刻过期，而不是拒绝 */
    var oldest = list[0];
    for (var j = 1; j < CAP; j++) if (list[j].life < oldest.life) oldest = list[j];
    return oldest;
  }

  var SUN = PVZ.suns = {
    list: list,

    reset: function () {
      for (var i = 0; i < CAP; i++) list[i].alive = false;
    },

    add: function (x, y, value, fromSky) {
      var s = alloc();
      s.alive = true;
      s.x = x; s.y = y;
      s.value = value || 25;
      s.fromSky = !!fromSky;
      s.state = fromSky ? 'fall' : 'pop';
      s.life = 14;
      s.scale = fromSky ? 1 : 0.2;
      s.ft = 0;
      if (fromSky) {
        s.ty = M.rand(PVZ.GRID.y + 60, PVZ.GRID.y + PVZ.GRID.rows * PVZ.GRID.ch - 30);
        s.vy = 42;
      } else {
        s.vy = -60;
        s.ty = y;
      }
      return s;
    },

    update: function (dt, battle) {
      for (var i = 0; i < CAP; i++) {
        var s = list[i];
        if (!s.alive) continue;

        if (s.state === 'fly') {
          s.ft += dt / 0.42;
          var k = M.clamp(s.ft, 0, 1);
          var ex = 46, ey = 36;
          s.x = M.lerp(s.sx, ex, M.easeInOut(k));
          s.y = M.lerp(s.sy, ey, M.easeInOut(k)) - Math.sin(k * Math.PI) * 40;
          s.scale = 1 - k * 0.55;
          if (k >= 1) {
            s.alive = false;
            battle.addSun(s.value);
          }
          continue;
        }

        s.life -= dt;
        if (s.life <= 0) { s.alive = false; continue; }

        if (s.state === 'fall') {
          s.y += s.vy * dt;
          if (s.y >= s.ty) { s.y = s.ty; s.state = 'idle'; }
        } else if (s.state === 'pop') {
          s.vy += 220 * dt;
          s.y += s.vy * dt;
          s.scale = Math.min(1, s.scale + dt * 4);
          if (s.y >= s.ty) { s.y = s.ty; s.state = 'idle'; }
        }

        if (s.life < 2.4) s.scale = Math.max(0.4, s.life / 2.4);
      }
    },

    /* 点击收集：命中半径放宽到 34，触控友好 */
    pick: function (x, y) {
      var best = null, bestD = 34;
      for (var i = 0; i < CAP; i++) {
        var s = list[i];
        if (!s.alive || s.state === 'fly') continue;
        var d = M.dist(x, y, s.x, s.y);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best) {
        best.state = 'fly';
        best.sx = best.x; best.sy = best.y;
        best.ft = 0;
        PVZ.sfx.play('sun', 60);
        PVZ.fx.burst(best.x, best.y, 4, '#ffe27a', 80, 3, 0.3);
      }
      return !!best;
    },

    /* 手指扫过也能收 */
    sweep: function (x, y) {
      for (var i = 0; i < CAP; i++) {
        var s = list[i];
        if (!s.alive || s.state === 'fly') continue;
        if (M.dist(x, y, s.x, s.y) < 30) return this.pick(x, y);
      }
      return false;
    },

    draw: function (ctx, t) {
      for (var i = 0; i < CAP; i++) {
        var s = list[i];
        if (!s.alive) continue;
        PVZ.drawSun(ctx, s.x, s.y, t + i, s.scale);
      }
    }
  };
})();
