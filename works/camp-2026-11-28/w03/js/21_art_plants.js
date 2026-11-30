/* ============================================================
 * 21_art_plants.js —— 基础植物造型
 * ------------------------------------------------------------
 * 契约（融合系统的地基，改动前请先读 22_art_fusion.js）：
 *   art = {
 *     h,                      // 总高度，卡片排版用
 *     anchors:{head,top,mouth,base,back},   // 相对脚底中心 (0,0)，向上为负
 *     palette:{main,dark,accent,ink,...},   // 唯一颜色来源
 *     parts:{ petals:fn, ... },             // 可被融合体提取的特征
 *     drawBody(ctx,pal,t,seed,lod,st),
 *     drawFace(ctx,pal,t,seed,lod,st)
 *   }
 * st = {hp:0..1, busy:bool} 之类的廉价状态。
 * 铁律：本文件里除了 palette 定义处，不允许出现颜色字面量。
 * ============================================================ */
(function () {
  var P = PVZ.P;
  var A = PVZ.ART_PLANTS;

  function full(lod) { return lod !== 'mid' && lod !== 'icon'; }
  function icon(lod) { return lod === 'icon'; }

  function reg(id, art) { A[id] = art; return art; }

  /* 小叶片对：所有带茎植物共用 */
  function leaves(ctx, pal, t, seed, y, spread, big) {
    var s = Math.sin(t * 1.6 + seed * 6.28) * 0.06;
    P.leaf(ctx, -3, y, big ? 19 : 16, 7, Math.PI + 0.55 + s, pal.main, pal.ink);
    P.leaf(ctx, 3, y - 4, big ? 20 : 17, 7, -0.5 - s, pal.dark, pal.ink);
  }

  /* ============================================================
   * 1. 向日葵
   * ============================================================ */
  reg('sunflower', {
    h: 68,
    anchors: { head: [0, -46], top: [0, -68], mouth: [0, -36], base: [0, 0], back: [0, -30] },
    palette: { main: '#f8c93e', dark: '#df9c16', accent: '#8a5a22', face: '#f3dc8d', ink: '#2b2118' },

    parts: {
      petals: function (ctx, pal, t, seed, lod, s) {
        var rot = Math.sin(t * 0.9 + seed * 6.28) * 0.06;
        for (var i = 0; i < 12; i++) {
          var a = i / 12 * Math.PI * 2 + rot;
          var len = (i % 2 === 0) ? 18 : 13;
          var x = Math.cos(a) * 20, y = Math.sin(a) * 20;
          P.leaf(ctx, x * 0.55, y * 0.55, len, 6.5, a, i % 2 ? pal.dark : pal.main, pal.ink);
        }
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.024);
      P.shadow(ctx, 17, 6);
      P.stem(ctx, 0, -3, 0, -34, 6, 2 + b * 2, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -20, 1, true);
      /* 花瓣（底层的身体部分） */
      ctx.save(); ctx.translate(0, -46); this.parts.petals(ctx, pal, t, seed, lod, 1); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.024);
      /* 花盘 */
      P.circle(ctx, 0, -46, 17, pal.accent, pal.ink);
      P.circle(ctx, 0, -46.5, 12.5, pal.face, null);
      if (full(lod)) {
        /* 点阵纹理 */
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = pal.dark;
        for (var r = 0; r < 3; r++) {
          for (var c = 0; c < 3; c++) {
            if (r === 1 && c === 1) continue;
            ctx.beginPath();
            ctx.arc((c - 1) * 6.5, -46 + (r - 1) * 6.5, 1.1, 0, 6.283);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      if (!icon(lod)) {
        P.eye(ctx, -5.5, -49, 3.4, 'round', 0, 0);
        P.eye(ctx, 5.5, -49, 3.4, 'round', 0, 0);
        P.mouth(ctx, 0, -40, 9, 4, 'smile', pal.ink);
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * 2. 豌豆射手
   * ============================================================ */
  reg('peashooter', {
    h: 66,
    anchors: { head: [0, -46], top: [0, -64], mouth: [26, -46], base: [0, 0], back: [0, -28] },
    palette: { main: '#63c04a', dark: '#2f7a2b', accent: '#a8e87f', ink: '#2b2118' },

    parts: {
      barrel: function (ctx, pal, t, seed, lod) {
        P.rrect(ctx, -9.5, -6.5, 19, 13, 5, pal.dark, pal.ink);
        P.ell(ctx, 9.5, 0, 4.2, 5.6, 0, pal.accent, null);
      },
      pod: function (ctx, pal) {
        P.ell(ctx, 0, 0, 6, 4, -0.4, pal.accent, pal.ink, 2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      P.shadow(ctx, 18, 6.5);
      P.stem(ctx, 0, -3, 0, -30, 7, 2 + b * 2, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -18, 1, true);
      /* 头 */
      P.ell(ctx, 0, -46, 20, 18, 0, pal.main, pal.ink);
      if (full(lod)) P.hi(ctx, 0, -46, 20, 18, 0, pal.accent, 0.3);
      /* 枪管 */
      ctx.save(); ctx.translate(18, -46.5); this.parts.barrel(ctx, pal, t, seed, lod); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-4, -48, 2.4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -48, 2.4, 0, 6.283); ctx.fill();
      } else {
        P.eye(ctx, -4.5, -49, 4.2, 'round', 0.6, 0);
        P.eye(ctx, 6, -49, 4.2, 'round', 0.6, 0);
        if (full(lod)) P.mouth(ctx, 7, -39, 7, 2.5, 'flat', pal.ink);
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * 3. 坚果墙
   * ============================================================ */
  reg('wallnut', {
    h: 60,
    anchors: { head: [0, -26], top: [0, -54], mouth: [0, -20], base: [0, 0], back: [0, -26] },
    palette: { main: '#c8873f', dark: '#96562a', accent: '#e6b070', ink: '#2b2118' },

    parts: {
      shell: function (ctx, pal) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        P.ell(ctx, 0, 0, 13, 8, -0.2, pal.accent, null);
        ctx.restore();
      }
    },

    drawBody: function (ctx, pal, t, seed, lod, st) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 + b * 0.012, 1 - b * 0.01);
      P.shadow(ctx, 21, 7);
      P.blob(ctx, [
        [-17, -8], [-21, -26], [-15, -44], [0, -52], [15, -44], [21, -26], [17, -8], [0, -3]
      ], pal.main, pal.ink);
      if (full(lod)) {
        P.hi(ctx, 0, -28, 21, 24, 0, pal.accent, 0.42);
        P.lo(ctx, 0, -22, 19, 22, pal.dark);
      }
      /* 裂纹随血量增加 */
      if (st && st.hp != null) {
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 2;
        if (st.hp < 0.68) {
          ctx.beginPath();
          ctx.moveTo(-9, -44); ctx.lineTo(-4, -36); ctx.lineTo(-8, -30);
          ctx.stroke();
        }
        if (st.hp < 0.36) {
          ctx.beginPath();
          ctx.moveTo(10, -40); ctx.lineTo(5, -32); ctx.lineTo(11, -26); ctx.lineTo(6, -18);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 + b * 0.012, 1 - b * 0.01);
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-6, -28, 2.6, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -28, 2.6, 0, 6.283); ctx.fill();
      } else {
        P.eye(ctx, -6.5, -29, 4, 'round', 0, 0.2);
        P.eye(ctx, 6.5, -29, 4, 'round', 0, 0.2);
        P.mouth(ctx, 0, -19, 10, 3, 'flat', pal.ink);
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * 4. 寒冰射手
   * ============================================================ */
  reg('snowpea', {
    h: 66,
    anchors: { head: [0, -46], top: [0, -66], mouth: [26, -46], base: [0, 0], back: [0, -28] },
    palette: { main: '#6fc9dc', dark: '#2f8299', accent: '#c9f2ff', ink: '#213a44' },

    parts: {
      barrel: function (ctx, pal) {
        P.rrect(ctx, 9, -53, 18, 13, 5, pal.dark, pal.ink);
        P.ell(ctx, 27, -46.5, 4.4, 5.8, 0, pal.accent, null);
      },
      ice: function (ctx, pal) {
        P.star(ctx, -9, 1, 5, 2, 3, 0.2, pal.accent, pal.dark);
        P.star(ctx, 2, -4, 4, 1.8, 3, -0.3, pal.accent, pal.dark);
        P.star(ctx, 10, 2, 3.4, 1.6, 3, 0.7, pal.accent, pal.dark);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      P.shadow(ctx, 18, 6.5);
      P.stem(ctx, 0, -3, 0, -30, 7, 2 + b * 2, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -18, 1, true);
      P.ell(ctx, 0, -46, 20, 18, 0, pal.main, pal.ink);
      if (full(lod)) P.hi(ctx, 0, -46, 20, 18, 0, pal.accent, 0.4);
      P.rrect(ctx, 9, -53, 18, 13, 5, pal.dark, pal.ink);
      P.ell(ctx, 27, -46.5, 4.4, 5.8, 0, pal.accent, null);
      /* 头顶冰晶 */
      ctx.save(); ctx.translate(1, -62); this.parts.ice(ctx, pal, t, seed, lod); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-4, -48, 2.4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -48, 2.4, 0, 6.283); ctx.fill();
      } else {
        P.eye(ctx, -4.5, -49, 4.2, 'round', 0.5, 0);
        P.eye(ctx, 6, -49, 4.2, 'round', 0.5, 0);
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * 5. 土豆地雷
   * ============================================================ */
  reg('potatomine', {
    h: 42,
    anchors: { head: [0, -18], top: [0, -40], mouth: [0, -12], base: [0, 0], back: [0, -14] },
    palette: { main: '#a9773f', dark: '#74481f', accent: '#d8ab73', ink: '#2b2118' },

    parts: {
      fuse: function (ctx, pal, t) {
        var on = Math.sin(t * 6) > 0;
        P.stem(ctx, -2, 5, 2, -4, 2.5, 2, pal.dark, pal.ink);
        P.circle(ctx, 3, -5, 3, on ? pal.accent : pal.dark, pal.ink, 2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod, st) {
      var b = P.breathe(t, seed);
      var armed = !st || st.armed !== false;
      ctx.save();
      ctx.scale(1 + b * 0.02, 1 - b * 0.015);
      P.shadow(ctx, 19, 6);
      /* 土堆 */
      P.blob(ctx, [
        [-22, 0], [-14, -12], [0, -16], [14, -12], [22, 0]
      ], '#6b5836', null);
      /* 土豆本体 */
      P.ell(ctx, 0, -16, 17, 14, 0, pal.main, pal.ink);
      if (full(lod)) {
        P.hi(ctx, 0, -16, 17, 14, 0, pal.accent, 0.4);
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = pal.dark;
        ctx.beginPath(); ctx.arc(-6, -20, 1.6, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(7, -13, 1.4, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.translate(1, -36); this.parts.fuse(ctx, pal, t); ctx.restore();
      if (!armed) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        P.circle(ctx, 0, -16, 22, null, '#ffffff', 2);
        ctx.restore();
      }
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -6, -18, 3, 'round', 0, 0);
      P.eye(ctx, 5, -18, 3, 'round', 0, 0);
      P.mouth(ctx, 0, -10, 7, 2, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 6. 樱桃炸弹
   * ============================================================ */
  reg('cherrybomb', {
    h: 66,
    anchors: { head: [0, -28], top: [0, -62], mouth: [0, -22], base: [0, 0], back: [0, -30] },
    palette: { main: '#d8382f', dark: '#8f1a18', accent: '#ff8172', ink: '#2b2118' },

    parts: {
      pod: function (ctx, pal, t) {
        var s = 1 + Math.sin(t * 10) * 0.06;
        P.circle(ctx, 0, 0, 6 * s, pal.accent, pal.dark, 2);
      },
      cob: function (ctx, pal, t) {
        var s = 1 + Math.sin(t * 10) * 0.06;
        P.circle(ctx, 0, 0, 6 * s, pal.accent, pal.dark, 2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      var s = 1 + Math.sin(t * 9) * 0.03;
      ctx.save();
      ctx.scale(s, s);
      P.shadow(ctx, 18, 6);
      /* 茎 */
      P.stem(ctx, -7, -26, 1, -56, 3, 3, '#4f8a33', pal.ink);
      P.stem(ctx, 8, -30, 2, -56, 3, -3, '#4f8a33', pal.ink);
      P.leaf(ctx, 0, -56, 13, 5, -0.6, '#6fae44', pal.ink);
      /* 双果 */
      P.circle(ctx, -8, -24, 13, pal.main, pal.ink);
      if (full(lod)) P.hi(ctx, -8, -24, 13, 13, 0, pal.accent, 0.45);
      P.circle(ctx, 9, -28, 12, pal.dark, pal.ink);
      if (full(lod)) P.hi(ctx, 9, -28, 12, 12, 0, pal.accent, 0.3);
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -11, -27, 3, 'angry', 0, 0);
      P.eye(ctx, -5, -27, 3, 'angry', 0, 0);
      P.eye(ctx, 6, -31, 2.8, 'angry', 0, 0);
      P.eye(ctx, 12, -31, 2.8, 'angry', 0, 0);
      P.mouth(ctx, -8, -18, 6, 2, 'flat', pal.ink);
      P.mouth(ctx, 9, -22, 5, 2, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 7. 双发射手
   * ============================================================ */
  reg('repeater', {
    h: 70,
    anchors: { head: [0, -48], top: [0, -68], mouth: [28, -48], base: [0, 0], back: [0, -30] },
    palette: { main: '#4fae3d', dark: '#256325', accent: '#96e070', ink: '#22301a' },

    parts: {
      barrel: function (ctx, pal) {
        P.rrect(ctx, -10, -6, 20, 12, 5, pal.dark, pal.ink);
        P.ell(ctx, 10, 0, 4.2, 5.4, 0, pal.accent, null);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      P.shadow(ctx, 19, 7);
      P.stem(ctx, 0, -3, 0, -30, 7, 2 + b * 2, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -18, 1, true);
      P.ell(ctx, 0, -48, 21, 19, 0, pal.main, pal.ink);
      if (full(lod)) P.hi(ctx, 0, -48, 21, 19, 0, pal.accent, 0.32);
      /* 两个枪管 */
      ctx.save(); ctx.translate(18.5, -52.5); this.parts.barrel(ctx, pal, t, seed, lod); ctx.restore();
      ctx.save(); ctx.translate(18.5, -40.5); this.parts.barrel(ctx, pal, t, seed, lod); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.016, 1 + b * 0.028);
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-4, -51, 2.4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -51, 2.4, 0, 6.283); ctx.fill();
      } else {
        P.eye(ctx, -4.5, -52, 4, 'round', 0.6, 0);
        P.eye(ctx, 6, -52, 4, 'round', 0.6, 0);
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * 8. 大嘴花
   * ============================================================ */
  reg('chomper', {
    h: 72,
    anchors: { head: [0, -40], top: [0, -66], mouth: [14, -36], base: [0, 0], back: [0, -26] },
    palette: { main: '#9a5fc4', dark: '#5b2a80', accent: '#d8aef0', ink: '#2b1c36' },

    parts: {
      jaw: function (ctx, pal) {
        P.poly(ctx, [[-8, -4], [8, 0], [-6, 10]], pal.accent, pal.ink, 2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod, st) {
      var b = P.breathe(t, seed);
      var busy = st && st.busy;
      var open = busy ? 0.06 : 0.34 + Math.sin(t * 1.6 + seed * 6) * 0.05;
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.026);
      P.shadow(ctx, 19, 7);
      P.stem(ctx, 0, -3, 0, -22, 8, 1, '#4f8a33', pal.ink);
      leaves(ctx, pal, t, seed, -14, 1, true);
      /* 头（上下颚） */
      ctx.save();
      ctx.translate(0, -40);
      ctx.rotate(-open);
      P.poly(ctx, [[-7, -18], [-24, -12], [-26, 4], [-14, 12], [-2, 4]], pal.main, pal.ink);
      ctx.restore();
      ctx.save();
      ctx.translate(0, -40);
      ctx.rotate(open * 1.4);
      P.poly(ctx, [[-6, 2], [-24, 4], [-26, 16], [-12, 20], [0, 12]], pal.dark, pal.ink);
      /* 口腔 */
      P.poly(ctx, [[-8, -2], [-22, 2], [-20, 10], [-8, 8]], '#c4436b', null);
      /* 牙 */
      if (full(lod)) {
        P.poly(ctx, [[-14, -1], [-11, 5], [-8, -1]], '#fff7e2', null);
        P.poly(ctx, [[-20, 6], [-17, 12], [-14, 6]], '#fff7e2', null);
      }
      ctx.restore();
      /* 斑点 */
      if (full(lod)) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        P.circle(ctx, -18, -52, 3, pal.accent, null);
        P.circle(ctx, -11, -58, 2.2, pal.accent, null);
        ctx.restore();
      }
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.026);
      P.eye(ctx, -16, -54, 3.6, 'angry', -0.3, 0);
      P.eye(ctx, -9, -57, 3.2, 'angry', -0.3, 0);
      ctx.restore();
    }
  });

  /* ============================================================
   * 9. 三线射手
   * ============================================================ */
  reg('threepeater', {
    h: 74,
    anchors: { head: [0, -52], top: [0, -74], mouth: [22, -52], base: [0, 0], back: [0, -30] },
    palette: { main: '#5cba46', dark: '#2c722a', accent: '#a2e67c', ink: '#2b2118' },

    parts: {
      barrel: function (ctx, pal) {
        P.rrect(ctx, -7.5, -5, 15, 10, 4, pal.dark, pal.ink);
        P.ell(ctx, 7.5, 0, 3.4, 4.4, 0, pal.accent, null);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.026);
      P.shadow(ctx, 21, 7);
      /* 三条分叉茎 */
      P.stem(ctx, 0, -3, -17, -38, 6, -3, pal.main, pal.ink);
      P.stem(ctx, 0, -3, 0, -44, 7, 0, pal.main, pal.ink);
      P.stem(ctx, 0, -3, 17, -38, 6, 3, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -10, 1, false);
      /* 三个头 */
      var heads = [[-19, -44, 14], [0, -54, 16], [19, -44, 14]];
      for (var i = 0; i < 3; i++) {
        var hx = heads[i][0], hy = heads[i][1], r = heads[i][2];
        P.ell(ctx, hx, hy, r, r * 0.9, 0, i === 1 ? pal.main : pal.dark, pal.ink);
        if (full(lod)) P.hi(ctx, hx, hy, r, r * 0.9, 0, pal.accent, 0.3);
        ctx.save(); ctx.translate(hx + r - 1, hy - 0.5); this.parts.barrel(ctx, pal, t, seed, lod); ctx.restore();
      }
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.026);
      P.eye(ctx, -22, -47, 2.8, 'round', 0.5, 0);
      P.eye(ctx, -15, -47, 2.8, 'round', 0.5, 0);
      P.eye(ctx, -3, -57, 3.2, 'round', 0.5, 0);
      P.eye(ctx, 4, -57, 3.2, 'round', 0.5, 0);
      P.eye(ctx, 16, -47, 2.8, 'round', 0.5, 0);
      P.eye(ctx, 23, -47, 2.8, 'round', 0.5, 0);
      ctx.restore();
    }
  });

  /* ============================================================
   * 10. 火炬树桩
   * ============================================================ */
  reg('torchwood', {
    h: 64,
    anchors: { head: [0, -34], top: [0, -56], mouth: [0, -50], base: [0, 0], back: [0, -24] },
    palette: { main: '#8a5a30', dark: '#57351a', accent: '#c48a4e', ink: '#241811' },

    parts: {
      flame: function (ctx, pal, t, seed) {
        P.flame(ctx, 0, 0, 1.15, t, seed, '#e8701f', '#ffd66b');
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 + b * 0.02, 1 - b * 0.012);
      P.shadow(ctx, 19, 6.5);
      /* 树桩 */
      P.rrect(ctx, -18, -42, 36, 42, 7, pal.main, pal.ink);
      if (full(lod)) {
        P.rrect(ctx, -18, -42, 12, 42, 7, pal.accent, null);
        ctx.save();
        ctx.globalAlpha = 0.35;
        P.rrect(ctx, 6, -38, 10, 36, 5, pal.dark, null);
        ctx.restore();
      }
      /* 顶面年轮 */
      P.ell(ctx, 0, -42, 18, 6, 0, pal.accent, pal.ink);
      P.ell(ctx, 0, -42, 10, 3.2, 0, null, pal.dark, 1.5);
      P.ell(ctx, 0, -42, 4, 1.3, 0, null, pal.dark, 1.5);
      ctx.save(); ctx.translate(0, -54); this.parts.flame(ctx, pal, t, seed); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -6, -26, 3, 'round', 0, 0);
      P.eye(ctx, 6, -26, 3, 'round', 0, 0);
      P.mouth(ctx, 0, -18, 8, 2.5, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 11. 玉米投手
   * ============================================================ */
  reg('kernelpult', {
    h: 70,
    anchors: { head: [0, -40], top: [0, -62], mouth: [0, -36], base: [0, 0], back: [0, -20] },
    palette: { main: '#f2d45c', dark: '#c39c1c', accent: '#fff3ae', ink: '#2b2118' },

    parts: {
      cob: function (ctx, pal, t) {
        ctx.save();
        ctx.rotate(-0.35 + Math.sin(t * 2) * 0.05);
        P.ell(ctx, 0, 0, 10, 15, 0, pal.main, pal.ink);
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 1.4;
        for (var i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(i * 4, -12); ctx.lineTo(i * 4, 12); ctx.stroke();
        }
        for (var j = 0; j < 4; j++) {
          ctx.beginPath(); ctx.moveTo(-8, -9 + j * 6); ctx.lineTo(8, -9 + j * 6); ctx.stroke();
        }
        ctx.restore();
        P.leaf(ctx, -8, 12, 12, 4, Math.PI * 0.85, '#6fae44', pal.ink);
        P.leaf(ctx, 2, 12, 12, 4, Math.PI * 0.15, '#6fae44', pal.ink);
        ctx.restore();
      },
      leaf: function (ctx, pal) {
        P.leaf(ctx, 0, -4, 16, 6, -0.7, pal.main, pal.ink);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      var arm = Math.sin(t * 2 + seed * 6) * 0.12;
      ctx.save();
      ctx.scale(1 - b * 0.014, 1 + b * 0.022);
      P.shadow(ctx, 19, 6.5);
      /* 叶杯 */
      P.blob(ctx, [[-18, 0], [-14, -16], [0, -22], [14, -16], [18, 0]], pal.dark, pal.ink);
      P.leaf(ctx, -10, -14, 16, 6, -2.2, '#6fae44', pal.ink);
      P.leaf(ctx, 10, -14, 16, 6, -0.9, '#6fae44', pal.ink);
      /* 投掷臂 */
      P.stem(ctx, -2, -16, -8, -40, 4.5, -2, '#6fae44', pal.ink);
      ctx.save();
      ctx.translate(-8, -40);
      ctx.rotate(arm);
      P.ell(ctx, 0, 0, 9, 7, 0, pal.dark, pal.ink);
      ctx.restore();
      /* 玉米棒 */
      ctx.save(); ctx.translate(0, -54); this.parts.cob(ctx, pal, t); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -14, -12, 2.8, 'round', 0.3, 0);
      P.eye(ctx, -5, -13, 2.8, 'round', 0.3, 0);
      P.mouth(ctx, -9, -6, 7, 2, 'smile', pal.ink);
    }
  });

  /* ============================================================
   * 12. 杨桃
   * ============================================================ */
  reg('starfruit', {
    h: 64,
    anchors: { head: [0, -36], top: [0, -64], mouth: [0, -30], base: [0, 0], back: [0, -34] },
    palette: { main: '#f7d63f', dark: '#cf9f10', accent: '#fff6a8', ink: '#2b2118' },

    parts: {
      star: function (ctx, pal, t) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        P.star(ctx, 0, 0, 30, 15, 5, -t * 0.8, pal.accent, null);
        ctx.restore();
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      var rot = Math.sin(t * 1.2 + seed * 6.28) * 0.09;
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.02);
      P.shadow(ctx, 18, 6);
      /* 小茎 */
      P.stem(ctx, 0, -2, 0, -16, 5, 1, '#6fae44', pal.ink);
      P.leaf(ctx, -2, -8, 12, 5, Math.PI + 0.6, '#6fae44', pal.ink);
      /* 星形身体 */
      ctx.save();
      ctx.translate(0, -36);
      ctx.rotate(rot);
      P.star(ctx, 0, 0, 27, 13, 5, 0, pal.main, pal.ink);
      if (full(lod)) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        P.star(ctx, -2, -3, 17, 8, 5, 0, pal.accent, null);
        ctx.restore();
      }
      ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.02);
      P.eye(ctx, -6, -38, 3.4, 'round', 0, 0);
      P.eye(ctx, 6, -38, 3.4, 'round', 0, 0);
      P.mouth(ctx, 0, -30, 9, 3.5, 'smile', pal.ink);
      ctx.restore();
    }
  });

  /* ============================================================
   * 13. 窝瓜
   * ============================================================ */
  reg('squash', {
    h: 62,
    anchors: { head: [0, -30], top: [0, -58], mouth: [0, -22], base: [0, 0], back: [0, -28] },
    palette: { main: '#82c04b', dark: '#4b8a22', accent: '#bdea8b', ink: '#233014' },

    parts: {
      brow: function (ctx, pal) {
        P.poly(ctx, [[-13, 0], [0, -5], [13, 0], [0, 3]], pal.dark, pal.ink, 2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod, st) {
      var b = P.breathe(t, seed);
      var crouch = st && st.busy ? 0.18 : 0;
      ctx.save();
      ctx.scale(1 + b * 0.02 + crouch, 1 - b * 0.014 - crouch * 0.6);
      P.shadow(ctx, 20, 6.5);
      P.blob(ctx, [
        [-19, -4], [-22, -26], [-12, -50], [0, -56], [13, -50], [22, -26], [18, -4], [0, 0]
      ], pal.main, pal.ink);
      if (full(lod)) {
        P.hi(ctx, 0, -32, 21, 24, 0, pal.accent, 0.4);
        /* 竖向棱线 */
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-8, -52); ctx.quadraticCurveTo(-12, -28, -7, -6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(9, -50); ctx.quadraticCurveTo(13, -28, 8, -6); ctx.stroke();
        ctx.restore();
      }
      /* 愤怒眉骨 */
      ctx.save(); ctx.translate(0, -40); this.parts.brow(ctx, pal); ctx.restore();
      /* 小梗 */
      P.stem(ctx, 0, -54, -6, -60, 3, -2, '#4f8a33', pal.ink);
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-6, -28, 2.6, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -28, 2.6, 0, 6.283); ctx.fill();
        return;
      }
      P.eye(ctx, -7, -28, 3.6, 'angry', 0, 0.2);
      P.eye(ctx, 7, -28, 3.6, 'angry', 0, 0.2);
      P.mouth(ctx, 0, -18, 10, 3, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 14. 地刺
   * ============================================================ */
  reg('spikeweed', {
    h: 34,
    anchors: { head: [0, -12], top: [0, -24], mouth: [0, -8], base: [0, 0], back: [0, -10] },
    palette: { main: '#5aa83c', dark: '#2f6b28', accent: '#8fd06a', ink: '#22301a' },

    parts: {
      spikes: function (ctx, pal) {
        for (var i = -2; i <= 2; i++) {
          P.spike(ctx, i * 8, 0, 6, 13 + (i === 0 ? 4 : 0), 0, pal.main, pal.ink);
        }
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      ctx.save();
      P.shadow(ctx, 24, 5);
      /* 低矮草丛 */
      P.blob(ctx, [[-26, 0], [-18, -8], [-6, -11], [6, -10], [18, -8], [26, 0]], pal.dark, pal.ink);
      ctx.save(); ctx.translate(0, -6); this.parts.spikes(ctx, pal); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -9, -12, 2.6, 'round', 0, 0);
      P.eye(ctx, 9, -12, 2.6, 'round', 0, 0);
      P.mouth(ctx, 0, -5, 7, 2, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 第二批造型（15~21）
   * ------------------------------------------------------------
   * 蘑菇类共用一副骨架（菌柄 + 菌盖），只差 palette 与盖顶装饰，
   * 这样两种蘑菇的体量、脸位完全一致，摆在一排不会打架。
   * ============================================================ */
  function mushroom(id, palette, h, over) {
    reg(id, {
      h: h,
      anchors: { head: [0, -40], top: [0, -53], mouth: [0, -20], base: [0, 0], back: [0, -24] },
      palette: palette,

      parts: {
        /* 菌盖用「圆顶 + 平底」，椭圆会读成飞碟 */
        cap: function (ctx, pal, t, seed, lod) {
          ctx.beginPath();
          ctx.moveTo(-21, 4);
          ctx.quadraticCurveTo(-20, -17, 0, -17);
          ctx.quadraticCurveTo(20, -17, 21, 4);
          ctx.closePath();
          P.paint(ctx, pal.main, pal.ink);
          if (full(lod)) {
            P.hi(ctx, 0, -6, 19, 13, 0, pal.accent, 0.38);
            P.lo(ctx, 0, 2, 17, 8, pal.dark);
          }
          /* 盖上的斑点 */
          P.ell(ctx, -10, -4, 4.4, 3.4, -0.3, pal.accent, null);
          P.ell(ctx, 4, -8, 3.4, 2.8, 0.2, pal.accent, null);
          P.ell(ctx, 14, -1, 2.4, 2, 0, pal.accent, null);
        }
      },

      drawBody: function (ctx, pal, t, seed, lod) {
        var b = P.breathe(t, seed);
        ctx.save();
        ctx.scale(1 + b * 0.02, 1 - b * 0.014);
        P.shadow(ctx, 16.5, 5.5);
        /* 菌柄 */
        P.rrect(ctx, -8, -36, 16, 36, 7, pal.accent, pal.ink);
        if (full(lod)) {
          ctx.save();
          ctx.globalAlpha = 0.22;
          P.rrect(ctx, 2.4, -34, 4.6, 32, 2.2, pal.dark, null);
          ctx.restore();
        }
        /* 菌盖下沿（给盖子一点厚度） */
        P.ell(ctx, 0, -32, 18, 5, 0, pal.dark, pal.ink);
        /* 菌盖 */
        ctx.save();
        ctx.translate(0, -36);
        this.parts.cap(ctx, pal, t, seed, lod);
        if (over) over(ctx, pal, t, seed, lod);
        ctx.restore();
        ctx.restore();
      },

      drawFace: function (ctx, pal, t, seed, lod) {
        if (icon(lod)) {
          ctx.fillStyle = pal.ink;
          ctx.beginPath(); ctx.arc(-4, -21, 2.2, 0, 6.283); ctx.fill();
          ctx.beginPath(); ctx.arc(4, -21, 2.2, 0, 6.283); ctx.fill();
          return;
        }
        P.eye(ctx, -4.6, -21, 3.1, 'round', 0.3, 0);
        P.eye(ctx, 4.6, -21, 3.1, 'round', 0.3, 0);
        P.mouth(ctx, 0, -12, 7, 2.6, 'smile', pal.ink);
      }
    });
  }

  /* 15. 阳光菇 —— 盖顶一圈柔光 */
  mushroom('sunshroom',
    { main: '#ffd75e', dark: '#d99a14', accent: '#fff3ae', ink: '#2b2118' }, 54,
    function (ctx, pal, t, seed) {
      ctx.save();
      ctx.globalAlpha = 0.11 + Math.sin(t * 2.2 + seed * 6.28) * 0.035;
      P.circle(ctx, 0, -2, 26, pal.accent, null);
      ctx.restore();
    });

  /* 21. 寒冰菇 —— 盖顶三根冰棱 */
  mushroom('iceshroom',
    { main: '#9fd8ec', dark: '#4a90ad', accent: '#e6f8ff', ink: '#1f3846' }, 54,
    function (ctx, pal) {
      P.star(ctx, -11, -12, 5, 2, 3, 0.4, pal.accent, pal.dark);
      P.star(ctx, 2, -16, 4.2, 1.8, 3, -0.2, pal.accent, pal.dark);
      P.star(ctx, 13, -10, 3.2, 1.5, 3, 0.9, pal.accent, pal.dark);
    });

  /* ============================================================
   * 17. 仙人掌
   * ============================================================ */
  reg('cactus', {
    h: 76,
    anchors: { head: [0, -50], top: [0, -72], mouth: [12, -42], base: [0, 0], back: [0, -32] },
    palette: { main: '#5fbf72', dark: '#2f7a45', accent: '#a8e6a0', ink: '#1e3220' },

    parts: {
      needles: function (ctx, pal) {
        /* 只长在躯干范围内，否则会浮到体外 */
        for (var i = 0; i < 3; i++) {
          P.spike(ctx, -13, -22 + i * 12, 4.5, 6, Math.PI / 2, pal.accent, pal.ink);
          P.spike(ctx, 13, -26 + i * 12, 4.5, 6, -Math.PI / 2, pal.accent, pal.ink);
        }
      },
      bloom: function (ctx, pal) {
        P.star(ctx, 0, 0, 6, 2.8, 6, 0, pal.accent, pal.dark);
        P.circle(ctx, 0, 0, 2.2, pal.main, pal.ink, 1.2);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.01, 1 + b * 0.018);
      P.shadow(ctx, 17, 6);
      /* 两条手臂先在后面画 */
      P.rrect(ctx, -30, -48, 11, 22, 5.5, pal.main, pal.ink);
      P.rrect(ctx, -30, -34, 18, 9, 4.5, pal.main, pal.ink);
      P.rrect(ctx, 19, -54, 11, 20, 5.5, pal.main, pal.ink);
      P.rrect(ctx, 12, -40, 18, 9, 4.5, pal.main, pal.ink);
      /* 主干 */
      P.rrect(ctx, -13, -62, 26, 62, 13, pal.main, pal.ink);
      if (full(lod)) {
        P.hi(ctx, 0, -34, 13, 26, 0, pal.accent, 0.32);
        ctx.save();
        ctx.globalAlpha = 0.26;
        P.rrect(ctx, 4, -58, 7, 54, 3.5, pal.dark, null);
        ctx.restore();
      }
      ctx.save(); ctx.translate(0, -36); this.parts.needles(ctx, pal); ctx.restore();
      ctx.save(); ctx.translate(0, -66); this.parts.bloom(ctx, pal); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-5, -49, 2.4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -49, 2.4, 0, 6.283); ctx.fill();
        return;
      }
      P.eye(ctx, -5.4, -50, 3.4, 'round', 0.5, 0);
      P.eye(ctx, 5.4, -50, 3.4, 'round', 0.5, 0);
      P.mouth(ctx, 0, -42, 8, 2.4, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 18. 大喷菇
   * ============================================================ */
  reg('fumeflower', {
    h: 66,
    anchors: { head: [0, -46], top: [0, -60], mouth: [30, -42], base: [0, 0], back: [0, -28] },
    palette: { main: '#9a6fd0', dark: '#5b3a8f', accent: '#dcc6f7', ink: '#2a1e38' },

    parts: {
      snout: function (ctx, pal, t, seed) {
        var puff = 1 + Math.sin(t * 2.4 + seed * 6.28) * 0.07;
        P.poly(ctx, [[-12, -10], [17 * puff, -7], [17 * puff, 7], [-12, 10]], pal.dark, pal.ink);
        P.ell(ctx, 16 * puff, 0, 3.6, 5.6, 0, pal.ink, null);
        P.ell(ctx, 16 * puff, 0, 2, 3.2, 0, pal.accent, null);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 + b * 0.02, 1 - b * 0.014);
      P.shadow(ctx, 18, 6);
      /* 菌柄 */
      P.rrect(ctx, -9, -34, 18, 34, 8, pal.accent, pal.ink);
      /* 菌盖 */
      P.ell(ctx, 0, -46, 21, 14, 0, pal.main, pal.ink);
      if (full(lod)) {
        P.hi(ctx, 0, -46, 21, 14, 0, pal.accent, 0.32);
        ctx.save();
        ctx.globalAlpha = 0.45;
        P.circle(ctx, -9, -51, 3.2, pal.accent, null);
        P.circle(ctx, 3, -55, 2.4, pal.accent, null);
        ctx.restore();
      }
      /* 前向喷口 */
      ctx.save(); ctx.translate(15, -42); this.parts.snout(ctx, pal, t, seed); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-6, -46, 2.4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(4, -46, 2.4, 0, 6.283); ctx.fill();
        return;
      }
      P.eye(ctx, -6.5, -47, 3.4, 'angry', 0.4, 0);
      P.eye(ctx, 4.5, -47, 3.4, 'angry', 0.4, 0);
    }
  });

  /* ============================================================
   * 16. 双胞向日葵
   * ============================================================ */
  reg('twinsun', {
    h: 72,
    anchors: { head: [0, -48], top: [0, -72], mouth: [0, -34], base: [0, 0], back: [0, -30] },
    palette: { main: '#f8c93e', dark: '#df9c16', accent: '#fff0b0', face: '#f3dc8d', ink: '#2b2118' },

    parts: {
      petals: function (ctx, pal, t, seed) {
        var rot = Math.sin(t * 0.9 + seed * 6.28) * 0.06;
        for (var i = 0; i < 10; i++) {
          var a = i / 10 * Math.PI * 2 + rot;
          var len = (i % 2 === 0) ? 11 : 8.5;
          P.leaf(ctx, Math.cos(a) * 10.5, Math.sin(a) * 10.5, len, 4.6, a,
            i % 2 ? pal.dark : pal.main, pal.ink);
        }
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.02);
      P.shadow(ctx, 22, 7);
      P.stem(ctx, 0, -3, 0, -28, 7, 1.5 + b * 2, pal.main, pal.ink);
      P.stem(ctx, 0, -26, -13, -44, 5, -2, pal.main, pal.ink);
      P.stem(ctx, 0, -26, 13, -44, 5, 2, pal.main, pal.ink);
      leaves(ctx, pal, t, seed, -14, 1, true);
      /* 左花盘（在后） */
      ctx.save();
      ctx.translate(-14, -46);
      this.parts.petals(ctx, pal, t, seed);
      P.circle(ctx, 0, 0, 11, pal.dark, pal.ink);
      P.circle(ctx, 0, -0.5, 8, pal.face, null);
      ctx.restore();
      /* 右花盘（在前） */
      ctx.save();
      ctx.translate(14, -48);
      this.parts.petals(ctx, pal, t, seed + 0.3);
      P.circle(ctx, 0, 0, 11.5, pal.dark, pal.ink);
      P.circle(ctx, 0, -0.5, 8.4, pal.face, null);
      ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-16, -47, 2.2, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(-11, -47, 2.2, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(11, -49, 2.2, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(16, -49, 2.2, 0, 6.283); ctx.fill();
        return;
      }
      P.eye(ctx, -17, -47, 2.8, 'round', 0, 0);
      P.eye(ctx, -10.5, -47, 2.8, 'round', 0, 0);
      P.eye(ctx, 10.5, -49, 3, 'round', 0, 0);
      P.eye(ctx, 17, -49, 3, 'round', 0, 0);
      P.mouth(ctx, -14, -41, 6, 2.4, 'smile', pal.ink);
      P.mouth(ctx, 14, -42, 6.5, 2.6, 'smile', pal.ink);
    }
  });

  /* ============================================================
   * 19. 西瓜投手
   * ============================================================ */
  reg('melonpult', {
    h: 62,
    anchors: { head: [0, -40], top: [0, -58], mouth: [0, -37], base: [0, 0], back: [0, -18] },
    palette: { main: '#4f9b3a', dark: '#2c6323', accent: '#8fd06a', ink: '#1e2a18' },

    parts: {
      melon: function (ctx, pal, t, seed, lod) {
        P.ell(ctx, 0, 0, 18, 16, 0, pal.main, pal.ink);
        if (full(lod)) {
          P.hi(ctx, 0, -2, 18, 16, 0, pal.accent, 0.34);
          ctx.save();
          ctx.globalAlpha = 0.42;
          ctx.strokeStyle = pal.dark;
          ctx.lineWidth = 2.4;
          for (var i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 7.5, -14);
            ctx.quadraticCurveTo(i * 11, 0, i * 7.5, 14);
            ctx.stroke();
          }
          ctx.restore();
        }
      },
      leaf: function (ctx, pal) {
        P.leaf(ctx, 0, -4, 17, 6, -0.7, pal.accent, pal.ink);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.02);
      P.shadow(ctx, 22, 7);
      /* 叶托：低矮一圈，西瓜坐在里面 */
      P.blob(ctx, [[-22, 0], [-18, -14], [0, -22], [18, -14], [22, 0]], pal.dark, pal.ink);
      P.leaf(ctx, -20, -8, 18, 6, -2.3, pal.accent, pal.ink);
      P.leaf(ctx, 20, -8, 18, 6, -0.8, pal.accent, pal.ink);
      P.ell(ctx, 0, -17, 15, 5, 0, pal.accent, null);
      /* 西瓜本体（脸就画在它上面，小尺寸也认得出） */
      ctx.save(); ctx.translate(0, -40); this.parts.melon(ctx, pal, t, seed, lod); ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-6, -45, 2.2, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -45, 2.2, 0, 6.283); ctx.fill();
        return;
      }
      P.eye(ctx, -6.5, -46, 3.4, 'round', 0.4, 0);
      P.eye(ctx, 6.5, -46, 3.4, 'round', 0.4, 0);
      P.mouth(ctx, 0, -37, 9, 2.6, 'smile', pal.ink);
    }
  });

  /* ============================================================
   * 20. 玉米加农炮
   * ============================================================ */
  reg('cobcannon', {
    h: 58,
    anchors: { head: [0, -40], top: [0, -54], mouth: [24, -40], base: [0, 0], back: [0, -14] },
    palette: { main: '#eed070', dark: '#6f5318', accent: '#fff0b8', ink: '#2b2118' },

    parts: {
      barrel: function (ctx, pal, t, seed, lod) {
        P.rrect(ctx, -22, -10, 44, 20, 9, pal.main, pal.ink);
        /* 炮口 */
        P.ell(ctx, 21, 0, 4, 6, 0, pal.ink, null);
        P.ell(ctx, 21, 0, 2.2, 3.4, 0, pal.dark, null);
        if (full(lod)) {
          P.hi(ctx, -2, -3, 20, 9, 0, pal.accent, 0.3);
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.strokeStyle = pal.dark;
          ctx.lineWidth = 1.5;
          for (var i = -1; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 9, -8);
            ctx.lineTo(i * 9, 8);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 + b * 0.01, 1 - b * 0.008);
      P.shadow(ctx, 25, 7);
      /* 轮子（露在车厢下面） */
      P.circle(ctx, -16, -9, 9, pal.accent, pal.ink);
      P.circle(ctx, -16, -9, 3.2, pal.dark, null);
      P.circle(ctx, 16, -9, 9, pal.accent, pal.ink);
      P.circle(ctx, 16, -9, 3.2, pal.dark, null);
      /* 车厢 */
      P.rrect(ctx, -22, -26, 44, 20, 7, pal.dark, pal.ink);
      if (full(lod)) P.rrect(ctx, -18, -23, 13, 8, 3, pal.accent, null);
      /* 支撑楔：把炮管和车厢连起来，避免"两截" */
      P.poly(ctx, [[-13, -25], [13, -25], [7, -34], [-7, -34]], pal.main, pal.ink);
      /* 炮管 */
      ctx.save();
      ctx.translate(1, -40);
      ctx.rotate(-0.12);
      this.parts.barrel(ctx, pal, t, seed, lod);
      ctx.restore();
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      if (icon(lod)) return;
      P.eye(ctx, -10, -42, 3.1, 'angry', 0.5, 0);
      P.eye(ctx, 1, -42, 3.1, 'angry', 0.5, 0);
      P.mouth(ctx, -4, -34, 8, 2, 'flat', pal.ink);
    }
  });

  /* ============================================================
   * 20. 大哥 —— 豌豆线的顶点
   * ------------------------------------------------------------
   * 唯一一套不参与融合叠图的造型：三根枪管 + 红头带，
   * 一眼就要比双发/机枪「更不讲道理」。
   * 几何要点（改之前先读）：
   *   · 枪口在 x=44，眼睛最右到 11 —— 中间必须留空，
   *     否则五官会压在枪体上，看起来像"眼睛长在枪上"。
   *   · 头带在 drawBody 里画，让枪体压住它的右端，
   *     读起来才像"绑在头上"而不是"横在脸上"。
   * ============================================================ */
  reg('dage', {
    h: 88,
    anchors: { head: [0, -60], top: [0, -83], mouth: [44, -62], base: [0, 0], back: [0, -38] },
    palette: {
      main: '#3f9f36', dark: '#1d5319', accent: '#95e773', ink: '#18220f',
      band: '#d1402f', bandDark: '#8c2318'
    },

    parts: {
      barrel: function (ctx, pal) {
        P.rrect(ctx, -11, -4.5, 22, 9, 4, pal.main, pal.ink);
        P.ell(ctx, 11, 0, 3.4, 4.6, 0, pal.accent, null);
      }
    },

    drawBody: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.022);
      P.shadow(ctx, 27, 8.5);
      /* 茎更粗、叶更大 */
      P.stem(ctx, 0, -4, 0, -38, 9, 2 + b * 2, pal.main, pal.ink);
      P.leaf(ctx, -4, -25, 24, 9, Math.PI + 0.5, pal.main, pal.ink);
      P.leaf(ctx, 4, -31, 25, 9, -0.45, pal.dark, pal.ink);

      /* 头 */
      P.ell(ctx, 0, -60, 26, 23, 0, pal.main, pal.ink);
      if (full(lod)) P.hi(ctx, 0, -60, 26, 23, 0, pal.accent, 0.3);

      /* 红头带：右端被枪体压住，视觉上才是"绑"上去的 */
      ctx.save();
      ctx.rotate(-0.07);
      P.rrect(ctx, -17, -79, 34, 9, 4.5, pal.band, pal.ink);
      ctx.restore();

      /* 枪座：把三根管子收在一个壳里，避免轮廓糊成一团黑 */
      P.rrect(ctx, 11, -82, 19, 40, 8, pal.dark, pal.ink);

      /* 三根枪管 + 枪口 */
      var ys = [-74, -62, -50];
      for (var i = 0; i < ys.length; i++) {
        var y = ys[i];
        P.rrect(ctx, 21, y - 4.5, 23, 9, 4, pal.main, pal.ink);
        P.ell(ctx, 44, y, 3.4, 4.6, 0, pal.accent, pal.ink, 1.6);
        if (full(lod)) P.circle(ctx, 44, y, 1.5, pal.ink, null);
      }
      ctx.restore();
    },

    drawFace: function (ctx, pal, t, seed, lod) {
      var b = P.breathe(t, seed);
      ctx.save();
      ctx.scale(1 - b * 0.012, 1 + b * 0.022);

      /* 头带的两条飘带（左侧，随风摆）：细长条，别做成三角旗，
       * 否则在 1x 下会读成"红色的角" */
      if (full(lod)) {
        var f = Math.sin(t * 4.4 + seed * 6.28) * 3;
        P.poly(ctx, [[-16, -79], [-27, -77 + f], [-25, -72.5 + f * 0.6], [-16, -75]], pal.bandDark, pal.ink, 1.4);
        P.poly(ctx, [[-16, -74.5], [-28, -72 - f], [-24, -67.5 - f * 0.6], [-16, -70.5]], pal.band, pal.ink, 1.4);
      }

      if (icon(lod)) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath(); ctx.arc(-9, -61, 2.8, 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -61, 2.8, 0, 6.2832); ctx.fill();
      } else {
        P.eye(ctx, -9, -61, 4.8, 'angry', 0.7, 0);
        P.eye(ctx, 5, -61, 4.8, 'angry', 0.7, 0);
        P.mouth(ctx, -1, -47, 13, 4, 'grin', pal.ink, pal.bandDark);
      }
      ctx.restore();
    }
  });
})();
