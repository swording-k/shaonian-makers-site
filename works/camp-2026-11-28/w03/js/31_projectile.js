/* ============================================================
 * 31_projectile.js —— 投射物
 * ------------------------------------------------------------
 * 直线弹丸不做圆碰撞，用「扫掠区间」：
 * 只要僵尸中心落在 (px, x] 且同 lane 就算命中。
 * 5 行代码，2x 加速下也不会穿透。
 * ============================================================ */
(function () {
  var M = PVZ.M;
  var grid = PVZ.grid;
  /* 360 而不是 120：大哥一轮 60 发全部先占池、再按 delay 依次出膛，
   * 加上每 10 秒 150 发的散射，峰值接近 220。留出余量给其他植物。 */
  var CAP = 360;

  function Proj() {
    this.alive = false;
    this.kind = 'straight';
    this.visual = 'pea';
    this.lane = 0;
    this.x = 0; this.px = 0; this.y = 0;
    this.vx = 380;
    this.dmg = 20;
    this.pierce = 1;
    this.hits = 0;
    this.splash = 0;
    this.chill = 0;
    this.burn = 0;
    this.stun = 0;
    this.onKillSun = 0;
    this.delay = 0;
    this.spin = 0;
    this.fired = false;
    this.hitIds = [];
    /* lob */
    this.sx = 0; this.sy = 0; this.tx = 0; this.ty = 0;
    this.dur = 1; this.tt = 0; this.arc = 140;
    this.stunChance = 0; this.stunTime = 0;
  }

  var pool = PVZ.makePool(Proj, CAP);

  var PR = PVZ.projectiles = {
    pool: pool,

    reset: function () { pool.reset(); },

    add: function (o) {
      var p = pool.alloc();
      if (!p) return null;   // 火力饱和：丢弃新发射，不扩容
      p.kind = o.kind || 'straight';
      p.visual = o.visual || 'pea';
      p.lane = o.lane == null ? 0 : o.lane;
      p.x = o.x; p.px = o.x - 4;
      p.y = o.y;
      p.vx = o.vx || 380;
      p.dmg = o.dmg || 10;
      p.pierce = o.pierce || 1;
      p.hits = 0;
      p.splash = o.splash || 0;
      p.chill = o.chill || 0;
      p.burn = o.burn || 0;
      p.stun = o.stun || 0;
      p.onKillSun = o.onKillSun || 0;
      p.delay = o.delay || 0;
      p.spin = Math.random() * 6.28;
      p.fired = false;
      p.hitIds.length = 0;

      p.sx = o.x; p.sy = o.y;
      p.tx = o.tx || 0; p.ty = o.ty || 0;
      p.dur = o.dur || 0.7;
      p.tt = 0;
      p.arc = o.arc || 140;
      p.stunChance = o.stunChance || 0;
      p.stunTime = o.stunTime || 1.5;
      return p;
    },

    update: function (dt, battle) {
      var items = pool.items;
      for (var i = 0; i < items.length; i++) {
        var p = items[i];
        if (!p.alive) continue;

        if (p.delay > 0) { p.delay -= dt; continue; }

        if (p.kind === 'lob') {
          this.updateLob(p, dt, battle);
        } else {
          this.updateStraight(p, dt, battle);
        }
      }
    },

    updateStraight: function (p, dt, battle) {
      p.px = p.x;
      p.x += p.vx * dt;
      p.spin += dt * 6;

      /* 火炬树桩：豌豆飞过时点燃 */
      if (p.visual === 'pea' || p.visual === 'snow') {
        var tw = battle.torchCross(p.lane, p.px, p.x);
        if (tw) {
          p.visual = 'firepea';
          p.dmg += 12;
          p.burn = Math.max(p.burn, 10);
          PVZ.fx.burst(tw.x + 8, tw.y - 46, 4, '#ffb347', 90, 4, 0.3);
        }
      }

      var zs = battle.zombies;
      for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (z.dead) continue;
        if (z.lane !== p.lane) continue;
        if (this.pierced(p, z)) continue;
        /* 扫掠区间 */
        if (z.x < p.px - 8 || z.x > p.x + 8) continue;
        this.impact(p, z, battle);
        if (!p.alive) return;
      }

      if (p.x > 970 || p.x < -20) pool.release(p);
    },

    updateLob: function (p, dt, battle) {
      p.tt += dt;
      var k = Math.min(1, p.tt / p.dur);
      p.x = M.lerp(p.sx, p.tx, k);
      p.y = M.lerp(p.sy, p.ty, k) - Math.sin(k * Math.PI) * p.arc;
      p.spin += dt * 8;
      if (k >= 1) {
        this.land(p, battle);
        pool.release(p);
      }
    },

    land: function (p, battle) {
      var gy = grid.groundY(p.lane);
      battle.explodeAt(p.tx, gy, p.dmg, p.splash || 40, {
        noShake: true,
        chill: p.chill, burn: p.burn,
        stunChance: p.stunChance, stunTime: p.stunTime,
        color: '#ffe9a0'
      });
      PVZ.fx.ring(p.tx, gy - 4, 8, (p.splash || 40) + 12, '#ffe9a0', 0.35, 3);
      PVZ.fx.burst(p.tx, gy - 10, 5, '#fff0b0', 100, 3, 0.35);
    },

    /* 已命中过的僵尸（穿透弹） */
    pierced: function (p, z) {
      if (p.pierce <= 1) return false;
      for (var i = 0; i < p.hitIds.length; i++) if (p.hitIds[i] === z.uid) return true;
      return false;
    },

    impact: function (p, z, battle) {
      battle.hurtZombie(z, p.dmg, {
        src: p,
        chill: p.chill, burn: p.burn, stun: p.stun,
        killSun: p.onKillSun
      });
      if (p.hitIds.length < 8) p.hitIds.push(z.uid);
      p.hits++;

      /* 溅射（冰火藤的蒸汽弹） */
      if (p.splash > 0) {
        battle.explodeAt(z.x, grid.groundY(z.lane), p.dmg * 0.45, p.splash, {
          noShake: true, silent: true, chill: p.chill, burn: p.burn, color: '#cfeeff'
        });
      }

      PVZ.fx.burst(z.x, grid.groundY(z.lane) - 46, 3, p.visual === 'snow' ? '#bfefff' : '#ffe9a0', 90, 3, 0.25);
      PVZ.sfx.play('hit', 45);

      if (p.chill) PVZ.sfx.play('freeze', 120);

      if (p.pierce > 1 && p.hits < p.pierce) return;
      pool.release(p);
    },

    draw: function (ctx, t) {
      var items = pool.items;
      for (var i = 0; i < items.length; i++) {
        var p = items[i];
        if (!p.alive || p.delay > 0) continue;
        PVZ.drawProj(ctx, p, t);
      }
    }
  };
})();
