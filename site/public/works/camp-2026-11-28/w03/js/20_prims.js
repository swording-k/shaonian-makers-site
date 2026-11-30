/* ============================================================
 * 20_prims.js —— 绘制原语库
 * ------------------------------------------------------------
 * 全项目唯一的几何来源。三条卡通铁律：
 *   1. 先 fill 后 stroke，lineJoin/lineCap 全部 round
 *   2. 不用 ctx.shadowBlur（每帧几十次会掉到 20fps）
 *   3. 每个形状最多 2 层明暗：底色 + 1 层高光/内阴影
 * 所有造型都以 (0,0)=脚底中心 为锚点，向上为负。
 * ============================================================ */
(function () {
  var S = PVZ.STYLE;
  var P = PVZ.P = {};
  var TAU = Math.PI * 2;

  function paint(ctx, fill, ink, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = lw || S.lw; ctx.stroke(); }
  }
  P.paint = paint;

  /* ---------------- 基础形状 ---------------- */
  P.ell = function (ctx, cx, cy, rx, ry, rot, fill, ink, lw) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), rot || 0, 0, TAU);
    paint(ctx, fill, ink, lw);
  };

  P.circle = function (ctx, cx, cy, r, fill, ink, lw) {
    P.ell(ctx, cx, cy, r, r, 0, fill, ink, lw);
  };

  P.rrect = function (ctx, x, y, w, h, r, fill, ink, lw) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    paint(ctx, fill, ink, lw);
  };

  P.poly = function (ctx, pts, fill, ink, lw, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
    paint(ctx, fill, ink, lw);
  };

  /* 有机形状：中点二次曲线平滑闭合 */
  P.blob = function (ctx, pts, fill, ink, lw) {
    var n = pts.length;
    if (n < 3) return;
    ctx.beginPath();
    var mx = (pts[0][0] + pts[1][0]) / 2;
    var my = (pts[0][1] + pts[1][1]) / 2;
    ctx.moveTo(mx, my);
    for (var i = 1; i <= n; i++) {
      var p = pts[i % n], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
    paint(ctx, fill, ink, lw);
  };

  /* 叶片：从 (x,y) 向 ang 方向长出 */
  P.leaf = function (ctx, x, y, len, wid, ang, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.42, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.42, wid, 0, 0);
    ctx.closePath();
    paint(ctx, fill, ink, S.lwSmall);
    ctx.restore();
  };

  /* 茎：带弧度的粗线 */
  P.stem = function (ctx, x0, y0, x1, y1, w, bend, fill, ink) {
    var mx = (x0 + x1) / 2 + (bend || 0);
    var my = (y0 + y1) / 2;
    if (ink) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, x1, y1);
      ctx.strokeStyle = ink;
      ctx.lineWidth = w + S.lwSmall * 1.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  P.spike = function (ctx, x, y, w, h, ang, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang || 0);
    P.poly(ctx, [[-w / 2, 0], [0, -h], [w / 2, 0]], fill, ink, S.lwSmall);
    ctx.restore();
  };

  P.star = function (ctx, cx, cy, r1, r2, n, rot, fill, ink) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (rot || 0) + i * Math.PI / n - Math.PI / 2;
      var r = (i % 2 === 0) ? r1 : r2;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    paint(ctx, fill, ink, S.lwSmall);
  };

  /* ---------------- 明暗 ---------------- */
  /* 高光：偏移的小椭圆（不做 clip，省性能且足够好看） */
  P.hi = function (ctx, cx, cy, rx, ry, rot, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? S.hi : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.28, cy - ry * 0.34, rx * 0.5, ry * 0.42, (rot || 0) - 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  /* 内阴影：偏移的暗椭圆 */
  P.lo = function (ctx, cx, cy, rx, ry, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.18 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.12, cy + ry * 0.42, rx * 0.72, ry * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  /* 地面阴影：所有站在地上的单位都要画，这是「落地感」的来源 */
  P.shadow = function (ctx, rx, ry, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.22 : alpha;
    ctx.fillStyle = '#20281a';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry || rx * 0.36, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  /* ---------------- 五官 ---------------- */
  var EYE_WHITE = '#fdfbf2';
  var PUPIL = '#241c14';

  P.eye = function (ctx, x, y, r, mode, lookX, lookY) {
    lookX = lookX || 0; lookY = lookY || 0;
    if (mode === 'dead') {
      ctx.strokeStyle = PUPIL;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
      ctx.stroke();
      return;
    }
    /* 眼白 */
    P.ell(ctx, x, y, r, r * (mode === 'glow' ? 1 : 1.08), 0, EYE_WHITE, null);
    /* 瞳孔 */
    if (mode === 'glow') {
      P.circle(ctx, x + lookX * 0.5, y + lookY * 0.5, r * 0.62, '#c05bf0', null);
      P.circle(ctx, x + lookX * 0.5, y + lookY * 0.5, r * 0.3, '#fbe9ff', null);
    } else {
      P.circle(ctx, x + lookX * r * 0.45, y + lookY * r * 0.45, r * 0.56, PUPIL, null);
      ctx.save();
      ctx.globalAlpha = 0.85;
      P.circle(ctx, x + lookX * r * 0.4 - r * 0.2, y + lookY * r * 0.4 - r * 0.24, r * 0.16, '#ffffff', null);
      ctx.restore();
    }
    /* 怒眉 */
    if (mode === 'angry') {
      ctx.strokeStyle = PUPIL;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - r * 1.2, y - r * 1.15);
      ctx.lineTo(x + r * 0.9, y - r * 0.6);
      ctx.stroke();
    }
  };

  P.mouth = function (ctx, x, y, w, h, mood, ink, fill) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (mood === 'smile') {
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x, y + h, x + w / 2, y);
    } else if (mood === 'flat') {
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
    } else if (mood === 'hurt') {
      ctx.moveTo(x - w / 2, y + h * 0.6);
      ctx.quadraticCurveTo(x, y - h * 0.5, x + w / 2, y + h * 0.6);
    } else if (mood === 'grin') {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x, y + h * 1.7, x + w / 2, y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      return;
    } else if (mood === 'open') {
      ctx.beginPath();
      ctx.ellipse(x, y + h * 0.2, w * 0.42, h, 0, 0, TAU);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      return;
    }
    ctx.stroke();
  };

  /* ---------------- 动画 ---------------- */
  P.breathe = function (t, seed) { return Math.sin(t * 2.3 + seed * TAU); };

  /* 火焰：3 层舌头，颜色由外到内变亮 */
  P.flame = function (ctx, x, y, s, t, seed, c1, c2) {
    var f = Math.sin(t * 9 + seed * 6.28) * 0.14;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    /* 外层 */
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.quadraticCurveTo(-11 - f * 8, -12, -2, -22 - f * 6);
    ctx.quadraticCurveTo(1, -12, 4, -18 - f * 4);
    ctx.quadraticCurveTo(11 - f * 6, -8, 8, 2);
    ctx.closePath();
    ctx.fillStyle = c1;
    ctx.fill();
    /* 内层 */
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.quadraticCurveTo(-6 + f * 6, -8, 0, -14 - f * 4);
    ctx.quadraticCurveTo(5 + f * 5, -6, 4, 2);
    ctx.closePath();
    ctx.fillStyle = c2;
    ctx.fill();
    ctx.restore();
  };

  /* ---------------- 通用装饰层（融合体的"特征贴花"） ----------------
   * 8 种固定贴花 × 任意 palette = 大量视觉变体，
   * 不用为每个融合体单画一套造型。
   */
  P.decal = function (ctx, kind, pal, t, seed, ax, ay, s) {
    s = s || 1;
    ctx.save();
    ctx.translate(ax || 0, ay || 0);
    ctx.scale(s, s);
    var b = P.breathe(t, seed);

    if (kind === 'ice') {
      for (var i = -1; i <= 1; i++) {
        P.star(ctx, i * 8, -2 - Math.abs(i), 3.4, 1.2, 3, i * 0.4, '#bfeaff', '#5fa9cf');
      }
    } else if (kind === 'flame') {
      P.flame(ctx, -5, 0, 0.7, t, seed, '#f07a26', '#ffe08a');
      P.flame(ctx, 5, 1, 0.85, t, seed + 0.4, '#e85f1d', '#ffd36e');
    } else if (kind === 'star') {
      ctx.save();
      ctx.globalAlpha = 0.55;
      P.star(ctx, 0, 0, 26, 11, 5, t * 1.2 + seed, pal.accent, null);
      ctx.restore();
    } else if (kind === 'armor') {
      ctx.globalAlpha = 0.9;
      P.ell(ctx, -12, -4, 7, 9, -0.3, '#9aa4ac', '#4a555e', 2);
      P.ell(ctx, 12, -4, 7, 9, 0.3, '#9aa4ac', '#4a555e', 2);
      P.ell(ctx, -14, -7, 3, 3, 0, '#c9d2d8', null);
    } else if (kind === 'thorn') {
      for (var k = -2; k <= 2; k++) {
        P.spike(ctx, k * 7, 0, 5, 8 + (k === 0 ? 3 : 0), 0, '#3d7a33', '#234d1d');
      }
    } else if (kind === 'sun') {
      ctx.save();
      ctx.globalAlpha = 0.4;
      P.star(ctx, 0, 0, 24, 15, 8, t * 0.6, '#ffd75e', null);
      ctx.restore();
    }
    ctx.restore();
  };

  /* ---------------- 血条 ---------------- */
  P.hpBar = function (ctx, x, y, w, h, ratio, front, back) {
    P.rrect(ctx, x, y, w, h, h / 2, back || 'rgba(20,16,10,.55)', null);
    if (ratio > 0) {
      P.rrect(ctx, x + 1, y + 1, Math.max(2, (w - 2) * ratio), h - 2, (h - 2) / 2, front || '#6ed36c', null);
    }
  };
})();
