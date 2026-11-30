/* ============================================================
 * 22_art_fusion.js —— 融合体组合渲染器
 * ------------------------------------------------------------
 * 固定 6 层，顺序不可变：
 *   1. bgOverlay（身体后面的特征：花瓣、光环）
 *   2. base 身体（用混合后的 palette）
 *   3. fgOverlay（身体前面的特征：冰晶、火焰、护甲片）
 *   4. decals（通用贴花）
 *   5. base 的脸 —— 永远最后画，保证「同一张脸」的可读性
 *   6. 状态特效（由 30_entities 追加）
 * 只为 22 个基础造型写绘制代码，融合体靠组合产生。
 * ============================================================ */
(function () {
  var ART = PVZ.ART_PLANTS;
  var warned = {};

  /* 色调混合：main/dark/accent 一起混，明暗关系才不会崩 */
  function blendPal(a, b, t) {
    var out = {};
    for (var k in a) if (a.hasOwnProperty(k)) out[k] = a[k];
    if (!b || !t) return out;
    for (var k2 in b) {
      if (!b.hasOwnProperty(k2)) continue;
      var va = out[k2], vb = b[k2];
      if (typeof va === 'string' && typeof vb === 'string' &&
          va.charAt(0) === '#' && vb.charAt(0) === '#') {
        out[k2] = PVZ.M.mixHex(va, vb, t);
      }
    }
    return out;
  }
  PVZ.blendPal = blendPal;

  var FALLBACK = { main: '#c060c0', dark: '#7a2f7a', accent: '#e79ae7', ink: '#2b2118' };

  PVZ.plantPalette = function (def) {
    var spec = def.artSpec;
    if (!spec) {
      var a = ART[def.art];
      return a ? a.palette : FALLBACK;
    }
    var base = ART[spec.base];
    if (!base) return FALLBACK;
    var pal = blendPal(base.palette, null, 0);
    var ov = spec.overlays || [];
    for (var i = 0; i < ov.length; i++) {
      var oa = ART[ov[i].art];
      if (!oa) continue;
      var w = (spec.blend == null ? 0.45 : spec.blend) * (i === 0 ? 1 : 0.6);
      pal = blendPal(pal, oa.palette, w);
    }
    return pal;
  };

  var DECAL_ANCHOR = { star: 'head', sun: 'head', ice: 'top', flame: 'top', armor: 'back', thorn: 'base' };
  var DECAL_BEHIND = { star: 1, sun: 1 };

  function anchorOf(art, name) {
    var a = art.anchors && art.anchors[name];
    if (!a) a = (art.anchors && art.anchors.head) || [0, -40];
    return a;
  }

  function drawOverlay(ctx, base, o, pal, t, seed, lod) {
    var oa = ART[o.art];
    if (!oa || !oa.parts || !oa.parts[o.part]) return;
    var p = anchorOf(base, o.anchor);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(o.rot || 0);
    var s = o.scale == null ? 1 : o.scale;
    ctx.scale(s, s);
    oa.parts[o.part](ctx, pal, t, seed, lod, 1);
    ctx.restore();
  }

  function drawDecal(ctx, base, kind, pal, t, seed, lod) {
    var p = anchorOf(base, DECAL_ANCHOR[kind] || 'head');
    PVZ.P.decal(ctx, kind, pal, t, seed, p[0], p[1], 1);
  }

  function drawMissing(ctx, def) {
    if (!warned[def.id]) {
      warned[def.id] = 1;
      PVZ.warn('缺少造型: ' + def.id + ' (art=' + def.art + ')');
    }
    PVZ.P.rrect(ctx, -20, -52, 40, 52, 6, '#d84fd8', '#6a106a');
  }

  /* ---------------- 主入口 ---------------- */
  PVZ.drawPlant = function (ctx, def, t, seed, lod, st) {
    lod = lod || 'full';
    seed = seed || 0;
    st = st || {};

    var spec = def.artSpec;
    if (!spec) {
      var art = ART[def.art];
      if (!art) { drawMissing(ctx, def); return; }
      art.drawBody(ctx, art.palette, t, seed, lod, st);
      art.drawFace(ctx, art.palette, t, seed, lod, st);
      return;
    }

    var base = ART[spec.base];
    if (!base) { drawMissing(ctx, def); return; }
    var pal = PVZ.plantPalette(def);
    var ov = spec.overlays || [];
    var decals = spec.decals || [];
    var i;

    ctx.save();
    /* 1. 背后特征 + 背后贴花 */
    for (i = 0; i < ov.length; i++) if (ov[i].slot !== 'fg') drawOverlay(ctx, base, ov[i], pal, t, seed, lod);
    for (i = 0; i < decals.length; i++) if (DECAL_BEHIND[decals[i]]) drawDecal(ctx, base, decals[i], pal, t, seed, lod);

    /* 2. 身体 */
    base.drawBody(ctx, pal, t, seed, lod, st);

    /* 3. 前方特征 + 前方贴花 */
    for (i = 0; i < ov.length; i++) if (ov[i].slot === 'fg') drawOverlay(ctx, base, ov[i], pal, t, seed, lod);
    for (i = 0; i < decals.length; i++) if (!DECAL_BEHIND[decals[i]]) drawDecal(ctx, base, decals[i], pal, t, seed, lod);

    /* 4. 脸（永远最后） */
    base.drawFace(ctx, pal, t, seed, lod, st);
    ctx.restore();
  };

  /* ---------------- 缩略图（卡片 / 图鉴） ---------------- */
  PVZ.plantThumb = function (def, w, h, lod) {
    var c = document.createElement('canvas');
    var dpr = 2;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineJoin = 'round';
    g.lineCap = 'round';

    var art = def.artSpec ? ART[def.artSpec.base] : ART[def.art];
    var hh = art ? art.h : 62;
    var scale = (h - 4) / hh;
    if (scale > 1) scale = 1;

    g.translate(w / 2, h - 3);
    g.scale(scale, scale);
    try {
      PVZ.drawPlant(g, def, 0.7, 0.34, lod || 'mid', { hp: 1, armed: true, busy: false });
    } catch (e) {
      g.fillStyle = '#d84fd8';
      g.fillRect(-10, -20, 20, 20);
    }
    return c;
  };

  /* 在指定 ctx 里画一个缩放到 size 宽的单位（用于图鉴/结算） */
  PVZ.drawPlantScaled = function (ctx, def, x, y, w, h, t, seed, lod, st) {
    var art = def.artSpec ? ART[def.artSpec.base] : ART[def.art];
    var hh = art ? art.h : 62;
    var s = Math.min(w / 60, h / hh);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    PVZ.drawPlant(ctx, def, t, seed, lod, st);
    ctx.restore();
  };
})();
