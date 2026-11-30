/* ============================================================
 * 23_art_zombies.js —— 僵尸造型
 * ------------------------------------------------------------
 * 所有僵尸共用一副骨架（腿/躯干/前伸的双臂/头），靠 acc 配件区分：
 *   cone 路障 / bucket 铁桶 / pole 撑杆 / paper 报纸 / door 铁门
 *   helmet 头盔 / afro 爆炸头 / club 巨锤 / mutate 变异紫光 / crown Boss 王冠
 * 面朝左（-x 方向），(0,0) 是脚底中心。
 * st = { phase, state:'walk'|'eat'|'die', chill, burn, flash }
 * ============================================================ */
(function () {
  var P = PVZ.P;
  var M = PVZ.M;

  var PAL = {
    zombie: {
      skin: '#9caa8c', skinDark: '#74836a', skinLight: '#c3cfb4',
      shirt: '#5d6f8c', shirtDark: '#3e4c63',
      pants: '#47536b', pantsDark: '#333c4f',
      ink: '#232a20', eye: '#f6f3e6', pupil: '#c0392b'
    },
    zombie_boss: {
      skin: '#8f9d84', skinDark: '#64735e', skinLight: '#b9c8aa',
      shirt: '#4a3a62', shirtDark: '#2f2440',
      pants: '#3a3050', pantsDark: '#261f38',
      ink: '#1c1a24', eye: '#f8f0ff', pupil: '#b03af0'
    }
  };

  var ACC_FRONT = {
    cone: 1, bucket: 1, paper: 1, door: 1, helmet: 1, afro: 1, crown: 1, mutate: 1, pole: 1
  };

  /* ---------------- 冰冻霜雾贴图 ----------------
   * 预渲染一次，之后每只受冻僵尸只多一次 drawImage。
   * 用径向渐变做出边缘完全消散的霜雾，避免"贴一张半透明方块"的观感。
   * 尺寸按逻辑像素算，dpr=2 保证放大后依然平滑。
   */
  var FROST_W = 66, FROST_H = 112;
  var frostTex = null;
  function getFrost() {
    if (frostTex) return frostTex;
    var dpr = 2;
    var cv = document.createElement('canvas');
    cv.width = FROST_W * dpr;
    cv.height = FROST_H * dpr;
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* 主体：竖向椭圆霜雾，中心偏下一点，顶部渐隐 */
    g.save();
    g.translate(FROST_W / 2, FROST_H * 0.52);
    g.scale(0.64, 1);
    var grd = g.createRadialGradient(0, 0, 6, 0, 0, FROST_H * 0.47);
    grd.addColorStop(0.00, 'rgba(176,232,255,0.40)');
    grd.addColorStop(0.40, 'rgba(150,214,255,0.24)');
    grd.addColorStop(0.68, 'rgba(132,200,246,0.11)');
    grd.addColorStop(0.86, 'rgba(120,190,240,0.04)');
    grd.addColorStop(1.00, 'rgba(110,180,240,0.00)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, FROST_H * 0.47, 0, Math.PI * 2);
    g.fill();
    g.restore();

    /* 头部再叠一团亮霜，冰是从头上结下来的 */
    g.save();
    g.translate(FROST_W / 2, FROST_H * 0.24);
    g.scale(0.58, 0.72);
    var grd2 = g.createRadialGradient(0, 0, 2, 0, 0, 30);
    grd2.addColorStop(0.00, 'rgba(226,248,255,0.42)');
    grd2.addColorStop(0.60, 'rgba(196,238,255,0.18)');
    grd2.addColorStop(1.00, 'rgba(196,238,255,0.00)');
    g.fillStyle = grd2;
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    g.restore();

    /* 两道上斜的高光，像结了一层薄冰 */
    g.strokeStyle = 'rgba(238,252,255,0.42)';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(FROST_W * 0.30, FROST_H * 0.30); g.lineTo(FROST_W * 0.20, FROST_H * 0.60); g.stroke();
    g.beginPath(); g.moveTo(FROST_W * 0.72, FROST_H * 0.36); g.lineTo(FROST_W * 0.78, FROST_H * 0.62); g.stroke();

    /* 冰晶 */
    g.fillStyle = 'rgba(240,253,255,0.62)';
    g.beginPath(); g.arc(FROST_W * 0.22, FROST_H * 0.20, 2.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(FROST_W * 0.80, FROST_H * 0.26, 3.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(FROST_W * 0.86, FROST_H * 0.58, 2.0, 0, Math.PI * 2); g.fill();

    frostTex = cv;
    return frostTex;
  }
  PVZ.getFrost = getFrost;

  /* 共用骨架 */
  function body(ctx, pal, t, ph, lod, state) {
    var swing = Math.sin(ph * Math.PI * 2) * 0.42;
    var bob = Math.abs(Math.cos(ph * Math.PI * 2)) * 1.8;
    var eating = state === 'eat';
    var armSwing = eating ? Math.sin(t * 9) * 0.22 : Math.sin(ph * Math.PI * 2 + 1.2) * 0.16;

    P.shadow(ctx, 17, 5.5);

    /* 腿 */
    ctx.save();
    ctx.translate(-4.5, -26);
    ctx.rotate(swing);
    P.rrect(ctx, -5, 0, 10, 26, 4, pal.pants, pal.ink);
    P.rrect(ctx, -7, 22, 12, 6, 3, pal.ink, null);
    ctx.restore();
    ctx.save();
    ctx.translate(5, -26);
    ctx.rotate(-swing);
    P.rrect(ctx, -5, 0, 10, 26, 4, pal.pantsDark, pal.ink);
    P.rrect(ctx, -7, 22, 12, 6, 3, pal.ink, null);
    ctx.restore();

    /* 躯干（前倾） */
    ctx.save();
    ctx.translate(0, -bob);
    ctx.rotate(-0.06);
    P.rrect(ctx, -12, -58, 25, 34, 7, pal.shirt, pal.ink);
    /* 破洞与补丁 */
    if (lod !== 'icon') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      P.rrect(ctx, 2, -52, 7, 8, 2, pal.shirtDark, null);
      P.poly(ctx, [[-11, -32], [-4, -36], [-6, -26]], pal.shirtDark, null);
      ctx.restore();
    }
    ctx.restore();

    /* 手臂：向 -x 前伸（PvZ 的经典姿势） */
    ctx.save();
    ctx.translate(-10, -bob - 52);
    ctx.rotate(2.95 + armSwing);
    P.rrect(ctx, 0, -4, 22, 9, 4.5, pal.shirt, pal.ink);
    P.circle(ctx, 23, 0, 5, pal.skin, pal.ink, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(-10, -bob - 47);
    ctx.rotate(3.08 - armSwing);
    P.rrect(ctx, 0, -4, 20, 8.5, 4, pal.shirtDark, pal.ink);
    P.circle(ctx, 21, 0, 4.6, pal.skinDark, pal.ink, 2);
    ctx.restore();

    /* 头 */
    ctx.save();
    ctx.translate(0, -bob - 73);
    ctx.rotate(-0.1);
    P.ell(ctx, 0, 0, 15, 15.5, 0, pal.skin, pal.ink);
    /* 下颚 */
    P.rrect(ctx, -10, 9, 18, 10, 5, pal.skinDark, pal.ink);
    if (lod !== 'icon') {
      P.hi(ctx, 0, 0, 15, 15.5, 0, pal.skinLight, 0.3);
      /* 缝合线 */
      ctx.save();
      ctx.strokeStyle = pal.skinDark;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -9); ctx.lineTo(-3, -7);
      ctx.moveTo(-9, -5); ctx.lineTo(-2, -3);
      ctx.stroke();
      ctx.restore();
    }
    /* 眼睛与嘴 */
    if (lod !== 'icon') {
      P.eye(ctx, -6, -4, 3.8, 'dead', 0, 0);
      P.eye(ctx, 4.6, -4.6, 3.4, 'dead', 0, 0);
      /* 眼睛换成红瞳 */
      P.circle(ctx, -6, -4, 1.8, pal.pupil, null);
      P.circle(ctx, 4.6, -4.6, 1.6, pal.pupil, null);
      P.mouth(ctx, -2, 10, 11, 3.5, 'hurt', pal.ink);
    } else {
      ctx.fillStyle = pal.ink;
      ctx.beginPath(); ctx.arc(-6, -4, 2.4, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(4.6, -4.6, 2.4, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- 配件 ---------------- */
  var ACC = {
    cone: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(0, -84);
      P.poly(ctx, [[-12, 6], [0, -22], [12, 6]], '#e2762d', pal.ink);
      if (lod !== 'icon') {
        ctx.save();
        ctx.globalAlpha = 0.55;
        P.poly(ctx, [[-6, 0], [0, -13], [6, 0]], '#f7a86a', null);
        ctx.restore();
      }
      P.rrect(ctx, -14, 3, 28, 6, 3, '#b9541a', pal.ink);
      ctx.restore();
    },
    bucket: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(0, -82);
      P.poly(ctx, [[-13, 10], [-11, -14], [11, -14], [13, 10]], '#9aa4ae', pal.ink);
      P.ell(ctx, 0, -14, 11, 3.4, 0, '#c3ccd4', pal.ink);
      if (lod !== 'icon') {
        ctx.save();
        ctx.globalAlpha = 0.5;
        P.rrect(ctx, -8, -10, 4, 18, 2, '#d9e2ea', null);
        ctx.restore();
      }
      ctx.restore();
    },
    pole: function (ctx, pal) {
      ctx.strokeStyle = '#a97840';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-28, 4);
      ctx.lineTo(16, -78);
      ctx.stroke();
    },
    paper: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(-27, -50);
      ctx.rotate(-0.12);
      P.rrect(ctx, -16, -14, 30, 30, 2, '#e8e2cd', pal.ink);
      if (lod !== 'icon') {
        ctx.save();
        ctx.strokeStyle = '#a8a08a';
        ctx.lineWidth = 1.2;
        for (var i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(-12, -8 + i * 6); ctx.lineTo(10, -8 + i * 6); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    },
    door: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(-30, -30);
      ctx.rotate(-0.04);
      P.rrect(ctx, -14, -30, 28, 62, 3, '#8d7b63', pal.ink);
      P.rrect(ctx, -10, -25, 20, 22, 2, '#6f6049', null);
      P.rrect(ctx, -10, 2, 20, 22, 2, '#6f6049', null);
      P.circle(ctx, 8, 0, 2.4, '#d9c27a', pal.ink, 1.5);
      ctx.restore();
    },
    helmet: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(0, -86);
      P.rrect(ctx, -15, 2, 30, 10, 5, '#b8352c', pal.ink);
      P.ell(ctx, 0, 2, 14, 10, 0, '#d94b3d', pal.ink);
      if (lod !== 'icon') {
        ctx.save();
        ctx.globalAlpha = 0.5;
        P.rrect(ctx, -12, -4, 24, 3, 1.5, '#f8f3e0', null);
        ctx.restore();
      }
      P.rrect(ctx, -4, 6, 8, 5, 2, '#f2ead2', pal.ink, 2);
      ctx.restore();
    },
    afro: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(0, -88);
      P.circle(ctx, 0, 0, 15, '#33261d', pal.ink);
      P.circle(ctx, -10, 4, 7, '#33261d', pal.ink);
      P.circle(ctx, 10, 4, 7, '#33261d', pal.ink);
      P.circle(ctx, 0, -9, 8, '#33261d', pal.ink);
      ctx.restore();
    },
    club: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(15, -72);
      ctx.rotate(0.32);
      P.rrect(ctx, -3, -30, 7, 40, 3, '#7a5a34', pal.ink);
      P.blob(ctx, [[-8, -40], [6, -44], [11, -30], [2, -22], [-9, -28]], '#8a6a40', pal.ink);
      ctx.restore();
    },
    mutate: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(t * 3 + seed * 6) * 0.2;
      P.star(ctx, -19, -66, 6, 2.6, 3, 0.3, '#c86bf5', null);
      P.star(ctx, 18, -58, 5, 2.2, 3, -0.5, '#c86bf5', null);
      P.star(ctx, -9, -100, 4.4, 2, 3, 0.9, '#e39bff', null);
      ctx.restore();
    },
    crown: function (ctx, pal, t, seed, lod) {
      ctx.save();
      ctx.translate(0, -90);
      P.poly(ctx, [[-13, 2], [-13, -10], [-7, -3], [0, -13], [7, -3], [13, -10], [13, 2]], '#f0c53c', pal.ink);
      P.circle(ctx, 0, -3, 2.6, '#c86bf5', null);
      ctx.restore();
    }
  };

  /* ---------------- 主入口 ---------------- */
  PVZ.drawZombie = function (ctx, def, t, seed, lod, st) {
    lod = lod || 'full';
    st = st || {};
    var pal = PAL[def.art] || PAL.zombie;
    var ph = st.phase || 0;
    var acc = def.acc || [];

    var i;
    /* 身后配件 */
    for (i = 0; i < acc.length; i++) {
      if (!ACC_FRONT[acc[i]] && ACC[acc[i]]) ACC[acc[i]](ctx, pal, t, seed, lod);
    }

    body(ctx, pal, t, ph, lod, st.state);

    /* 身前配件 */
    for (i = 0; i < acc.length; i++) {
      if (ACC_FRONT[acc[i]] && ACC[acc[i]]) ACC[acc[i]](ctx, pal, t, seed, lod);
    }

    /* 状态覆盖：冰冻 / 燃烧 / 受击白闪 */
    if (st.chill > 0 && st.state !== 'die') {
      /* 一次 drawImage 的柔和霜雾，本体始终透得出来 */
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.min(0.26, st.chill * 0.2);
      ctx.drawImage(getFrost(), -FROST_W / 2, -FROST_H + 12, FROST_W, FROST_H);
      ctx.restore();
    }
    if (st.burn > 0) {
      P.flame(ctx, -8, -30, 0.8, t, seed, '#f07a26', '#ffe08a');
      P.flame(ctx, 8, -52, 0.7, t, seed + 0.5, '#e85f1d', '#ffd36e');
    }
    if (st.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.7, st.flash);
      ctx.globalCompositeOperation = 'lighter';
      P.rrect(ctx, -26, -100, 52, 102, 12, '#ffffff', null);
      ctx.restore();
    }
  };

  /* 僵尸的碰撞/命中框高度，用于血条定位 */
  PVZ.zombieHeight = function (def) { return 96 * (def.scale || 1); };
})();
