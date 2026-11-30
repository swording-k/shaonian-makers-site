/* ============================================================
 * 33_status.js —— 状态叠加裁决
 * ------------------------------------------------------------
 * 裁决顺序固定： stun 判定 → 移动/攻击 → burn 扣血 → 衰减 → 死亡
 * 顺序不能改，否则会出现「已经烧死了还在咬」的视觉 bug。
 *
 * 叠加规则：
 *   chill  不叠加，取最强；只影响移动，不影响啃食速度
 *   burn   dps 取最大，时长独立刷新；无视护甲
 *   stun   不叠加，取最长；immune 直接免疫
 * ============================================================ */
(function () {
  var S = PVZ.status = {

    chill: function (z, mul, dur) {
      if (!z || z.dead) return;
      var r = (z.def.resist && z.def.resist.chill) || 0;
      if (r >= 1) return;
      var eff = mul * (1 - r);
      if (eff > z.chillMul) z.chillMul = eff;
      z.chill = Math.max(z.chill, dur);
    },

    burn: function (z, dps, dur) {
      if (!z || z.dead) return;
      var r = (z.def.resist && z.def.resist.burn) || 0;
      var eff = dps * (1 - r);
      if (eff <= 0) return;
      if (eff > z.burnDps) z.burnDps = eff;
      z.burnT = Math.max(z.burnT, dur);
    },

    stun: function (z, dur) {
      if (!z || z.dead) return;
      var im = z.def.immune;
      if (im && im.indexOf('stun') >= 0) return;
      var r = (z.def.resist && z.def.resist.stun) || 0;
      var d = dur * (1 - r);
      z.stun = Math.max(z.stun, d);
    },

    /* 每步结算，返回移动倍率 */
    tick: function (z, dt) {
      /* 燃烧 */
      if (z.burnT > 0) {
        z.burnT -= dt;
        z.damage(z.burnDps * dt, { ignoreArmor: true, silent: true });
        if (Math.random() < dt * 6) {
          PVZ.fx.spawn(z.x + (Math.random() - 0.5) * 20, z.y - 20 - Math.random() * 50, {
            vx: (Math.random() - 0.5) * 30,
            vy: -30 - Math.random() * 40,
            life: 0.4, size: 3.5, color: Math.random() < 0.5 ? '#ffb347' : '#f07a26', g: -20
          });
        }
        if (z.burnT <= 0) z.burnDps = 0;
      }

      /* 减速 */
      if (z.chill > 0) {
        z.chill -= dt;
        if (z.chill <= 0) { z.chill = 0; z.chillMul = 0; }
      }

      var slow = 1 - z.chillMul;
      if (slow < 0.4) slow = 0.4;
      return slow;
    },

    /* 被冰冻时额外受伤（Boss 弱点） */
    damageMul: function (z) {
      if (z.def.weak && z.def.weak.chillBonus && z.chill > 0) return z.def.weak.chillBonus;
      return 1;
    }
  };
})();
