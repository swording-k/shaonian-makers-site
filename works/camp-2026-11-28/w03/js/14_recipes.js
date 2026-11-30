/* ============================================================
 * 14_recipes.js —— 融合配方表与判定
 * ------------------------------------------------------------
 * key 归一化是唯一真相：a|b 与 b|a 视为同一组合。
 * 显式配方从各融合植物定义里的 from:[a,b] 自动生成，
 * 避免手写顺序出错，也避免同一组合被两条配方覆盖。
 * ============================================================ */
(function () {
  /* ---------------- 唯一归一化函数 ---------------- */
  PVZ.rkey = function (a, b) {
    if (!a || !b) return '';
    return a < b ? a + '|' + b : b + '|' + a;
  };

  /* ---------------- 从 from 字段构建显式表 ---------------- */
  var dup = [];
  for (var id in PVZ.PLANTS) {
    if (!PVZ.PLANTS.hasOwnProperty(id)) continue;
    var p = PVZ.PLANTS[id];
    if (!p.from || p.from.length !== 2) continue;
    var k = PVZ.rkey(p.from[0], p.from[1]);
    if (PVZ.RECIPES[k]) dup.push(k + ' -> ' + PVZ.RECIPES[k] + ' / ' + id);
    PVZ.RECIPES[k] = id;
  }

  /* ---------------- 启动期自检 ---------------- */
  (function validate() {
    var errs = [];
    if (dup.length) errs.push('配方重复: ' + dup.join(', '));

    for (var k in PVZ.RECIPES) {
      if (!PVZ.RECIPES.hasOwnProperty(k)) continue;
      var target = PVZ.PLANTS[PVZ.RECIPES[k]];
      var ab = k.split('|');
      var A = PVZ.PLANTS[ab[0]], B = PVZ.PLANTS[ab[1]];
      if (!target) { errs.push('配方产物不存在: ' + k); continue; }
      if (!A || !B) { errs.push('配方素材不存在: ' + k); continue; }
      /* 组装件（例如两张豌豆射手 -> 双发射手）是同等级的拼装，
       * 不参与等级递进，单独放行。 */
      if (!target.assemble && target.tier <= Math.max(A.tier, B.tier)) {
        errs.push('产物等级不高于素材: ' + k + ' (' + target.tier + ')');
      }
      if (target.tier > 3) errs.push('产物等级超过 3: ' + k);
    }
    if (errs.length && window.console) {
      console.error('[PVZ] 配方表校验失败:\n' + errs.join('\n'));
    }
  })();

  /* ---------------- 融合判定 ---------------- */
  PVZ.MAX_TIER = 3;

  PVZ.canFuseTier = function (a, b) {
    return Math.max(a.tier, b.tier) + 1 <= PVZ.MAX_TIER;
  };

  /* 返回融合产物定义，或 null（不可融合） */
  PVZ.resolveFusion = function (a, b) {
    if (!a || !b) return null;
    if (!PVZ.canFuseTier(a, b)) return null;
    var key = PVZ.rkey(a.id, b.id);
    var id = PVZ.RECIPES[key];
    if (id && PVZ.PLANTS[id]) {
      var t = PVZ.PLANTS[id];
      /* 同种植物融合（坚果+坚果）也允许，但要求显式配方存在 */
      return t;
    }
    /* 无显式配方 -> 通用生成；同 id 允许（会得到「双生」版本） */
    return PVZ.genFusion(a, b);
  };

  /* 融合费用：tier1≈25  sun，tier2≈35，tier3≈45 */
  PVZ.fusionCost = function (out) {
    if (out.fusion && out.fusion.cost) return out.fusion.cost;
    return 20 + out.tier * 10;
  };

  /* 该组合是否存在确定配方（用于图鉴的"可发现"列表） */
  PVZ.hasRecipe = function (aId, bId) {
    return !!PVZ.RECIPES[PVZ.rkey(aId, bId)];
  };
})();
