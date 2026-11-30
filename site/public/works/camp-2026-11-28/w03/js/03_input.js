/* ============================================================
 * 03_input.js —— 指针抽象
 * 鼠标/触控统一走 Pointer Events：
 *   - 6px 位移阈值区分「点击」与「拖拽」（触控必需）
 *   - pointercancel 必须当作 up 处理，否则拖拽幽灵会永久卡在手上
 *   - setPointerCapture 保证手指滑出画布也能收到 up
 * ============================================================ */
(function () {
  var I = PVZ.input = {
    x: 0, y: 0,
    down: false,
    pid: null,          // 当前活跃 pointerId
    sx: 0, sy: 0,       // 按下点
    moved: false,
    bounds: null
  };

  I.toLogic = function (e) {
    var r = I.bounds || PVZ.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * PVZ.W,
      y: (e.clientY - r.top) / r.height * PVZ.H,
      id: e.pointerId
    };
  };

  I.refreshBounds = function () {
    if (PVZ.canvas) I.bounds = PVZ.canvas.getBoundingClientRect();
  };

  I.init = function (canvas) {
    I.bounds = canvas.getBoundingClientRect();

    canvas.addEventListener('pointerdown', function (e) {
      if (I.pid !== null) return;
      e.preventDefault();
      I.pid = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      I.bounds = canvas.getBoundingClientRect();
      var p = I.toLogic(e);
      I.down = true;
      I.sx = p.x; I.sy = p.y;
      I.moved = false;
      I.x = p.x; I.y = p.y;
      PVZ.sfx && PVZ.sfx.unlock();
      forward('down', p, e);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerId !== I.pid) return;
      var p = I.toLogic(e);
      I.x = p.x; I.y = p.y;
      if (!I.moved && (Math.abs(p.x - I.sx) > 6 || Math.abs(p.y - I.sy) > 6)) I.moved = true;
      forward('move', p, e);
    });

    function up(e) {
      if (e.pointerId !== I.pid) return;
      var p = I.toLogic(e);
      I.pid = null;
      I.down = false;
      forward('up', p, e);
      I.moved = false;
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function (e) {
      if (e.pointerId === I.pid && !I.down) I.pid = null;
    });

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    window.addEventListener('resize', I.refreshBounds);
    window.addEventListener('scroll', I.refreshBounds, true);
  };

  function forward(kind, p, e) {
    var c = PVZ.scene && PVZ.scene.cur;
    if (c && c.onPointer) c.onPointer(kind, p, e);
  }

  /* 屏幕坐标 -> 逻辑坐标（给 DOM 侧的拖拽用） */
  I.fromClient = function (cx, cy) {
    var r = I.bounds || PVZ.canvas.getBoundingClientRect();
    return {
      x: (cx - r.left) / r.width * PVZ.W,
      y: (cy - r.top) / r.height * PVZ.H
    };
  };

  /* 设置鼠标指针样式 */
  I.cursor = function (c) {
    if (PVZ.canvas && PVZ.canvas.style.cursor !== c) PVZ.canvas.style.cursor = c;
  };
})();
