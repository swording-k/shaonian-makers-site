/* ============================================================
 * 90_main.js —— 启动与主循环
 * 固定步长 1/60，渲染插值；2x 加速通过放大累加器实现，不改 STEP。
 * ============================================================ */
(function () {
  var STEP = 1 / 60;
  var MAX_STEPS = 5;
  var acc = 0, last = 0;
  var fpsAcc = 0, fpsN = 0;
  PVZ.fps = 60;
  PVZ.dt = 0;

  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min((vw - 20) / PVZ.W, (vh - 20) / PVZ.H);
    if (s > 1.35) s = 1.35;
    if (s < 0.28) s = 0.28;
    PVZ.stage.style.transform = 'scale(' + s.toFixed(4) + ')';
    PVZ.stageScale = s;
    PVZ.input.refreshBounds();
  }
  PVZ.resize = resize;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    var raw = (now - last) / 1000;
    last = now;
    if (raw > 0.25) raw = 0.25;      // 切标签页回来不炸

    PVZ.time += raw;
    PVZ.dt = raw;
    PVZ.frame++;

    fpsAcc += raw; fpsN++;
    if (fpsAcc >= 0.5) {
      PVZ.fps = Math.round(fpsN / fpsAcc);
      fpsAcc = 0; fpsN = 0;
      if (PVZ.debug && PVZ.debug.on) PVZ.debug.refresh();
    }

    /* 逻辑：暂停由场景内部判断（菜单照样要动） */
    acc += raw * PVZ.speed;
    var n = 0;
    while (acc >= STEP && n < MAX_STEPS) {
      PVZ.scene.update(STEP);
      acc -= STEP;
      n++;
    }
    if (n === MAX_STEPS) acc = 0;    // 追不上就丢弃，防死亡螺旋

    /* 渲染 */
    var ctx = PVZ.ctx;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, PVZ.W, PVZ.H);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    PVZ.scene.render(acc / STEP, ctx);
  }

  function boot() {
    PVZ.canvas = document.getElementById('gameCanvas');
    PVZ.ctx = PVZ.canvas.getContext('2d', { alpha: false });
    PVZ.stage = document.getElementById('stage');
    PVZ.uiLayer = document.getElementById('uiLayer');
    PVZ.ui.init(PVZ.uiLayer);

    PVZ.store.load();
    PVZ.sfx.setEnabled(PVZ.store.data.settings.sfx !== false);

    PVZ.input.init(PVZ.canvas);
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

    document.addEventListener('visibilitychange', function () {
      var c = PVZ.scene.cur;
      if (document.hidden && c && c.onAutoPause) c.onAutoPause();
    });

    /* 关页面/刷新/手机切后台：最后再抢存一次。
     * 两个事件都要挂上：pagehide 在移动端更可靠，beforeunload 在桌面更早。 */
    function flushSave() {
      var c = PVZ.scene.cur;
      if (c && c.saveSnapshot) c.saveSnapshot();
    }
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);

    window.addEventListener('keydown', function (e) {
      var c = PVZ.scene.cur;
      if (e.key === 'Escape') {
        if (c && c.onKey) c.onKey(e.key, e);
      } else if (e.key === ' ') {
        if (c && c.onKey) c.onKey(e.key, e);
        e.preventDefault();
      } else if (e.key === 'F2') {
        PVZ.DEBUG = !PVZ.DEBUG;
        if (PVZ.debug) PVZ.debug.toggle(PVZ.DEBUG);
      }
    });

    PVZ.scene.set('menu');
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 0);
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }
})();
