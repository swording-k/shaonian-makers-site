/* ============================================================
 * 44_scene_codex.js —— 融合图鉴
 * 显式配方（36 个：1 个组装件 + 20 个一阶 + 12 个二阶 + 3 个顶点）
 * + 玩家自己发现的通用融合 都会出现在这里。
 * 未解锁的显示为 ??? 剪影，给"再试一次"的动力。
 * ============================================================ */
(function () {
  var UI = PVZ.ui;
  var ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];

  function collectList() {
    var list = [];
    var seen = {};
    var id, d;
    for (id in PVZ.PLANTS) {
      if (!PVZ.PLANTS.hasOwnProperty(id)) continue;
      d = PVZ.PLANTS[id];
      /* 组装件（双发射手）也有 from，但它是 0 级卡牌，也要收进来 */
      if (d.from) { list.push(d); seen[id] = 1; }
    }
    /* 玩家发现过的通用融合：重放确定性生成，重启后也能显示 */
    var codex = PVZ.store.data.codex;
    for (var i = 0; i < codex.length; i++) {
      id = codex[i];
      if (seen[id]) continue;
      if (id.indexOf('gen:') !== 0) continue;
      d = PVZ.plantById(id);
      if (d && !seen[d.id]) { list.push(d); seen[d.id] = 1; }
    }
    list.sort(function (a, b) {
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.name < b.name ? -1 : 1;
    });
    return list;
  }

  PVZ.SCENES.codex = function () {
    var sc = {};

    sc.enter = function () {
      var list = collectList();
      var unlocked = 0;
      for (var i = 0; i < list.length; i++) if (PVZ.store.hasCodex(list[i].id)) unlocked++;

      var p = UI.panel({
        title: '融合图鉴',
        sub: '已发现 ' + unlocked + ' / ' + list.length +
          '　·　把植物拖到另一株植物上即可尝试融合，未记录的组合会产生意外物种',
        width: 640,
        maxHeight: 566,
        bodyClass: 'panel-body'
      });

      var grid = UI.el('div', 'codex-grid');
      var detail = UI.el('div', 'sub');
      detail.style.marginTop = '8px';
      detail.style.minHeight = '34px';
      detail.textContent = '点击卡片查看详情';

      for (var k = 0; k < list.length; k++) {
        (function (def) {
          var has = PVZ.store.hasCodex(def.id);
          var item = UI.el('div', 'codex-item' + (has ? '' : ' locked'));
          var thumb = PVZ.plantThumb(def, 46, 42, 'icon');
          item.appendChild(thumb);
          item.appendChild(UI.el('div', 'nm', has ? def.name : '？？？'));
          if (has && def.tier > 1) {
            item.appendChild(UI.el('div', 'tier', ROMAN[Math.min(3, def.tier)]));
          }
          item.onclick = function () {
            PVZ.sfx.play('click');
            if (!has) {
              detail.innerHTML = '<b>？？？</b>　尚未发现。试试把两只不同的植物叠在一起。';
              return;
            }
            var fromA = PVZ.PLANTS[def.from[0]];
            var fromB = PVZ.PLANTS[def.from[1]];
            var src = (fromA ? fromA.name : '?') + ' + ' + (fromB ? fromB.name : '?');
            var extra = '';
            if (def.atk) {
              if (def.atk.dmg) extra += '伤害 ' + def.atk.dmg + '　';
              if (def.atk.dps) extra += '每秒 ' + def.atk.dps + '　';
              if (def.atk.interval) extra += '间隔 ' + def.atk.interval + 's　';
              if (def.atk.shots) extra += '连发 ' + def.atk.shots + '　';
              if (def.atk.burst) extra += '每 ' + def.atk.burst.every + 's 散射 ' + def.atk.burst.shots + ' 发　';
            }
            /* 0 级（组装件）不写「（级）」，否则会出现"（）" */
            var tierTxt = def.tier > 0 ? '（' + ROMAN[Math.min(3, def.tier)] + '级）' : '（组装）';
            detail.innerHTML = '<b>' + def.name + '</b>' + tierTxt + '　' +
              '配方：' + src + '　·　生命 ' + def.hp + '　' + extra + '<br>' + def.codex;
          };
          grid.appendChild(item);
        })(list[k]);
      }

      p.body.appendChild(grid);
      p.body.appendChild(detail);

      var row = UI.el('div', 'row');
      var back = UI.el('button', 'btn ghost', '返回');
      back.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('menu'); };
      row.appendChild(back);
      var lv = UI.el('button', 'btn', '去关卡');
      lv.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('levels'); };
      row.appendChild(lv);
      p.box.appendChild(row);

      sc.panel = p;
    };

    sc.update = function () {};
    sc.render = function (a, ctx) {
      PVZ.drawBG(ctx, 'yard');
      ctx.save();
      ctx.fillStyle = 'rgba(18,26,12,.45)';
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    };
    sc.onKey = function (k) { if (k === 'Escape') PVZ.scene.go('menu'); };
    sc.exit = function () {};
    return sc;
  };
})();
