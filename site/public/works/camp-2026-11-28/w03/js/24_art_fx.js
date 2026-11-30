/* ============================================================
 * 24_art_fx.js —— 特效、阳光、投射物贴图、背景
 * ------------------------------------------------------------
 * 粒子用固定 200 的环形缓冲，永远不扩容、不 splice。
 * 背景是启动时预渲染的离屏 canvas，每帧只 drawImage 一次，
 * 避免每帧建渐变（那是帧率杀手）。
 * ============================================================ */
(function () {
  var P = PVZ.P;
  var M = PVZ.M;
  var TAU = Math.PI * 2;

  var CAP = 200;
  var parts = new Array(CAP);
  for (var i = 0; i < CAP; i++) {
    parts[i] = { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', kind: 0, rot: 0, vr: 0, g: 0 };
  }
  var pCursor = 0;

  var rings = [];
  var texts = [];

  var FX = PVZ.fx = {
    /* 单粒 */
    spawn: function (x, y, o) {
      var p = parts[pCursor];
      pCursor = (pCursor + 1) % CAP;
      p.alive = true;
      p.x = x; p.y = y;
      p.vx = o.vx || 0; p.vy = o.vy || 0;
      p.max = o.life || 0.6;
      p.life = p.max;
      p.size = o.size || 3;
      p.color = o.color || '#fff';
      p.kind = o.kind || 0;      // 0 圆 / 1 方块 / 2 星
      p.rot = o.rot || 0;
      p.vr = o.vr || 0;
      p.g = o.g == null ? 0 : o.g;
      return p;
    },

    burst: function (x, y, n, color, speed, size, life) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU;
        var sp = (speed || 120) * (0.4 + Math.random() * 0.8);
        this.spawn(x, y, {
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 20,
          life: (life || 0.55) * (0.6 + Math.random() * 0.7),
          size: (size || 4) * (0.6 + Math.random() * 0.8),
          color: color,
          kind: Math.random() < 0.3 ? 1 : 0,
          g: 320,
          rot: Math.random() * TAU,
          vr: (Math.random() - 0.5) * 8
        });
      }
    },

    ring: function (x, y, r0, r1, color, life, width) {
      if (rings.length > 14) rings.shift();
      rings.push({ x: x, y: y, r0: r0, r1: r1, color: color, life: life || 0.45, max: life || 0.45, w: width || 4 });
    },

    text: function (x, y, str, color) {
      if (texts.length > 12) texts.shift();
      texts.push({ x: x, y: y, str: str, color: color || '#ffe9a8', life: 0.9, max: 0.9 });
    },

    update: function (dt) {
      for (var i = 0; i < CAP; i++) {
        var p = parts[i];
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; continue; }
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 1.4 * dt;
        p.rot += p.vr * dt;
      }
      for (var j = rings.length - 1; j >= 0; j--) {
        rings[j].life -= dt;
        if (rings[j].life <= 0) rings.splice(j, 1);
      }
      for (var k = texts.length - 1; k >= 0; k--) {
        texts[k].life -= dt;
        texts[k].y -= 26 * dt;
        if (texts[k].life <= 0) texts.splice(k, 1);
      }
    },

    draw: function (ctx) {
      for (var i = 0; i < CAP; i++) {
        var p = parts[i];
        if (!p.alive) continue;
        var a = Math.min(1, p.life / p.max * 1.6);
        ctx.save();
        ctx.globalAlpha = a;
        if (p.kind === 1) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else if (p.kind === 2) {
          P.star(ctx, p.x, p.y, p.size, p.size * 0.5, 4, p.rot, p.color, null);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.4, p.size * (0.4 + a * 0.6)), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      for (var j = 0; j < rings.length; j++) {
        var r = rings[j];
        var t = 1 - r.life / r.max;
        var rad = M.lerp(r.r0, r.r1, M.easeOutCubic(t));
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.w * (1 - t * 0.6);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad, rad * 0.42, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      for (var k = 0; k < texts.length; k++) {
        var tx = texts[k];
        var al = Math.min(1, tx.life / tx.max * 1.8);
        ctx.save();
        ctx.globalAlpha = al;
        ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(24,18,10,.85)';
        ctx.strokeText(tx.str, tx.x, tx.y);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.str, tx.x, tx.y);
        ctx.restore();
      }
    },

    reset: function () {
      for (var i = 0; i < CAP; i++) parts[i].alive = false;
      rings.length = 0;
      texts.length = 0;
      pCursor = 0;
    }
  };

  /* ---------------- 阳光 ---------------- */
  PVZ.drawSun = function (ctx, x, y, t, s) {
    s = s || 1;
    var pulse = 1 + Math.sin(t * 4) * 0.05;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * pulse, s * pulse);
    /* 光晕 */
    ctx.save();
    ctx.globalAlpha = 0.35;
    P.circle(ctx, 0, 0, 19, '#ffe27a', null);
    ctx.globalAlpha = 0.5;
    P.circle(ctx, 0, 0, 14, '#ffd24a', null);
    ctx.restore();
    /* 光芒 */
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU + t * 0.7;
      ctx.save();
      ctx.rotate(a);
      P.poly(ctx, [[-2.5, -12], [2.5, -12], [0, -22]], '#ffd24a', null);
      ctx.restore();
    }
    P.circle(ctx, 0, 0, 11, '#ffd24a', '#e0a01c', 2);
    P.hi(ctx, 0, 0, 11, 11, 0, '#fff3b0', 0.55);
    ctx.restore();
  };

  /* ---------------- 投射物 ---------------- */
  var PROJ = {
    pea: { r: 7, c1: '#7fd45f', c2: '#3f8f2a' },
    snow: { r: 7, c1: '#9fe6f7', c2: '#4a9dbb' },
    firepea: { r: 8, c1: '#ffb347', c2: '#e0521d' },
    steam: { r: 9, c1: '#d8f4ff', c2: '#7fc4e0' },
    star: { r: 8, c1: '#f7d63f', c2: '#cf9f10' },
    snowstar: { r: 8, c1: '#bfefff', c2: '#4a9dbb' },
    butter: { r: 7, c1: '#ffe9a0', c2: '#d8a92c' },
    popcorn: { r: 9, c1: '#fff4d0', c2: '#d8a92c' },
    spike: { r: 6, c1: '#a8e6a0', c2: '#2f7a45' },
    melon: { r: 11, c1: '#4f9b3a', c2: '#2c6323' },
    icemelon: { r: 11, c1: '#9fd8ec', c2: '#4a90ad' },
    cob: { r: 10, c1: '#d9b451', c2: '#8a6a1e' }
  };

  PVZ.drawProj = function (ctx, p, t) {
    var vk = p.visual || p.kind;
    var d = PROJ[vk] || PROJ.pea;
    if (vk === 'star' || vk === 'snowstar') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(t * 5);
      P.star(ctx, 0, 0, d.r + 2, d.r * 0.5, 5, 0, d.c1, d.c2);
      ctx.restore();
      return;
    }
    if (vk === 'butter' || vk === 'popcorn') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin || 0);
      P.rrect(ctx, -d.r * 0.8, -d.r * 0.6, d.r * 1.6, d.r * 1.2, 3, d.c1, d.c2, 2);
      ctx.restore();
      return;
    }
    /* 尖刺：横向飞镖，能看出朝向 */
    if (vk === 'spike') {
      ctx.save();
      ctx.translate(p.x, p.y);
      P.poly(ctx, [[-7, -2.6], [7.5, 0], [-7, 2.6]], d.c1, d.c2, 1.6);
      ctx.restore();
      return;
    }
    /* 圆形弹丸 + 高光 */
    P.circle(ctx, p.x, p.y, d.r, d.c1, d.c2, 2);
    P.circle(ctx, p.x - d.r * 0.28, p.y - d.r * 0.3, d.r * 0.34, '#ffffff', null);
    if (vk === 'firepea' || vk === 'steam') {
      ctx.save();
      ctx.globalAlpha = 0.4;
      P.circle(ctx, p.x + 4, p.y, d.r * 1.3, d.c1, null);
      ctx.restore();
    }
  };

  /* ---------------- 背景（预渲染，每帧一次 drawImage） ---------------- */
  var bgCache = {};

  var BG_DEF = {
    day: { sky: ['#a8dcf0', '#e8f5d2'], lawn: ['#8ec757', '#7cba46'], edge: '#5d9633', far: '#9fd190' },
    dusk: { sky: ['#f0a865', '#f8e0a8'], lawn: ['#95b84e', '#86a944'], edge: '#6b8a30', far: '#c9a06a' },
    yard: { sky: ['#9fd6e8', '#e6f2c8'], lawn: ['#7fc25a', '#6fb34c'], edge: '#4f8a34', far: '#8fbf82' },
    night: { sky: ['#2b3357', '#4a5578'], lawn: ['#4f7a44', '#456d3c'], edge: '#2f4a2a', far: '#3a4a63' }
  };

  function buildBG(kind) {
    var d = BG_DEF[kind] || BG_DEF.day;
    var c = document.createElement('canvas');
    c.width = 1920; c.height = 1200;
    var g = c.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.lineJoin = 'round'; g.lineCap = 'round';

    /* 天空（渐变只在这里建一次） */
    var sky = g.createLinearGradient(0, 0, 0, 360);
    sky.addColorStop(0, d.sky[0]);
    sky.addColorStop(1, d.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, 960, 600);

    /* 远山 / 灌木 */
    g.fillStyle = d.far;
    g.beginPath();
    g.moveTo(0, 250);
    for (var i = 0; i <= 12; i++) {
      g.quadraticCurveTo(i * 80 + 40, 220 - (i % 3) * 18, (i + 1) * 80, 254);
    }
    g.lineTo(960, 380); g.lineTo(0, 380);
    g.closePath();
    g.fill();

    /* 草地底 */
    g.fillStyle = d.edge;
    g.fillRect(0, 60, 960, 540);

    /* 9×5 草坪 */
    for (var r = 0; r < 5; r++) {
      g.fillStyle = (r % 2 === 0) ? d.lawn[0] : d.lawn[1];
      g.fillRect(110, 70 + r * 100, 720, 100);
      /* 每行内的小草纹理 */
      g.fillStyle = 'rgba(255,255,255,.06)';
      for (var k = 0; k < 9; k++) {
        if ((r + k) % 2 === 0) g.fillRect(110 + k * 80, 70 + r * 100, 80, 100);
      }
    }

    /* 右侧僵尸来路 */
    g.fillStyle = 'rgba(30,44,24,.28)';
    g.fillRect(830, 60, 130, 540);

    /* 左侧房子 */
    g.fillStyle = '#c9a87c';
    g.fillRect(0, 120, 110, 480);
    g.fillStyle = '#a8855c';
    g.fillRect(0, 120, 110, 26);
    /* 屋顶 */
    g.fillStyle = '#b45a45';
    g.beginPath();
    g.moveTo(-10, 120); g.lineTo(55, 40); g.lineTo(120, 120);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.14)';
    g.beginPath();
    g.moveTo(-10, 120); g.lineTo(55, 40); g.lineTo(55, 120);
    g.closePath(); g.fill();
    /* 门 */
    g.fillStyle = '#6f4a2c';
    g.fillRect(24, 380, 58, 120);
    g.fillStyle = '#8a5f3a';
    g.fillRect(28, 384, 50, 112);
    g.fillStyle = '#e0c070';
    g.beginPath(); g.arc(68, 442, 4, 0, TAU); g.fill();
    /* 窗 */
    g.fillStyle = '#7fc7e0';
    g.fillRect(28, 190, 42, 44);
    g.strokeStyle = '#8a5f3a'; g.lineWidth = 5;
    g.strokeRect(28, 190, 42, 44);
    g.beginPath(); g.moveTo(49, 190); g.lineTo(49, 234); g.moveTo(28, 212); g.lineTo(70, 212); g.stroke();
    /* 台阶 */
    g.fillStyle = '#b8a184';
    g.fillRect(6, 500, 100, 22);

    /* 割草机轨道 */
    g.fillStyle = 'rgba(60,80,40,.22)';
    g.fillRect(72, 70, 38, 500);

    /* 顶部与底部的暗边，让 HUD 更清楚 */
    var topG = g.createLinearGradient(0, 0, 0, 80);
    topG.addColorStop(0, 'rgba(24,34,16,.55)');
    topG.addColorStop(1, 'rgba(24,34,16,0)');
    g.fillStyle = topG;
    g.fillRect(0, 0, 960, 80);

    /* 夜色星点 */
    if (kind === 'night') {
      g.fillStyle = 'rgba(255,255,255,.7)';
      for (var s = 0; s < 40; s++) {
        var sx = (s * 137) % 900, sy = 20 + (s * 53) % 200;
        g.fillRect(sx, sy, 2, 2);
      }
    }

    /* 网格极淡分割线，帮助玩家判断落点 */
    g.strokeStyle = 'rgba(255,255,255,.10)';
    g.lineWidth = 1;
    for (var cc = 1; cc < 9; cc++) {
      g.beginPath(); g.moveTo(110 + cc * 80, 70); g.lineTo(110 + cc * 80, 570); g.stroke();
    }
    for (var rr = 1; rr < 5; rr++) {
      g.beginPath(); g.moveTo(110, 70 + rr * 100); g.lineTo(830, 70 + rr * 100); g.stroke();
    }

    return c;
  }

  PVZ.getBG = function (kind) {
    if (!bgCache[kind]) bgCache[kind] = buildBG(kind);
    return bgCache[kind];
  };

  PVZ.drawBG = function (ctx, kind) {
    var c = PVZ.getBG(kind);
    ctx.drawImage(c, 0, 0, 960, 600);
  };
})();
