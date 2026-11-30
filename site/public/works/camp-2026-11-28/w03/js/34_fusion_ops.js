/* ============================================================
 * 34_fusion_ops.js —— 融合执行体
 * ------------------------------------------------------------
 * 「先校验，后提交」：所有失败路径都不扣阳光、不动场上植物。
 * 两个入口（拖卡片到植物 / 拖植物到植物）共用同一套判定。
 * ============================================================ */
(function () {
  var OPS = PVZ.fusionOps = {

    /* 校验：不产生任何副作用 */
    check: function (battle, srcDef, cell) {
      if (!cell) return { ok: false, msg: '放到草坪上才行' };
      var B = battle.plantAt(cell.c, cell.r);
      if (!B) return { ok: false, msg: '这里没有植物' };
      if (B.fusing > 0) return { ok: false, msg: '它正在融合中' };
      if (B.spent) return { ok: false, msg: '残骸不能再融合' };
      if (B.def.id === srcDef.id && !PVZ.hasRecipe(B.def.id, srcDef.id)) {
        return { ok: false, msg: '同种植物需要专门配方' };
      }
      if (!PVZ.canFuseTier(B.def, srcDef)) {
        return { ok: false, msg: '已达融合上限（三级）' };
      }
      var out = PVZ.resolveFusion(B.def, srcDef);
      if (!out) return { ok: false, msg: '这两种植物无法融合' };
      var cost = PVZ.fusionCost(out);
      if (battle.sun < cost) return { ok: false, msg: '阳光不足（需要 ' + cost + '）' };
      return { ok: true, out: out, cost: cost, target: B };
    },

    /* 提交：此后不可回退 */
    commit: function (battle, srcDef, cell, fromField, srcPlant) {
      var r = this.check(battle, srcDef, cell);
      if (!r.ok) return r;

      var B = r.target;
      var out = r.out;

      battle.spendSun(r.cost);
      B.fusing = 0.45;

      if (fromField && srcPlant && srcPlant !== B) {
        battle.removePlant(srcPlant, true);
      }

      PVZ.sfx.play('fuse');
      PVZ.fx.ring(B.x, B.y, 8, 76, '#c86bf5', 0.55, 6);
      PVZ.fx.burst(B.x, B.y - 34, 10, '#d8aef0', 120, 4, 0.45);
      PVZ.fx.text(B.x, B.y - 78, '融合！', '#e39bff');

      var c = cell.c, rr = cell.r;
      battle.after(0.45, function () {
        var cur = battle.plantAt(c, rr);
        if (cur === B) battle.removePlant(B, true);
        else if (cur) return;          // 被别的操作占了格，放弃

        var p = new PVZ.Plant(out, c, rr, battle);
        battle.addPlant(p);
        PVZ.fx.burst(p.x, p.y - 30, 16, '#ffe27a', 170, 5, 0.65);
        PVZ.fx.ring(p.x, p.y, 10, 66, '#ffe27a', 0.5, 5);
        PVZ.sfx.play('unlock');

        PVZ.store.addCodex(out.id);
        PVZ.store.bump('fusions');
        battle.onFusion(out);
      });

      return r;
    },

    /* 僵尸互相融合：只有带变异标记的才参与 */
    tryZombieFusion: function (battle, z) {
      if (!z || z.dead) return false;
      if (!z.def.mutate) return false;
      if (z.fuseCd > 0) return false;
      if (z.def.boss) return false;

      var zs = battle.zombies;
      var best = null, bestD = 46;
      for (var i = 0; i < zs.length; i++) {
        var o = zs[i];
        if (o === z || o.dead) continue;
        if (!o.def.mutate || o.def.boss) continue;
        if (o.fuseCd > 0) continue;
        if (o.lane !== z.lane) continue;
        var d = Math.abs(o.x - z.x);
        if (d < bestD) { bestD = d; best = o; }
      }
      if (!best) return false;

      this.fuseZombies(battle, z, best);
      return true;
    },

    fuseZombies: function (battle, a, b) {
      var key = PVZ.rkey(a.def.id, b.def.id);
      var def = null;
      var rid = PVZ.ZRECIPES[key];
      if (rid && PVZ.ZOMBIES[rid]) def = PVZ.ZOMBIES[rid];
      else def = PVZ.zombieFuse(a.def, b.def);

      var lane = a.lane;
      var x = (a.x + b.x) / 2;

      var z = new PVZ.Zombie(def, lane, x, battle);
      z.fused = true;
      z.hp = def.hp;
      z.maxHp = def.hp;
      z.armor = def.armor || 0;
      z.maxArmor = z.armor;
      z.fuseCd = 2.5;
      battle.zombies.push(z);

      battle.removeZombie(a);
      battle.removeZombie(b);

      /* 0.35 秒定格 + 全屏紫脉冲，确保玩家看得见 */
      battle.freezeFrame = 0.35;
      battle.flashPurple = 1;
      PVZ.sfx.play('fuseZ');
      PVZ.fx.ring(x, z.y, 10, 150, '#c86bf5', 0.8, 9);
      PVZ.fx.ring(x, z.y, 10, 90, '#e39bff', 0.55, 5);
      PVZ.fx.burst(x, z.y - 50, 22, '#c86bf5', 210, 6, 0.8);
      PVZ.fx.text(x, z.y - 118, '僵尸融合！', '#e39bff');
      PVZ.store.bump('zfusions');
    }
  };
})();
