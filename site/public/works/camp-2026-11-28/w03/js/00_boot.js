/* ============================================================
 * 00_boot.js —— 全局命名空间与常量
 * ------------------------------------------------------------
 * 三条硬性约束（违反会导致 file:// 下白屏 / 严重掉帧）：
 *   1. 不使用 ES module / fetch / Web Worker —— file:// 下会被 CORS 拦死。
 *      所有数据必须是 .js 里的对象字面量，用普通 <script src> 按序加载。
 *   2. 渲染循环里禁止 ctx.shadowBlur，禁止每帧 createLinearGradient。
 *      卡通风格用「纯色块 + 半透明叠加椭圆」代替。
 *   3. 造型函数里禁止写死颜色，一律使用 palette 参数，
 *      否则融合体的色调混合会失效（一半新色一半旧色，非常丑）。
 *
 * 坐标系：逻辑画布 960×600，一切 HUD 与绘制都用这套坐标，
 *        由 #stage 的 CSS transform 统一缩放，逻辑代码永不感知 DPR。
 * ============================================================ */
window.PVZ = {
  W: 960,
  H: 600,

  /* 5 行 9 列，格子 80×100，左上角 (110,70) */
  GRID: { cols: 9, rows: 5, x: 110, y: 70, cw: 80, ch: 100 },

  /* 统一的卡通描边参数：深棕黑而非纯黑，圆头圆角 */
  STYLE: {
    lw: 3,
    lwSmall: 2,
    ink: '#2b2118',
    shadow: 'rgba(24,18,12,0.16)',
    hi: 0.26
  },

  /* 注册表（数据层只存字符串 id，渲染层反查） */
  PLANTS: {},
  ZOMBIES: {},
  RECIPES: {},   // 'a|b' -> 融合植物 id
  ZRECIPES: {},  // 'a|b' -> 融合僵尸 id
  LEVELS: [],

  ART_PLANTS: {},
  ART_ZOMBIES: {},
  ART_FX: {},

  SCENES: {},

  /* 全局状态 */
  paused: false,
  speed: 1,
  time: 0,
  frame: 0,
  DEBUG: false,

  /* 运行时引用，由 90_main 注入 */
  canvas: null,
  ctx: null,
  ui: null,
  stage: null
};

PVZ.log = function () {
  if (window.console) console.log.apply(console, arguments);
};

PVZ.warn = function (msg) {
  if (window.console) console.warn('[PVZ] ' + msg);
};
