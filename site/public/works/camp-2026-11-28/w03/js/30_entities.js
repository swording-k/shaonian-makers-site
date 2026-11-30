/* ============================================================
 * 30_entities.js —— 植物与僵尸的行为
 * ------------------------------------------------------------
 * 行为分派只发生在 atk.kind 上（6 种），新增植物只填数据不写逻辑。
 * 所有计时用秒，逻辑步长固定 1/60，禁止「每帧 ×0.5」这种写法。
 * ============================================================ */
(function () {
  var G = PVZ.GRID;
  var M = PVZ.M;
  var grid = PVZ.grid;

  /* ============================================================
   * 植物
   * ============================================================ */
  function Plant(def, c, r, battle) {
    this.def = def;
    this.c = c;
    this.r = r;
    this.battle = battle;
    this.x = grid.cellX(c);
    this.y = grid.groundY(r);
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.t = 0;
    this.seed = M.hash01(def.id + c + r + (Math.random() * 997 | 0));
    this.cd = 0.4 + Math.random() * 0.4;   // 轻微错开攻击节奏
    this.prodT = def.prod ? (def.prod.firstDelay || 3) : 0;
    this.armT = (def.atk && def.atk.arm) || 0;
    this.armed = this.armT <= 0;
    this.busy = 0;          // 大嘴花咀嚼 / 窝瓜蓄力
    this.windupT = 0;       // 窝瓜起身计时
    this.burstT = 0;        // 散射大招的蓄力计时（大哥）
    this.fusing = 0;        // 融合锁定
    this.recoil = 0;
    this.flash = 0;
    this.dead = false;
    this.spent = false;     // 铁瓜砸完后的墙形态
    this.tier = def.tier;
  }

  Plant.prototype.damage = function (amt, src) {
    if (this.dead) return;
    this.hp -= amt;
    this.flash = 0.14;
    var d = this.def;
    /* 受击触发：霜甲坚果冻住攻击者 */
    if (d.onBite && src) {
      PVZ.status.chill(src, d.onBite.chill, d.onBite.dur);
      PVZ.fx.burst(this.x, this.y - 30, 3, '#bfefff', 80, 3, 0.35);
    }
    /* 受击产阳光 */
    if (d.onHitSun && Math.random() < d.onHitSun.chance) {
      this.battle.spawnSun(this.x + 12, this.y - 26, d.onHitSun.amount, false);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    }
  };

  Plant.prototype.die = function () {
    if (this.dead) return;
    this.dead = true;
    this.battle.removePlant(this);
    PVZ.fx.burst(this.x, this.y - 20, 8, '#8fbf5a', 130, 4, 0.5);
    PVZ.sfx.play('hit');
  };

  Plant.prototype.update = function (dt) {
    var d = this.def;
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 6);

    if (this.fusing > 0) { this.fusing -= dt; return; }

    /* ---------- 生产阳光 ---------- */
    if (d.prod) {
      this.prodT -= dt;
      if (this.prodT <= 0) {
        this.prodT = d.prod.interval;
        this.battle.spawnSun(this.x + M.rand(-12, 12), this.y - 20, d.prod.amount, false);
        this.recoil = 0.3;
      }
    }

    /* ---------- 蓄力类（土豆雷出土 / 窝瓜起身） ---------- */
    if (!this.armed) {
      this.armT -= dt;
      if (this.armT <= 0) {
        this.armed = true;
        PVZ.fx.ring(this.x, this.y, 8, 34, '#ffd75e', 0.4, 3);
      }
      return;
    }

    if (this.busy > 0) { this.busy -= dt; return; }
    if (this.spent) return;

    var atk = d.atk;
    if (!atk) return;

    if (this.cd > 0) this.cd -= dt;

    switch (atk.kind) {
      case 'shoot': this.doShoot(dt, atk); break;
      case 'lob': this.doLob(dt, atk); break;
      case 'melee': this.doMelee(dt, atk); break;
      case 'aura': this.doAura(dt, atk); break;
      case 'selfboom': this.doBoom(dt, atk); break;
      case 'boost': break;   // 火炬树桩由投射物自己检测
    }
  };

  /* ---------- 射击 ---------- */
  Plant.prototype.doShoot = function (dt, atk) {
    var rows = atk.rows || [0];
    var b = this.battle;
    var anyTarget = false;
    for (var i = 0; i < rows.length; i++) {
      var lane = this.r + rows[i];
      if (lane < 0 || lane >= G.rows) continue;
      if (b.firstZombieAhead(lane, this.x - 10)) { anyTarget = true; break; }
    }
    if (!anyTarget) return;

    /* 周期性散射大招：独立计时，不占普通攻击的 cd。
     * 放在 cd 判定之前，否则一轮打满 3 秒的植物会永远轮不到它。 */
    if (atk.burst) {
      this.burstT += dt;
      if (this.burstT >= atk.burst.every) {
        this.burstT = 0;
        this.fireBurst(atk.burst);
      }
    }

    if (this.cd > 0) return;

    this.cd = atk.interval;
    this.recoil = 1;

    var shots = atk.shots || 1;
    for (var s = 0; s < shots; s++) {
      for (var j = 0; j < rows.length; j++) {
        var ln = this.r + rows[j];
        if (ln < 0 || ln >= G.rows) continue;
        if (!b.firstZombieAhead(ln, this.x - 10)) continue;
        b.addProjectile({
          kind: 'straight',
          visual: atk.proj,
          lane: ln,
          x: this.x + 24,
          y: grid.groundY(ln) - 40,
          vx: atk.speed || 380,
          dmg: atk.dmg,
          pierce: atk.pierce || 1,
          splash: atk.splash || 0,
          chill: atk.chill || 0,
          burn: atk.burn || 0,
          stun: atk.stun || 0,
          onKillSun: atk.onKillSun || 0,
          delay: s * (atk.gap || 0.14)
        });
      }
    }
    PVZ.sfx.play(atk.shots > 1 ? 'shootBig' : 'shoot');
  };

  /* ---------- 散射齐射（大哥的 150 发） ----------
   * 五条路平分，每条路内部再随机上下散开、速度各异，
   * 看起来是一片豌豆墙推过去 —— 但判定仍然是各自那条路，
   * 不会出现「视觉上擦过却没伤害」的欺骗感。 */
  Plant.prototype.fireBurst = function (cfg) {
    var b = this.battle;
    var total = cfg.shots || 150;
    var speed = cfg.speed || 520;
    var per = Math.ceil(total / G.rows);
    var left = total;
    for (var lane = 0; lane < G.rows; lane++) {
      var cnt = Math.min(per, left);
      left -= cnt;
      if (cnt <= 0) break;
      var gy = grid.groundY(lane);
      for (var j = 0; j < cnt; j++) {
        b.addProjectile({
          kind: 'straight',
          visual: cfg.proj || 'pea',
          lane: lane,
          x: this.x + 22,
          /* y 只影响画面：每条路内随机上下错开，形成"一片"而不是"一条" */
          y: gy - 42 + M.rand(-15, 15),
          vx: speed * M.rand(0.86, 1.16),
          dmg: cfg.dmg || 9,
          delay: j * 0.012 + Math.random() * 0.05
        });
      }
    }
    this.recoil = 1.6;
    b.shake = Math.max(b.shake, 7);
    PVZ.fx.ring(this.x + 18, this.y - 46, 10, 116, '#ffe27a', 0.4, 5);
    PVZ.fx.burst(this.x + 30, this.y - 46, 12, '#ffe9a0', 180, 5, 0.45);
    PVZ.fx.text(this.x, this.y - 88, '散射！', '#ffe27a');
    PVZ.sfx.play('shootBig');
  };

  /* ---------- 抛物（玉米 / 爆米花） ---------- */
  Plant.prototype.doLob = function (dt, atk) {
    if (this.cd > 0) return;
    var z = this.battle.firstZombieAhead(this.r, this.x - 10);
    if (!z) return;
    this.cd = atk.interval;
    this.recoil = 1;
    var b = this.battle;
    b.addProjectile({
      kind: 'lob',
      /* 视觉由数据决定，新增投手不用再改这里 */
      visual: atk.visual || (this.def.id === 'popcornpult' ? 'popcorn' : 'butter'),
      lane: z.lane,
      x: this.x + 6,
      y: this.y - 44,
      tx: z.x,
      ty: grid.groundY(z.lane),
      dur: 0.75,
      arc: atk.arc || 150,
      dmg: atk.dmg,
      splash: atk.splash || 46,
      burn: atk.burn || 0,
      chill: atk.chill || 0,
      stunChance: atk.stunChance || 0,
      stunTime: atk.stunTime || 1.5
    });
    PVZ.sfx.play('shoot');
  };

  /* ---------- 近战（大嘴花） ---------- */
  Plant.prototype.doMelee = function (dt, atk) {
    var b = this.battle;
    var z = b.zombieNear(this.r, this.x, atk.range || 74, true);
    if (!z) return;
    b.hurtZombie(z, atk.dmg, { melee: true });
    this.busy = atk.chew || 12;
    this.recoil = 1;
    PVZ.sfx.play('chomp');
    PVZ.fx.burst(z.x, grid.groundY(z.lane) - 44, 8, '#c4436b', 140, 4, 0.4);
    PVZ.fx.text(this.x, this.y - 56, '咀嚼中', '#ffb3c9');
    if (atk.aura) {
      /* 尖刺大嘴：顺手扎一下 */
      b.hurtZombie(z, atk.aura, {});
    }
  };

  /* ---------- 光环（地刺 / 荆棘之王） ---------- */
  Plant.prototype.doAura = function (dt, atk) {
    var b = this.battle;
    var list = b.zombies;
    var r = atk.range || 40;
    for (var i = 0; i < list.length; i++) {
      var z = list[i];
      if (z.lane !== this.r || z.dead) continue;
      if (Math.abs(z.x - this.x) > r + 10) continue;
      b.hurtZombie(z, atk.dps * dt, { silent: true });
      if (atk.burn && Math.random() < dt * 2) PVZ.status.burn(z, atk.burn, 2.4);
      /* 喷雾类：给一点可见的反馈，否则玩家看不出它在输出 */
      if (atk.puff && Math.random() < dt * 6) {
        PVZ.fx.burst(z.x - 4, grid.groundY(z.lane) - 42, 2, atk.puffColor || '#dcc6f7', 55, 3, 0.32);
      }
      if (atk.chill && Math.random() < dt * 1.6) PVZ.status.chill(z, atk.chill, 3);
    }
  };

  /* ---------- 自爆（樱桃 / 土豆 / 窝瓜 / 铁瓜） ---------- */
  Plant.prototype.doBoom = function (dt, atk) {
    var b = this.battle;
    if (atk.trigger === 'timer') {
      this.armT = (this.armT || 0) + dt;
      if (this.armT >= (atk.fuse || 0.95)) {
        this.explode(atk);
      }
      return;
    }
    /* 接近触发 */
    var z = b.zombieNear(this.r, this.x, atk.range || 44, false);
    if (!z) return;
    if (atk.windup) {
      this.windupT += dt;
      if (this.windupT >= atk.windup) this.explode(atk);
    } else {
      this.explode(atk);
    }
  };

  Plant.prototype.explode = function (atk) {
    var b = this.battle;
    b.explode(this.x, this.y, atk.dmg, atk.radius || 70, {
      plant: this.def.id,
      chill: atk.chill || 0,
      burn: atk.burn || 0
    });
    if (atk.after === 'wall') {
      this.spent = true;
      this.def = Object.assign({}, this.def, { atk: null, name: this.def.name + '（残骸）' });
      this.hp = atk.afterHp || 800;
      this.maxHp = this.hp;
      this.busy = 0;
      this.cd = 0;
    } else {
      this.hp = 0;
      this.die();
    }
  };

  /* ============================================================
   * 僵尸
   * ============================================================ */
  function Zombie(def, lane, x, battle) {
    this.def = def;
    this.lane = lane;
    this.laneF = lane;
    this.x = x;
    this.px = x;
    this.y = grid.groundY(lane);
    this.battle = battle;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.armor = def.armor || 0;
    this.maxArmor = this.armor;
    this.baseSpeed = def.speed;
    this.state = 'walk';
    this.eatT = 0;
    this.t = Math.random() * 10;
    this.seed = Math.random();
    this.phase = Math.random();
    this.chill = 0;
    this.chillMul = 0;
    this.burnT = 0;
    this.burnDps = 0;
    this.stun = 0;
    this.flash = 0;
    this.speedMul = 1;
    this.chargeT = 0;
    this.chargeMul = 1;
    this.dead = false;
    this.deathT = 0;
    this.vaulted = false;
    this.vaultT = 0;
    this.phaseIdx = 0;
    this.summonedOnce = false;
    this.fused = false;
    this.hpBarT = 0;
    this.fuseCd = 1.2;
  }

  Zombie.prototype.damage = function (amt, opts) {
    if (this.dead) return;
    opts = opts || {};
    if (!opts.ignoreArmor && this.armor > 0) {
      this.armor -= amt;
      if (this.armor < 0) {
        this.hp += this.armor;
        this.armor = 0;
        if (this.def.rage && !this.raged) {
          this.raged = true;
          this.speedMul *= 2;
          PVZ.fx.text(this.x, this.y - 96, '暴走！', '#ff9a5a');
        }
      }
    } else {
      this.hp -= amt;
    }
    this.flash = 0.1;
    this.hpBarT = 2.2;
    if (this.hp <= 0) this.die();
  };

  Zombie.prototype.die = function () {
    if (this.dead) return;
    this.dead = true;
    this.state = 'die';
    this.deathT = 0;
    this.battle.onZombieKilled(this);
  };

  Zombie.prototype.update = function (dt) {
    if (this.dead) { this.deathT += dt; return; }
    this.px = this.x;
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.hpBarT > 0) this.hpBarT -= dt;
    if (this.fuseCd > 0) this.fuseCd -= dt;

    var b = this.battle;

    /* 0. 状态结算（返回减速倍率） */
    var slow = PVZ.status.tick(this, dt);
    if (this.stun > 0) { this.stun -= dt; return; }
    if (this.dead) return;

    /* 1. Boss 阶段 */
    if (this.def.phases) this.checkPhases();

    /* 2. 撑杆跳 */
    if (this.vaultT > 0) {
      this.vaultT -= dt;
      this.x -= 240 * dt;
      if (this.vaultT <= 0) this.state = 'walk';
      return;
    }

    /* 3. 融合风暴：向最近的变异体靠拢 */
    if (b.storm > 0 && this.def.mutate) {
      var tgt = b.nearestMutant(this);
      if (tgt) {
        var dx = tgt.x - this.x;
        var dy = grid.groundY(tgt.lane) - grid.groundY(this.laneF);
        this.x += (dx > 0 ? 1 : -1) * this.baseSpeed * 1.5 * slow * dt;
        this.laneF += (dy > 0 ? 1 : -1) * Math.min(Math.abs(dy), 60 * dt) / G.ch * 0.6;
        this.laneF = M.clamp(this.laneF, 0, G.rows - 1);
        this.lane = Math.round(this.laneF);
        this.y = grid.groundY(this.laneF);
        this.phase += dt * 1.8;
        this.state = 'walk';
        return;
      }
    }

    /* 4. 找前方植物 */
    var p = b.plantAhead(this);
    if (p && !p.def.ground) {
      /* 撑杆跳：越过第一株 */
      if (this.def.vault && !this.vaulted) {
        this.vaulted = true;
        this.vaultT = 0.45;
        PVZ.fx.ring(this.x, this.y, 10, 40, '#d8c9a8', 0.3, 3);
        return;
      }
      this.state = 'eat';
      this.eatT += dt;
      var iv = this.def.bite.interval;
      if (this.eatT >= iv) {
        this.eatT = 0;
        p.damage(this.def.bite.dmg, this);
        PVZ.sfx.play('chomp', 120);
        if (this.def.smash) {
          PVZ.fx.ring(this.x - 14, this.y, 10, 46, '#c9a86a', 0.35, 5);
        }
      }
      return;
    }

    /* 5. 行走 */
    this.state = 'walk';
    var sp = this.baseSpeed * slow * this.speedMul;
    if (this.chargeT > 0) sp *= this.chargeMul;
    this.x -= sp * dt;
    this.phase += dt * (sp / 26) * 0.5 + dt * 0.4;

    /* 6. 舞者召唤 */
    if (this.def.summon && !this.summonedOnce && this.x < 830) {
      this.summonedOnce = true;
      var n = this.def.summon.n;
      for (var i = 0; i < n; i++) {
        b.spawnZombie(this.def.summon.zombies[i % this.def.summon.zombies.length],
          M.clamp(this.lane + (i === 0 ? -1 : 1), 0, G.rows - 1),
          this.x + 40 + i * 30);
      }
      PVZ.fx.text(this.x, this.y - 100, '伴舞登场', '#d8aef0');
    }
  };

  Zombie.prototype.checkPhases = function () {
    var ph = this.def.phases;
    if (!ph || this.phaseIdx >= ph.length) return;
    var ratio = this.hp / this.maxHp;
    while (this.phaseIdx < ph.length && ratio <= ph[this.phaseIdx].at) {
      var step = ph[this.phaseIdx++];
      this.doPhase(step);
    }
  };

  Zombie.prototype.doPhase = function (step) {
    var b = this.battle;
    var a = step.args || {};
    PVZ.fx.ring(this.x, this.y, 20, 180, '#c86bf5', 0.9, 8);
    PVZ.sfx.play('boss');
    this.flash = 0.4;
    if (step.act === 'summon') {
      var zs = a.zombies || ['mutant'];
      for (var i = 0; i < (a.n || 2); i++) {
        b.spawnZombie(zs[i % zs.length], M.randInt(0, G.rows - 1), this.x + M.rand(30, 90));
      }
      PVZ.fx.text(this.x, this.y - 130, '召唤融合体！', '#e39bff');
    } else if (step.act === 'storm') {
      b.startStorm(a.dur || 12);
      PVZ.fx.text(this.x, this.y - 130, '融合风暴！', '#e39bff');
    } else if (step.act === 'rage') {
      this.speedMul *= (a.mul || 1.8);
      this.chargeT = 999;
      this.chargeMul = 1;
      PVZ.fx.text(this.x, this.y - 130, '狂暴', '#ff7a5a');
    } else if (step.act === 'charge') {
      this.chargeT = a.dur || 6;
      this.chargeMul = a.mul || 1.8;
      PVZ.fx.text(this.x, this.y - 130, '冲锋！', '#ffb04a');
    }
  };

  PVZ.Plant = Plant;
  PVZ.Zombie = Zombie;
})();
