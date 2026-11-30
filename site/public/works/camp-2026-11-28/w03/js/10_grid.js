/* ============================================================
 * 10_grid.js —— 网格坐标换算
 * 全部以「脚底中心」为锚点，(0,0) 位于该格地面中点。
 * ============================================================ */
(function () {
  var G = PVZ.GRID;

  var grid = PVZ.grid = {
    cellX: function (c) { return G.x + c * G.cw + G.cw / 2; },
    groundY: function (r) { return G.y + r * G.ch + G.ch * 0.82; },
    centerY: function (r) { return G.y + r * G.ch + G.ch / 2; },
    idx: function (c, r) { return r * G.cols + c; },

    /* 像素 -> 格子，越界返回 null */
    pxToCell: function (x, y) {
      var c = Math.floor((x - G.x) / G.cw);
      var r = Math.floor((y - G.y) / G.ch);
      if (c < 0 || c >= G.cols || r < 0 || r >= G.rows) return null;
      return { c: c, r: r };
    },

    /* 僵尸 x 所在的列（可能为 -1 表示已在房子前） */
    colOf: function (x) {
      return Math.floor((x - G.x) / G.cw);
    },

    inBoard: function (x, y) {
      return x >= G.x && x <= G.x + G.cols * G.cw &&
             y >= G.y && y <= G.y + G.rows * G.ch;
    },

    /* 该格中心是否在给定矩形内 */
    cellOfPoint: function (p) { return this.pxToCell(p.x, p.y); }
  };
})();
