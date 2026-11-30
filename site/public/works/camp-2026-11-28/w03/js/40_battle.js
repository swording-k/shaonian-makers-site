/* ============================================================
 * 40_battle.js —— 战斗场景
 * ------------------------------------------------------------
 * 职责：波次调度、胜负判定、渲染排序、输入分发、融合入口。
 * 渲染顺序（painter's algorithm，不可乱）：
 *   背景 → 割草机 → 格高亮 → [按 row 升序：植物 → 僵尸] → 投射物 → 阳光 → 粒子 → 遮罩
 * ============================================================ */
(function () {
  var G = PVZ.GRID;
  var grid = PVZ.grid;
  var M = PVZ.M;
  var COLS = G.cols, ROWS = G.rows;
  var CUTOFF = G.x - 12;      // 僵尸越过这里就触发割草机

  /* 紫色边缘光渐变只建一次（每帧建渐变是帧率杀手） */
  var stormVignette = null;
  function getVignette(ctx) {
    if (!stormVignette) {
      stormVignette = ctx.createRadialGradient(PVZ.W / 2, PVZ.H / 2, 170, PVZ.W / 2, PVZ.H / 2, 640);
      stormVignette.addColorStop(0, 'rgba(200,107,245,0)');
      stormVignette.addColorStop(1, 'rgba(150,50,220,0.9)');
    }
    return stormVignette;
  }

  function Battle(payload) {
    var lv = payload.level || PVZ.LEVELS[0];
    this.level = lv;
    this.endless = !!lv.endless;
    this.sun = lv.sun;
    this.t = 0;
    this.ti = 0;
    this.tl = (lv.timeline || []).slice();
    this.duration = 1;
    for (var i = 0; i < this.tl.length; i++) this.duration = Math.max(this.duration, this.tl[i].at);

    this.plants = [];
    this.zombies = [];
    this.occ = new Array(COLS * ROWS).fill(null);
    this.carts = [];
    for (var c = 0; c < ROWS; c++) {
      this.carts.push({ lane: c, x: 74, active: false, used: false, spin: 0 });
    }

    this.state = 'play';
    this.flags = 0;
    this.totalFlags = lv.flags || 2;
    this.storm = 0;
    this.freezeFrame = 0;
    this.flashPurple = 0;
    this.shake = 0;
    this.timers = [];
    this.spawnQueue = [];
    this.saveT = 0;
    this.resumed = false;
    this.discardSave = false;   // 玩家主动重开时置位，退出时不要再把旧局写回去
    this.sunTimer = 6.5;
    this.uid = 1;
    this.laneCursor = M.randInt(0, ROWS - 1);
    this.kills = 0;
    this.fusionCount = 0;
    this.selected = null;
    this.shovelMode = false;
    this.drag = null;
    this.hoverCell = null;
    this.paused = false;
    this.waveT = 6;
    this.wave = 0;
    this.hintT = 5.5;
    this.winT = 0;
    this.loseT = 0;
    this.bossSpawned = false;
    this.cool = {};
    for (var k = 0; k < lv.cards.length; k++) this.cool[lv.cards[k]] = 0;
    this.renderList = [];
    this.startedAt = PVZ.time;

    var self = this;
    this._wm = function (e) { self.onWindowMove(e); };
    this._wu = function (e) { self.onWindowUp(e); };

    /* 带快照进来说明玩家点了「继续」：把这一局原样还原出来 */
    if (payload.snapshot) this.restore(payload.snapshot);
  }

  /* ============================================================
   * 生命周期
   * ============================================================ */
  Battle.prototype.enter = function () {
    PVZ.projectiles.reset();
    PVZ.suns.reset();
    PVZ.fx.reset();
    this.hud = PVZ.BattleHUD(this);
    PVZ.sfx.play('flag');
    /* 还原进来的这一局不直接开打：停在暂停面板上，让玩家自己按继续 */
    if (this.resumed) {
      this.hintT = 0;
      this.paused = true;
      this.hud.showPause(true, { resume: true });
    }
  };

  Battle.prototype.exit = function () {
    /* 主动退出（回选关、关页面）时留住进度；重开则不要写回旧局 */
    if (!this.discardSave) this.saveSnapshot();
    this.removeDragListeners();
    if (this.hud) this.hud.destroy();
    this.hud = null;
    PVZ.projectiles.reset();
    PVZ.suns.reset();
    PVZ.fx.reset();
    PVZ.paused = false;
  };

  Battle.prototype.canPause = true;

  /* 切走标签页时自动暂停，避免玩家回来发现已经被突破 */
  Battle.prototype.onAutoPause = function () {
    if (this.state !== 'play' || this.paused) return;
    this.paused = true;
    this.saveSnapshot();
    if (this.hud) this.hud.showPause(true);
  };

  Battle.prototype.isPaused = function () { return this.paused || PVZ.paused; };

  /* ============================================================
   * 网格与查询
   * ============================================================ */
  Battle.prototype.plantAt = function (c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
    return this.occ[r * COLS + c];
  };

  Battle.prototype.addPlant = function (p) {
    this.plants.push(p);
    this.occ[p.r * COLS + p.c] = p;
  };

  Battle.prototype.removePlant = function (p, silent) {
    if (!p) return;
    if (this.occ[p.r * COLS + p.c] === p) this.occ[p.r * COLS + p.c] = null;
    p.dead = true;
    var i = this.plants.indexOf(p);
    if (i >= 0) PVZ.swapRemove(this.plants, i);
    if (!silent) {
      PVZ.fx.burst(p.x, p.y - 20, 6, '#8fbf5a', 110, 3.5, 0.45);
    }
  };

  /* 僵尸前方（右侧）最近的植物 */
  Battle.prototype.plantAhead = function (z) {
    var best = null, bestX = -1;
    var base = z.lane * COLS;
    for (var c = COLS - 1; c >= 0; c--) {
      var p = this.occ[base + c];
      if (!p) continue;
      if (p.x <= z.x - 4 && p.x >= z.x - 88 && p.x > bestX) {
        bestX = p.x;
        best = p;
      }
    }
    return best;
  };

  Battle.prototype.firstZombieAhead = function (lane, x) {
    var best = null, bestX = 1e9;
    var zs = this.zombies;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.dead) continue;
      if (z.lane !== lane) continue;
      if (z.x > x && z.x < bestX) { bestX = z.x; best = z; }
    }
    return best;
  };

  Battle.prototype.zombieNear = function (lane, x, range, aheadOnly) {
    var zs = this.zombies, best = null, bd = range;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.dead || z.lane !== lane) continue;
      if (aheadOnly && z.x < x - 10) continue;
      var d = Math.abs(z.x - x);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  };

  Battle.prototype.torchCross = function (lane, x0, x1) {
    for (var i = 0; i < this.plants.length; i++) {
      var p = this.plants[i];
      if (p.r !== lane) continue;
      if (p.def.id !== 'torchwood' && !(p.def.atk && p.def.atk.kind === 'boost')) continue;
      if (p.x >= x0 && p.x <= x1) return p;
    }
    return null;
  };

  Battle.prototype.nearestMutant = function (z) {
    var zs = this.zombies, best = null, bd = 340;
    for (var i = 0; i < zs.length; i++) {
      var o = zs[i];
      if (o === z || o.dead || !o.def.mutate || o.def.boss) continue;
      var d = Math.abs(o.x - z.x) + Math.abs(o.lane - z.lane) * 40;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  };

  /* ============================================================
   * 资源
   * ============================================================ */
  Battle.prototype.addSun = function (v) {
    this.sun += v;
    PVZ.store.bump('suns');
    if (this.hud) this.hud.bumpSun();
  };

  Battle.prototype.spendSun = function (v) {
    this.sun -= v;
    if (this.sun < 0) this.sun = 0;
  };

  Battle.prototype.addProjectile = function (o) {
    return PVZ.projectiles.add(o);
  };

  Battle.prototype.spawnSun = function (x, y, value, sky) {
    PVZ.suns.add(x, y, value, sky);
  };

  Battle.prototype.after = function (delay, fn) {
    this.timers.push({ t: delay, fn: fn });
  };

  /* ============================================================
   * 伤害
   * ============================================================ */
  Battle.prototype.hurtZombie = function (z, amt, opts) {
    if (!z || z.dead) return;
    opts = opts || {};
    var mul = PVZ.status.damageMul(z);
    if (opts.chill) PVZ.status.chill(z, opts.chill, 3.4);
    if (opts.burn) PVZ.status.burn(z, opts.burn, 3);
    if (opts.stun) PVZ.status.stun(z, opts.stun);
    if (opts.stunChance && Math.random() < opts.stunChance) PVZ.status.stun(z, opts.stunTime || 1.5);
    z.damage(amt * mul, opts);
    if (z.dead && opts.killSun) {
      this.spawnSun(z.x, grid.groundY(z.lane) - 30, opts.killSun, false);
    }
  };

  Battle.prototype.explode = function (x, y, dmg, radius, opts) {
    this.explodeAt(x, y, dmg, radius, opts);
    this.shake = Math.max(this.shake, 9);
    PVZ.sfx.play('boom');
  };

  Battle.prototype.explodeAt = function (x, gy, dmg, radius, opts) {
    opts = opts || {};
    var zs = this.zombies;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.dead) continue;
      var zy = grid.groundY(z.lane);
      if (M.dist(x, gy, z.x, zy) > radius * 0.9 + 26) continue;
      if (opts.silent) z.damage(dmg, { ignoreArmor: false });
      else this.hurtZombie(z, dmg, opts);
    }
    if (!opts.silent) {
      PVZ.fx.ring(x, gy, 12, radius + 20, opts.color || '#ffd75e', 0.5, 6);
      PVZ.fx.burst(x, gy - 14, 16, opts.color || '#ffd75e', 210, 6, 0.6);
      PVZ.fx.burst(x, gy - 14, 8, '#ffffff', 140, 4, 0.4);
      if (!opts.noShake) this.shake = Math.max(this.shake, 6);
    }
  };

  /* ============================================================
   * 僵尸
   * ============================================================ */
  Battle.prototype.spawnZombie = function (id, lane, x) {
    var def = PVZ.ZOMBIES[id];
    if (!def) { PVZ.warn('未知僵尸 ' + id); return null; }
    if (this.zombies.length >= 42) return null;   // 硬上限
    lane = M.clamp(lane == null ? this.nextLane() : lane, 0, ROWS - 1);
    var z = new PVZ.Zombie(def, lane, x == null ? 960 + M.rand(0, 40) : x, this);
    z.uid = this.uid++;
    this.zombies.push(z);
    if (def.boss) {
      this.flashPurple = 0.8;
      this.shake = 12;
      PVZ.sfx.play('boss');
    }
    return z;
  };

  /* 轮转选行：避免随机把一整波都塞进同一条路，那种局面玩家无从应对 */
  Battle.prototype.nextLane = function () {
    this.laneCursor = (this.laneCursor + 1 + M.randInt(0, 1)) % ROWS;
    return this.laneCursor;
  };

Battle.prototype.spawnWave = function (id, n, spread) {
  /* 排进队列而不是用 after(闭包)：闭包没法存盘，
   * 存档还原时「已在路上还没出场」的僵尸必须能一起还原。 */
  var gap = spread || 1.6;
  for (var i = 0; i < n; i++) {
    this.spawnQueue.push({
      t: i * gap + M.rand(0, 0.5),
      z: id,
      lane: this.nextLane(),
      x: 960 + M.rand(0, 30)
    });
  }
};

Battle.prototype.stepSpawns = function (dt) {
  var q = this.spawnQueue;
  for (var i = q.length - 1; i >= 0; i--) {
    q[i].t -= dt;
    if (q[i].t > 0) continue;
    var e = q[i];
    PVZ.swapRemove(q, i);
    this.spawnZombie(e.z, e.lane, e.x);
  }
};

  Battle.prototype.removeZombie = function (z) {
    z.dead = true;
    var i = this.zombies.indexOf(z);
    if (i >= 0) PVZ.swapRemove(this.zombies, i);
  };

  Battle.prototype.onZombieKilled = function (z) {
    this.kills++;
    PVZ.store.bump('kills');
    PVZ.fx.burst(z.x, grid.groundY(z.lane) - 40, 7, '#c9d6a8', 120, 4, 0.5);
    if (z.def.boss) {
      this.shake = 16;
      this.flashPurple = 1;
      PVZ.fx.ring(z.x, z.y, 20, 300, '#e39bff', 1.4, 12);
    }
  };

  Battle.prototype.startStorm = function (dur) {
    this.storm = Math.max(this.storm, dur);
    PVZ.sfx.play('boss');
    PVZ.fx.text(PVZ.W / 2, 120, '融合风暴来袭！', '#e39bff');
  };

  Battle.prototype.onFusion = function (def) {
    this.fusionCount++;
    if (this.hud) this.hud.onFusion(def);
  };

  /* ============================================================
   * 种植 / 融合
   * ============================================================ */
  Battle.prototype.canAfford = function (id) {
    var d = PVZ.PLANTS[id];
    return d && this.sun >= d.cost && (this.cool[id] || 0) <= 0;
  };

  Battle.prototype.plantSeed = function (id, cell) {
    var def = PVZ.PLANTS[id];
    if (!def) return { ok: false, msg: '未知植物' };
    if (!cell) return { ok: false, msg: '放到草坪上' };
    if (this.plantAt(cell.c, cell.r)) return { ok: false, msg: '这格已经有植物了' };
    if (def.cost > this.sun) return { ok: false, msg: '阳光不足' };
    if ((this.cool[id] || 0) > 0) return { ok: false, msg: '卡片冷却中' };

    this.spendSun(def.cost);
    this.cool[id] = def.cooldown;
    var p = new PVZ.Plant(def, cell.c, cell.r, this);
    this.addPlant(p);
    PVZ.sfx.play('plant');
    PVZ.fx.ring(p.x, p.y, 6, 40, '#cdeaa8', 0.35, 3);
    PVZ.fx.burst(p.x, p.y - 6, 6, '#8fbf5a', 90, 3.5, 0.35);
    return { ok: true };
  };

  /* 卡片 -> 格子：有植物则融合，没有则种植 */
  Battle.prototype.applyCard = function (id, cell) {
    var def = PVZ.PLANTS[id];
    var target = this.plantAt(cell.c, cell.r);
    if (target) {
      var r = PVZ.fusionOps.commit(this, def, cell, false, null);
      if (r.ok) this.cool[id] = def.cooldown;
      return r;
    }
    return this.plantSeed(id, cell);
  };

  /* 植物 -> 植物 */
  Battle.prototype.applyPlantFusion = function (srcPlant, cell) {
    var target = this.plantAt(cell.c, cell.r);
    if (!target) {
      return { ok: false, msg: '拖到另一株植物上才能融合' };
    }
    if (target === srcPlant) return { ok: false, msg: '不能和自己融合' };
    return PVZ.fusionOps.commit(this, srcPlant.def, cell, true, srcPlant);
  };

  Battle.prototype.removeAt = function (cell) {
    var p = this.plantAt(cell.c, cell.r);
    if (!p) return false;
    this.removePlant(p, false);
    PVZ.sfx.play('shovel');
    PVZ.fx.burst(p.x, p.y - 16, 8, '#c9a86a', 110, 4, 0.45);
    return true;
  };

  /* ============================================================
   * 输入
   * ============================================================ */
  Battle.prototype.onPointer = function (kind, p, e) {
    if (this.isPaused()) return;
    if (this.state !== 'play') return;

    if (kind === 'down') {
      /* 1. 收阳光优先 */
      if (PVZ.suns.pick(p.x, p.y)) return;

      var cell = grid.pxToCell(p.x, p.y);

      /* 2. 铲子 */
      if (this.shovelMode) {
        if (cell && this.removeAt(cell)) {
          this.shovelMode = false;
          if (this.hud) this.hud.setShovel(false);
        }
        return;
      }

      /* 3. 点选模式：已选卡片 */
      if (this.selected) {
        if (cell) {
          var r = this.applyCard(this.selected, cell);
          if (r.ok) {
            this.selected = null;
            if (this.hud) this.hud.setSelected(null);
          } else {
            this.toast(r.msg);
            PVZ.sfx.play('click');
          }
        } else {
          this.selected = null;
          if (this.hud) this.hud.setSelected(null);
        }
        return;
      }

      /* 4. 拖动场上植物 */
      if (cell) {
        var pl = this.plantAt(cell.c, cell.r);
        if (pl) {
          this.beginDrag({ type: 'plant', plant: pl, def: pl.def }, p);
        }
      }
    } else if (kind === 'move') {
      if (PVZ.input.down) PVZ.suns.sweep(p.x, p.y);
    }
  };

  Battle.prototype.beginDrag = function (src, pt) {
    this.drag = {
      src: src,
      x: pt.x, y: pt.y, sx: pt.x, sy: pt.y,
      moved: false, cell: null, valid: false, msg: ''
    };
    window.addEventListener('pointermove', this._wm);
    window.addEventListener('pointerup', this._wu);
    window.addEventListener('pointercancel', this._wu);
    this.updateDrag(pt);
  };

  Battle.prototype.removeDragListeners = function () {
    window.removeEventListener('pointermove', this._wm);
    window.removeEventListener('pointerup', this._wu);
    window.removeEventListener('pointercancel', this._wu);
  };

  Battle.prototype.updateDrag = function (pt) {
    var d = this.drag;
    if (!d) return;
    d.x = pt.x; d.y = pt.y;
    if (Math.abs(pt.x - d.sx) > 6 || Math.abs(pt.y - d.sy) > 6) d.moved = true;
    d.cell = grid.pxToCell(pt.x, pt.y);

    if (!d.moved) { d.valid = false; d.msg = ''; return; }

    if (d.src.type === 'card') {
      var target = d.cell ? this.plantAt(d.cell.c, d.cell.r) : null;
      if (d.cell && target) {
        var r = PVZ.fusionOps.check(this, d.src.def, d.cell);
        d.valid = r.ok; d.msg = r.msg || '';
      } else if (d.cell) {
        var cd0 = d.src.def;
        d.valid = this.sun >= cd0.cost && (this.cool[d.src.id] || 0) <= 0;
        d.msg = d.valid ? '' : (this.sun < cd0.cost ? '阳光不足' : '冷却中');
      } else {
        d.valid = false; d.msg = '';
      }
    } else {
      if (d.cell) {
        var t2 = this.plantAt(d.cell.c, d.cell.r);
        if (t2 && t2 !== d.src.plant) {
          var r2 = PVZ.fusionOps.check(this, d.src.def, d.cell);
          d.valid = r2.ok; d.msg = r2.msg || '';
        } else {
          d.valid = false;
        }
      } else d.valid = false;
    }
  };

  Battle.prototype.onWindowMove = function (e) {
    if (!this.drag) return;
    var pt = PVZ.input.fromClient(e.clientX, e.clientY);
    this.updateDrag(pt);
  };

  Battle.prototype.onWindowUp = function (e) {
    if (!this.drag) return;
    var pt = PVZ.input.toLogic(e);
    this.updateDrag(pt);
    var d = this.drag;
    this.drag = null;
    this.removeDragListeners();

    if (!d.moved) {
      /* 视为点击：卡片进入点选模式 */
      if (d.src.type === 'card') {
        if (this.selected === d.src.id) {
          this.selected = null;
          if (this.hud) this.hud.setSelected(null);
        } else {
          this.selected = d.src.id;
          if (this.hud) this.hud.setSelected(d.src.id);
          PVZ.sfx.play('click');
        }
      }
      return;
    }

    if (!d.cell) return;

    if (d.src.type === 'card') {
      var r = this.applyCard(d.src.id, d.cell);
      if (!r.ok) this.failCard(d.src.id, r.msg);
      else this.afterPlantSuccess(d.src.id);
    } else {
      var r2 = this.applyPlantFusion(d.src.plant, d.cell);
      if (!r2.ok) {
        this.toast(r2.msg);
        if (this.hud) this.hud.flashCard(null);
      }
    }
  };

  Battle.prototype.afterPlantSuccess = function (id) {
    if (this.selected === id) {
      this.selected = null;
      if (this.hud) this.hud.setSelected(null);
    }
  };

  Battle.prototype.failCard = function (id, msg) {
    this.toast(msg || '无法执行');
    PVZ.sfx.play('click');
    if (this.hud) this.hud.flashCard(id);
  };

  Battle.prototype.toast = function (msg) {
    if (this.hud) this.hud.toast(msg);
  };

  Battle.prototype.onKey = function (key) {
    if (key === 'Escape') {
      if (this.state !== 'play') return;
      this.paused = !this.paused;
      if (this.hud) this.hud.showPause(this.paused);
    } else if (key === ' ') {
      PVZ.speed = PVZ.speed === 1 ? 2 : 1;
      if (this.hud) this.hud.setSpeed(PVZ.speed);
    }
  };

  /* ============================================================
   * 更新
   * ============================================================ */
  Battle.prototype.update = function (dt) {
    if (this.isPaused()) return;

    /* 融合定格：短暂停一下逻辑，让玩家看清紫爆 */
    if (this.freezeFrame > 0) { this.freezeFrame -= dt; }
    else {
      this.t += dt;
      this.stepTimeline();
      this.stepSpawns(dt);
      this.stepPlants(dt);
      this.stepZombies(dt);
      PVZ.projectiles.update(dt, this);
      PVZ.suns.update(dt, this);
    }

    PVZ.fx.update(dt);
    this.stepCarts(dt);
    this.stepTimers(dt);

    /* 卡片冷却与天空阳光 */
    for (var id in this.cool) {
      if (this.cool[id] > 0) this.cool[id] = Math.max(0, this.cool[id] - dt);
    }
    this.sunTimer -= dt;
    if (this.sunTimer <= 0) {
      this.sunTimer = M.rand(7.5, 10.5);
      PVZ.suns.add(M.rand(G.x + 40, G.x + COLS * G.cw - 40), -20, 25, true);
    }

    if (this.storm > 0) this.storm -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.flashPurple > 0) this.flashPurple = Math.max(0, this.flashPurple - dt * 1.6);
    if (this.hintT > 0) this.hintT -= dt;

    if (this.endless) this.stepEndless(dt);
    this.checkEnd(dt);
    if (this.hud) this.hud.update(dt);

    /* 自动存档：每 4 秒落一次盘，最坏情况只丢 4 秒进度 */
    this.saveT += dt;
    if (this.saveT >= 4) {
      this.saveT = 0;
      this.saveSnapshot();
    }
  };

  Battle.prototype.stepTimeline = function () {
    while (this.ti < this.tl.length && this.tl[this.ti].at <= this.t) {
      this.fireEvent(this.tl[this.ti]);
      this.ti++;
    }
  };

  Battle.prototype.fireEvent = function (ev) {
    if (ev.ev === 'spawn') {
      this.spawnWave(ev.z, ev.n || 1, ev.spread);
    } else if (ev.ev === 'flag') {
      this.flags++;
      PVZ.sfx.play('flag');
      if (this.flags === this.totalFlags && this.totalFlags > 0) {
        PVZ.fx.text(PVZ.W / 2, 140, '最后一大波！', '#ffd75e');
      }
    } else if (ev.ev === 'storm') {
      this.startStorm(ev.dur || 12);
    } else if (ev.ev === 'boss') {
      this.bossSpawned = true;
      this.spawnZombie(ev.z, 2, 980);
      PVZ.fx.text(PVZ.W / 2, 150, 'BOSS 出现', '#e39bff');
    }
    /* 'end' 只是标记，无需处理 */
  };

  Battle.prototype.stepEndless = function (dt) {
    this.waveT -= dt;
    if (this.waveT > 0) return;
    this.wave++;
    var w = PVZ.endlessWave(this.wave);
    this.spawnWave(w.z, w.n, w.spread);
    this.waveT = Math.max(4.5, 13 - this.wave * 0.35);
    if (this.wave % 5 === 0) {
      this.startStorm(10);
      PVZ.fx.text(PVZ.W / 2, 140, '第 ' + this.wave + ' 波 · 融合风暴', '#e39bff');
    }
  };

  Battle.prototype.stepPlants = function (dt) {
    var ps = this.plants;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.update(dt);
    }
  };

  Battle.prototype.stepZombies = function (dt) {
    var zs = this.zombies;
    for (var i = zs.length - 1; i >= 0; i--) {
      var z = zs[i];
      z.update(dt);

      /* 变异体融合 */
      if (!z.dead && z.def.mutate && !z.def.boss && z.fuseCd <= 0) {
        if (!PVZ.fusionOps.tryZombieFusion(this, z)) z.fuseCd = 0.5;
      }

      /* 突破防线 */
      if (!z.dead && z.x < CUTOFF) {
        var cart = this.carts[z.lane];
        if (cart && !cart.used && !cart.active) {
          cart.active = true;
          PVZ.sfx.play('cart');
        } else if (z.x < G.x - 46) {
          this.triggerLose();
        }
      }

      /* 清理尸体 */
      if (z.dead && z.deathT > 0.9) {
        PVZ.swapRemove(zs, i);
      }
    }
  };

  Battle.prototype.stepCarts = function (dt) {
    for (var i = 0; i < this.carts.length; i++) {
      var c = this.carts[i];
      if (!c.active) continue;
      c.x += 620 * dt;
      c.spin += dt * 18;
      /* 碾压 */
      for (var j = this.zombies.length - 1; j >= 0; j--) {
        var z = this.zombies[j];
        if (z.lane !== c.lane || z.dead) continue;
        if (Math.abs(z.x - c.x) < 46) {
          this.hurtZombie(z, 9999, {});
          PVZ.fx.burst(z.x, grid.groundY(z.lane) - 30, 8, '#c9d6a8', 160, 4, 0.5);
        }
      }
      PVZ.fx.spawn(c.x - 10, grid.groundY(c.lane) - 6, {
        vx: -60, vy: -20, life: 0.35, size: 4, color: '#d8cfa8', kind: 1, g: 100
      });
      if (c.x > 980) {
        c.active = false;
        c.used = true;
      }
    }
  };

  Battle.prototype.stepTimers = function (dt) {
    var ts = this.timers;
    for (var i = ts.length - 1; i >= 0; i--) {
      ts[i].t -= dt;
      if (ts[i].t <= 0) {
        var fn = ts[i].fn;
        PVZ.swapRemove(ts, i);
        fn();
      }
    }
  };

  Battle.prototype.checkEnd = function (dt) {
    if (this.state === 'lose') {
      this.loseT += dt;
      if (this.loseT > 1.1) {
        PVZ.sfx.play('lose');
        this.finish(false);
      }
      return;
    }
    if (this.state !== 'play') return;

    var cleared = !this.endless && this.ti >= this.tl.length && this.zombies.length === 0;
    if (cleared) {
      this.winT += dt;
      if (this.winT > 1.6) {
        PVZ.sfx.play('win');
        this.finish(true);
      }
    }
  };

  Battle.prototype.triggerLose = function () {
    if (this.state !== 'play') return;
    this.state = 'lose';
    this.loseT = 0;
    this.shake = 14;
    PVZ.fx.text(PVZ.W / 2, 200, '防线失守', '#ff8a6a');
  };

  Battle.prototype.finish = function (win) {
    if (this.state === 'win' || this.state === 'lost-done') return;
    this.state = 'lost-done';
    /* 这一局已经结束了，不该再提示「继续」 */
    PVZ.store.clearSnapshot();
    var lv = this.level;
    var stars = 0;
    if (win) {
      var used = 0;
      for (var i = 0; i < this.carts.length; i++) if (this.carts[i].used || this.carts[i].active) used++;
      stars = used === 0 ? 3 : (used <= 2 ? 2 : 1);
      PVZ.store.setStars(lv.id, stars);
      PVZ.store.unlock(lv.id + 1);
      PVZ.store.bump('cleared');
      PVZ.store.save();
    }
    PVZ.scene.go('result', {
      battle: this,
      win: win,
      level: lv,
      stars: stars,
      sun: this.sun,
      kills: this.kills,
      fusions: this.fusionCount,
      wave: this.wave
    });
  };

  /* ============================================================
   * 存档快照
   * ------------------------------------------------------------
   * 只存「还原所必需」的状态：粒子、拖拽、闪白、镜头抖动这些
   * 瞬时玩意儿一律不存 —— 存了反而会让回来时的画面很怪。
   * 还原时未知 id 直接跳过，所以以后删改植物/僵尸/关卡，
   * 旧快照最多是少几株植物，不会整局崩掉。
   * ============================================================ */
  var SNAP_V = 1;
  function r2(v) { return Math.round(v * 100) / 100; }

  Battle.prototype.serialize = function () {
    var i, o;

    var ps = [];
    for (i = 0; i < this.plants.length; i++) {
      var p = this.plants[i];
      if (p.dead) continue;
      ps.push({
        id: p.def.id, c: p.c, r: p.r,
        hp: r2(p.hp), armT: r2(p.armT), armed: p.armed ? 1 : 0,
        prodT: r2(p.prodT), cd: r2(p.cd), busy: r2(p.busy),
        burstT: r2(p.burstT || 0),
        spent: p.spent ? 1 : 0
      });
    }

    var zs = [];
    for (i = 0; i < this.zombies.length; i++) {
      var z = this.zombies[i];
      if (z.dead) continue;
      zs.push({
        id: z.def.id, lane: z.lane, x: r2(z.x),
        hp: r2(z.hp), armor: r2(z.armor), st: z.state,
        eatT: r2(z.eatT),
        chill: r2(z.chill), chillMul: r2(z.chillMul),
        burnT: r2(z.burnT), burnDps: r2(z.burnDps),
        stun: r2(z.stun), ph: z.phaseIdx
      });
    }

    var carts = [];
    for (i = 0; i < this.carts.length; i++) {
      o = this.carts[i];
      /* 正在冲的割草机也算用掉了，否则读档能白捡一台 */
      carts.push({ used: (o.used || o.active) ? 1 : 0 });
    }

    var cool = {};
    for (var id in this.cool) {
      if (this.cool.hasOwnProperty(id)) cool[id] = r2(this.cool[id]);
    }

    var q = [];
    for (i = 0; i < this.spawnQueue.length; i++) {
      o = this.spawnQueue[i];
      q.push({ t: r2(o.t), z: o.z, lane: o.lane, x: r2(o.x) });
    }

    return {
      sv: SNAP_V,
      lv: this.level.id,
      t: r2(this.t), ti: this.ti,
      sun: Math.floor(this.sun),
      flags: this.flags, wave: this.wave, waveT: r2(this.waveT),
      storm: r2(this.storm),
      kills: this.kills, fusions: this.fusionCount,
      sunTimer: r2(this.sunTimer), laneCursor: this.laneCursor,
      boss: this.bossSpawned ? 1 : 0,
      cool: cool, carts: carts,
      plants: ps, zombies: zs, queue: q,
      at: Date.now()
    };
  };

  /* 只在「还能继续打」的时候存，胜负已定就不该留快照 */
  Battle.prototype.saveSnapshot = function () {
    if (this.state !== 'play' || !PVZ.store) return false;
    PVZ.store.setSnapshot(this.serialize());
    return true;
  };

  Battle.prototype.restore = function (d) {
    if (!d || d.sv !== SNAP_V) return false;
    var i;

    this.t = d.t;
    this.ti = M.clamp(d.ti | 0, 0, this.tl.length);
    this.sun = d.sun;
    this.flags = d.flags | 0;
    this.wave = d.wave | 0;
    this.waveT = d.waveT;
    this.storm = d.storm || 0;
    this.kills = d.kills | 0;
    this.fusionCount = d.fusions | 0;
    this.sunTimer = d.sunTimer;
    this.laneCursor = d.laneCursor | 0;
    this.bossSpawned = !!d.boss;
    this.hintT = 0;

    for (i = 0; i < this.carts.length; i++) {
      var c = d.carts && d.carts[i];
      if (!c) continue;
      this.carts[i].used = !!c.used;
      this.carts[i].active = false;
      this.carts[i].x = 74;
    }

    for (var id in this.cool) {
      if (this.cool.hasOwnProperty(id)) this.cool[id] = 0;
    }
    if (d.cool) {
      for (var k in d.cool) {
        if (d.cool.hasOwnProperty(k) && this.cool.hasOwnProperty(k)) {
          this.cool[k] = d.cool[k];
        }
      }
    }

    var ps = d.plants || [];
    for (i = 0; i < ps.length; i++) {
      var s = ps[i];
      var def = PVZ.plantById(s.id);
      if (!def) continue;
      if (s.c < 0 || s.c >= COLS || s.r < 0 || s.r >= ROWS) continue;
      if (this.occ[s.r * COLS + s.c]) continue;
      var p = new PVZ.Plant(def, s.c, s.r, this);
      p.hp = M.clamp(s.hp, 1, p.maxHp);
      p.armT = s.armT || 0;
      p.armed = !!s.armed;
      p.prodT = s.prodT || 0;
      p.cd = s.cd || 0;
      p.busy = s.busy || 0;
      p.burstT = s.burstT || 0;
      p.spent = !!s.spent;
      p.fusing = 0;
      this.addPlant(p);
    }

    var zs = d.zombies || [];
    for (i = 0; i < zs.length; i++) {
      var t = zs[i];
      var zd = PVZ.zombieById(t.id);
      if (!zd) continue;
      var z = new PVZ.Zombie(zd, M.clamp(t.lane | 0, 0, ROWS - 1), t.x, this);
      z.hp = M.clamp(t.hp, 1, z.maxHp);
      z.armor = M.clamp(t.armor || 0, 0, z.maxArmor);
      z.state = t.st || 'walk';
      z.eatT = t.eatT || 0;
      z.chill = t.chill || 0;
      z.chillMul = t.chillMul || 0;
      z.burnT = t.burnT || 0;
      z.burnDps = t.burnDps || 0;
      z.stun = t.stun || 0;
      z.phaseIdx = t.ph | 0;
      z.summonedOnce = z.phaseIdx > 0;
      z.px = z.x;
      z.y = grid.groundY(z.lane);
      this.zombies.push(z);
    }
    this.uid = this.zombies.length + 1;

    this.spawnQueue = [];
    var q = d.queue || [];
    for (i = 0; i < q.length; i++) {
      if (!PVZ.ZOMBIES[q[i].z]) continue;
      this.spawnQueue.push({ t: q[i].t, z: q[i].z, lane: q[i].lane, x: q[i].x });
    }

    this.resumed = true;
    return true;
  };

  /* ============================================================
   * 渲染
   * ============================================================ */
  Battle.prototype.render = function (alpha, ctx) {
    var t = PVZ.time;
    ctx.save();

    /* 屏幕震动 */
    if (this.shake > 0.2) {
      ctx.translate(M.rand(-this.shake, this.shake) * 0.4, M.rand(-this.shake, this.shake) * 0.4);
    }

    PVZ.drawBG(ctx, this.level.bg);

    this.drawCarts(ctx, t);
    this.drawHoverCell(ctx, t);
    this.drawUnits(ctx, t, alpha);
    PVZ.projectiles.draw(ctx, t);
    PVZ.suns.draw(ctx, t);
    PVZ.fx.draw(ctx);
    this.drawDragGhost(ctx, t);
    this.drawBossBar(ctx);

    ctx.restore();

    /* 融合风暴 / 紫爆 全屏脉动 */
    if (this.storm > 0 || this.flashPurple > 0) {
      var a = this.flashPurple > 0
        ? this.flashPurple * 0.22
        : 0.05 + Math.sin(t * 4) * 0.03;
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, a);
      ctx.fillStyle = getVignette(ctx);
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    }

    this.drawStormBanner(ctx, t);
    if (this.hintT > 0 && this.level.hint) this.drawHint(ctx, t);
    if (this.state === 'lose') {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, this.loseT * 0.6);
      ctx.fillStyle = '#3a0e0e';
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    }
    if (PVZ.DEBUG) this.drawDebugOverlay(ctx);
  };

  Battle.prototype.drawCarts = function (ctx, t) {
    for (var i = 0; i < this.carts.length; i++) {
      var c = this.carts[i];
      if (c.used && !c.active) continue;
      var y = grid.groundY(c.lane);
      ctx.save();
      ctx.translate(c.x, y);
      PVZ.P.shadow(ctx, 16, 5);
      /* 车身 */
      PVZ.P.rrect(ctx, -14, -22, 28, 18, 5, '#c94f3d', '#2b2118');
      PVZ.P.rrect(ctx, -10, -26, 16, 8, 3, '#e07a5f', '#2b2118', 2);
      /* 轮子 */
      PVZ.P.circle(ctx, -8, 0, 5, '#3a3a3a', '#1c1c1c', 2);
      PVZ.P.circle(ctx, 8, 0, 5, '#3a3a3a', '#1c1c1c', 2);
      /* 刀片 */
      ctx.save();
      ctx.translate(14, -14);
      ctx.rotate(c.spin);
      for (var k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        PVZ.P.poly(ctx, [[0, -2], [9, 0], [0, 2]], '#cfd6dc', '#5b666e', 1.5);
      }
      ctx.restore();
      ctx.restore();
    }
  };

  Battle.prototype.drawHoverCell = function (ctx, t) {
    var cell = null, ok = false;
    if (this.drag && this.drag.moved) { cell = this.drag.cell; ok = this.drag.valid; }
    else if (this.selected && PVZ.input.x) cell = grid.pxToCell(PVZ.input.x, PVZ.input.y);

    if (!cell) return;
    var x = grid.cellX(cell.c) - G.cw / 2;
    var y = G.y + cell.r * G.ch;
    var target = this.plantAt(cell.c, cell.r);
    var pulse = 0.55 + Math.sin(t * 8) * 0.2;

    ctx.save();
    ctx.globalAlpha = pulse * 0.75;
    ctx.fillStyle = ok ? 'rgba(120,255,140,.28)' : 'rgba(255,90,80,.26)';
    ctx.fillRect(x + 3, y + 3, G.cw - 6, G.ch - 6);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = ok ? '#9cff9c' : '#ff8a75';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, G.cw - 6, G.ch - 6);

    /* 可融合时，在目标格上画一个融合环 */
    if (target && ok) {
      ctx.globalAlpha = 0.5 + Math.sin(t * 10) * 0.25;
      ctx.strokeStyle = '#e39bff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(grid.cellX(cell.c), grid.groundY(cell.r) - 28, 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  Battle.prototype.drawUnits = function (ctx, t, alpha) {
    var list = this.renderList;
    list.length = 0;
    var i;
    for (i = 0; i < this.plants.length; i++) list.push(this.plants[i]);
    for (i = 0; i < this.zombies.length; i++) list.push(this.zombies[i]);

    list.sort(function (a, b) {
      var ra = a.r !== undefined ? a.r : a.lane;
      var rb = b.r !== undefined ? b.r : b.lane;
      if (ra !== rb) return ra - rb;
      var pa = a.c !== undefined ? 0 : 1;   // 同一行先植物
      var pb = b.c !== undefined ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return (b.x || 0) - (a.x || 0);
    });

    for (i = 0; i < list.length; i++) {
      var u = list[i];
      if (u.def && u.c !== undefined) this.drawOnePlant(ctx, u, t);
      else this.drawOneZombie(ctx, u, t, alpha);
    }
  };

  Battle.prototype.drawOnePlant = function (ctx, p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.recoil > 0) ctx.translate(-p.recoil * 4, 0);
    if (p.flash > 0) {
      ctx.save();
      ctx.globalAlpha = p.flash * 3;
      ctx.globalCompositeOperation = 'lighter';
      PVZ.P.rrect(ctx, -24, -64, 48, 64, 10, '#ffffff', null);
      ctx.restore();
    }
    PVZ.drawPlant(ctx, p.def, t, p.seed, 'full', {
      hp: p.maxHp ? p.hp / p.maxHp : 1,
      busy: p.busy > 0 || p.windupT > 0,
      armed: p.armed
    });
    ctx.restore();

    /* 血条：只在受伤后短暂显示 */
    if (p.hp < p.maxHp && p.def.hp > 400) {
      var r = Math.max(0, p.hp / p.maxHp);
      PVZ.P.hpBar(ctx, p.x - 20, p.y + 4, 40, 5, r, r > 0.4 ? '#6ed36c' : '#e8b04a');
    }
  };

  Battle.prototype.drawOneZombie = function (ctx, z, t, alpha) {
    ctx.save();
    var sc = z.def.scale || 1;
    ctx.translate(z.x, z.y);
    if (z.dead) {
      var k = Math.min(1, z.deathT / 0.8);
      ctx.globalAlpha = 1 - k;
      ctx.translate(0, k * 10);
      ctx.rotate(-k * 1.15);
    }
    ctx.scale(sc, sc);
    PVZ.drawZombie(ctx, z.def, t, z.seed, 'full', {
      phase: z.phase,
      state: z.state,
      chill: z.chill,
      burn: z.burnT,
      flash: z.flash
    });
    ctx.restore();

    if (!z.dead && (z.hpBarT > 0 || z.def.boss)) {
      var total = z.maxHp + z.maxArmor;
      var cur = Math.max(0, z.hp + z.armor);
      var r = total > 0 ? cur / total : 1;
      var w = z.def.boss ? 90 : 44;
      PVZ.P.hpBar(ctx, z.x - w / 2, z.y - 104 * sc - 8, w, z.def.boss ? 7 : 5, r,
        r > 0.5 ? '#6ed36c' : (r > 0.22 ? '#e8b04a' : '#e2573f'));
    }
  };

  Battle.prototype.drawDragGhost = function (ctx, t) {
    var d = this.drag;
    if (!d || !d.moved) return;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.translate(d.x, d.y + 26);
    var art = d.src.def.artSpec ? PVZ.ART_PLANTS[d.src.def.artSpec.base] : PVZ.ART_PLANTS[d.src.def.art];
    var s = 0.85;
    ctx.scale(s, s);
    PVZ.drawPlant(ctx, d.src.def, t, 0.4, 'full', { hp: 1, armed: true, busy: false });
    ctx.restore();

    if (d.msg) {
      ctx.save();
      ctx.font = 'bold 13px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20,14,8,.8)';
      ctx.strokeText(d.msg, d.x, d.y + 52);
      ctx.fillStyle = '#ffd0c0';
      ctx.fillText(d.msg, d.x, d.y + 52);
      ctx.restore();
    }
  };

  Battle.prototype.drawBossBar = function (ctx) {
    var boss = null;
    for (var i = 0; i < this.zombies.length; i++) {
      if (this.zombies[i].def.boss && !this.zombies[i].dead) { boss = this.zombies[i]; break; }
    }
    if (!boss) return;
    var w = 420, x = (PVZ.W - w) / 2, y = 76;
    var r = Math.max(0, boss.hp / boss.maxHp);
    ctx.save();
    ctx.globalAlpha = 0.9;
    PVZ.P.rrect(ctx, x - 4, y - 4, w + 8, 22, 11, 'rgba(20,14,24,.75)', '#6a4a86', 2);
    PVZ.P.rrect(ctx, x, y, w * r, 14, 7, '#c86bf5', null);
    ctx.font = 'bold 12px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3e2ff';
    ctx.fillText(boss.def.name + '  ' + Math.ceil(r * 100) + '%', PVZ.W / 2, y + 11);
    ctx.restore();
  };

  Battle.prototype.drawStormBanner = function (ctx, t) {
    if (this.storm <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e39bff';
    ctx.fillText('融合风暴  ' + Math.ceil(this.storm) + 's', PVZ.W / 2, 112);
    ctx.restore();
  };

  Battle.prototype.drawHint = function (ctx, t) {
    var a = Math.min(1, this.hintT / 1.2);
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(18,14,8,.75)';
    var txt = this.level.hint;
    ctx.strokeText(txt, PVZ.W / 2, 132);
    ctx.fillStyle = '#fff3c8';
    ctx.fillText(txt, PVZ.W / 2, 132);
    ctx.restore();
  };

  Battle.prototype.drawDebugOverlay = function (ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,80,80,.35)';
    ctx.lineWidth = 1;
    for (var c = 0; c <= COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(G.x + c * G.cw, G.y);
      ctx.lineTo(G.x + c * G.cw, G.y + ROWS * G.ch);
      ctx.stroke();
    }
    for (var r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(G.x, G.y + r * G.ch);
      ctx.lineTo(G.x + COLS * G.cw, G.y + r * G.ch);
      ctx.stroke();
    }
    ctx.font = '11px ui-monospace,monospace';
    ctx.fillStyle = '#2b2118';
    ctx.fillText('fps ' + PVZ.fps + '  plants ' + this.plants.length + '  z ' + this.zombies.length, G.x + 6, G.y - 6);
    ctx.restore();
  };

  /* ============================================================
   * 注册场景
   * ============================================================ */
  PVZ.SCENES.battle = function (payload) {
    return new Battle(payload);
  };
})();
