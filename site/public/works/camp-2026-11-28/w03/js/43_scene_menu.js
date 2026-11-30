/* ============================================================
 * 43_scene_menu.js —— 主菜单 / 选关 / 结算
 * ============================================================ */
(function () {
  var UI = PVZ.ui;
  var M = PVZ.M;

  /* ============================================================
   * 主菜单
   * ============================================================ */
  PVZ.SCENES.menu = function () {
    var sc = { t: 0, els: [] };

    sc.enter = function () {
      var wrap = UI.el('div', 'title-wrap');

      var title = UI.el('div', 'game-title');
      title.appendChild(UI.el('div', 'title-line', '植物大战僵尸'));
      title.appendChild(UI.el('div', 'title-sub', '融 合 版'));
      wrap.appendChild(title);

      var btns = UI.el('div', 'menu-btns');

      /* 有没打完的一局：标题下面单独一个大按钮，一眼就能看见 */
      var rs = PVZ.resumable();
      if (rs) {
        var rw = UI.el('div', 'resume-wrap');
        var rb = UI.el('button', 'menu-btn resume');
        var lvTxt = rs.level.endless
          ? '无尽模式'
          : '第 ' + rs.level.id + ' 关 · ' + rs.level.name;
        rb.innerHTML = '继 续　' + lvTxt + '<i class="rt">' + PVZ.fmtTime(rs.snap.t) + '</i>';
        rb.onclick = function () {
          PVZ.sfx.play('click');
          PVZ.scene.go('battle', { level: rs.level, snapshot: rs.snap });
        };
        rw.appendChild(rb);
        wrap.appendChild(rw);
      }

      var b1 = UI.el('button', 'menu-btn', '开 始 游 戏');
      b1.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('levels'); };
      btns.appendChild(b1);

      var b2 = UI.el('button', 'menu-btn alt', '融 合 图 鉴');
      b2.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('codex'); };
      btns.appendChild(b2);

      var b3 = UI.el('button', 'menu-btn alt', '音 效 ' + (PVZ.store.data.settings.sfx ? '开' : '关'));
      b3.onclick = function () {
        var v = !PVZ.store.data.settings.sfx;
        PVZ.store.data.settings.sfx = v;
        PVZ.store.touch();
        PVZ.sfx.setEnabled(v);
        b3.textContent = '音 效 ' + (v ? '开' : '关');
        PVZ.sfx.play('click');
      };
      btns.appendChild(b3);

      wrap.appendChild(btns);

      var tip = UI.el('div', 'tip', '拖拽卡片种下植物 · 拖到已有植物上即可融合 · 僵尸也会融合');
      wrap.appendChild(tip);

      UI.add(wrap);
      sc.el = wrap;
    };

    sc.update = function (dt) { sc.t += dt; };

    sc.render = function (a, ctx) {
      var t = PVZ.time;
      PVZ.drawBG(ctx, 'day');

      /* 装饰：站后排，避开中间的按钮区 */
      var gy3 = PVZ.grid.groundY(3);
      var gy4 = PVZ.grid.groundY(4);

      ctx.save();
      ctx.translate(148, gy3);
      PVZ.drawPlant(ctx, PVZ.PLANTS.sunflower, t, 0.2, 'full', { hp: 1 });
      ctx.restore();

      ctx.save();
      ctx.translate(226, gy3);
      PVZ.drawPlant(ctx, PVZ.PLANTS.peashooter, t, 0.6, 'full', { hp: 1 });
      ctx.restore();

      /* 融合体当门面 */
      var fuseDef = PVZ.PLANTS['sunpea'] || PVZ.PLANTS.sunflower;
      ctx.save();
      ctx.translate(304, gy3);
      PVZ.drawPlant(ctx, fuseDef, t, 0.8, 'full', { hp: 1 });
      ctx.restore();

      ctx.save();
      ctx.translate(882, gy3);
      PVZ.drawPlant(ctx, PVZ.PLANTS.wallnut, t, 0.35, 'full', { hp: 1 });
      ctx.restore();

      ctx.save();
      ctx.translate(806, gy3);
      PVZ.drawZombie(ctx, PVZ.ZOMBIES.conehead, t, 0.5, 'full', { phase: (t * 0.4) % 1, state: 'walk' });
      ctx.restore();

      ctx.save();
      ctx.translate(724, gy4);
      PVZ.drawZombie(ctx, PVZ.ZOMBIES.mutant, t, 0.7, 'full', { phase: (t * 0.45) % 1, state: 'walk' });
      ctx.restore();

      /* 顶部压暗，让标题更清楚 */
      ctx.save();
      ctx.fillStyle = 'rgba(18,30,12,.42)';
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    };

    sc.exit = function () {};
    return sc;
  };

  /* ============================================================
   * 选关
   * ============================================================ */
  PVZ.SCENES.levels = function () {
    var sc = {};

    sc.enter = function () {
      var p = UI.panel({
        title: '选择关卡',
        sub: '已获得星星：' + PVZ.store.totalStars() + ' / ' + (PVZ.LEVELS.length * 3),
        width: 600,
        maxHeight: 560
      });

      var grid = UI.el('div', 'level-grid');
      var rs = PVZ.resumable();
      for (var i = 0; i < PVZ.LEVELS.length; i++) {
        (function (lv) {
          var unlocked = PVZ.store.isUnlocked(lv.id);
          var card = UI.el('button', 'level-card' + (lv.boss ? ' boss' : '') + (lv.endless ? ' endless' : '') + (unlocked ? '' : ' locked'));
          card.appendChild(UI.el('div', 'num', lv.endless ? '∞' : String(lv.id)));
          card.appendChild(UI.el('div', 'nm', lv.endless ? '无尽' : lv.name.split('·')[1] || lv.name));
          /* 这一关有没打完的进度，角上打个「续」 */
          if (rs && rs.level.id === lv.id) {
            card.appendChild(UI.el('i', 'resume-mark', '续'));
          }

          var stars = PVZ.store.stars(lv.id);
          var sEl = UI.el('div', 'stars');
          if (!lv.endless) {
            var s = '';
            for (var k = 0; k < 3; k++) s += (k < stars ? '★' : '☆');
            sEl.textContent = s;
          } else {
            sEl.textContent = PVZ.store.data.best.endless ? ('最高 ' + PVZ.store.data.best.endless + ' 波') : '';
          }
          card.appendChild(sEl);

          card.onclick = function () {
            if (!unlocked) {
              PVZ.sfx.play('click');
              return;
            }
            PVZ.sfx.play('click');
            PVZ.scene.go('battle', { level: lv });
          };
          grid.appendChild(card);
        })(PVZ.LEVELS[i]);
      }
      p.body.appendChild(grid);

      var row = UI.el('div', 'row');
      if (rs) {
        var rc = UI.el('button', 'btn', '继续上次（' +
          (rs.level.endless ? '无尽' : '第 ' + rs.level.id + ' 关') +
          ' ' + PVZ.fmtTime(rs.snap.t) + '）');
        rc.onclick = function () {
          PVZ.sfx.play('click');
          PVZ.scene.go('battle', { level: rs.level, snapshot: rs.snap });
        };
        row.appendChild(rc);
      }
      var back = UI.el('button', 'btn ghost', '返回');
      back.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('menu'); };
      row.appendChild(back);
      var codex = UI.el('button', 'btn ghost', '融合图鉴');
      codex.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('codex'); };
      row.appendChild(codex);
      p.box.appendChild(row);

      sc.panel = p;
    };

    sc.update = function () {};
    sc.render = function (a, ctx) {
      PVZ.drawBG(ctx, 'day');
      ctx.save();
      ctx.fillStyle = 'rgba(18,26,12,.35)';
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    };
    sc.onKey = function (k) { if (k === 'Escape') PVZ.scene.go('menu'); };
    sc.exit = function () {};
    return sc;
  };

  /* ============================================================
   * 结算
   * ============================================================ */
  PVZ.SCENES.result = function () {
    var sc = {};

    sc.enter = function (payload) {
      var win = payload.win;
      var lv = payload.level;
      var b = payload.battle;

      var p = UI.panel({
        title: win ? (lv.endless ? '守住了 ' + payload.wave + ' 波' : '关卡通过') : '防线失守',
        sub: lv.name,
        width: 460
      });

      if (win && !lv.endless) {
        var st = UI.el('div', 'result-stars');
        for (var i = 0; i < 3; i++) {
          st.appendChild(UI.el('span', payload.stars > i ? '' : 'off', '★'));
        }
        p.body.appendChild(st);
      }

      var lines = [
        ['击杀僵尸', payload.kills],
        ['成功融合', payload.fusions + ' 次'],
        ['剩余阳光', Math.floor(payload.sun)],
        ['剩余割草机', win ? countCarts(b) + ' / 5' : '—']
      ];
      if (lv.endless) lines.unshift(['到达波次', payload.wave]);

      for (var j = 0; j < lines.length; j++) {
        var row = UI.el('div', 'stat-line');
        row.appendChild(UI.el('span', null, lines[j][0]));
        row.appendChild(UI.el('b', null, String(lines[j][1])));
        p.body.appendChild(row);
      }

      if (win && lv.endless) {
        PVZ.store.setBest('endless', payload.wave);
        PVZ.store.save();
      }

      var rowBtn = UI.el('div', 'row');

      if (win && !lv.endless && lv.id < PVZ.LEVELS.length) {
        var next = UI.el('button', 'btn', '下一关');
        next.onclick = function () {
          PVZ.sfx.play('click');
          PVZ.scene.go('battle', { level: PVZ.LEVELS[lv.id] });
        };
        rowBtn.appendChild(next);
      }

      var again = UI.el('button', 'btn ghost', '再来一局');
      again.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('battle', { level: lv }); };
      rowBtn.appendChild(again);

      var back = UI.el('button', 'btn ghost', '选关');
      back.onclick = function () { PVZ.sfx.play('click'); PVZ.scene.go('levels'); };
      rowBtn.appendChild(back);

      p.box.appendChild(rowBtn);
      sc.panel = p;
    };

    function countCarts(b) {
      if (!b) return 0;
      var n = 0;
      for (var i = 0; i < b.carts.length; i++) if (!b.carts[i].used && !b.carts[i].active) n++;
      return n;
    }

    sc.update = function () {};
    sc.render = function (a, ctx) {
      PVZ.drawBG(ctx, 'day');
      ctx.save();
      ctx.fillStyle = 'rgba(18,26,12,.45)';
      ctx.fillRect(0, 0, PVZ.W, PVZ.H);
      ctx.restore();
    };
    sc.exit = function () {};
    return sc;
  };
})();
