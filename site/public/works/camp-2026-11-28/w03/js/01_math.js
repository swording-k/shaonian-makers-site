/* ============================================================
 * 01_math.js —— 数学与颜色工具
 * ============================================================ */
(function () {
  var M = PVZ.M = {};
  var TAU = M.TAU = Math.PI * 2;

  M.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  M.lerp = function (a, b, t) { return a + (b - a) * t; };
  M.inv = function (a, b, v) { return b === a ? 0 : (v - a) / (b - a); };
  M.sign = function (v) { return v < 0 ? -1 : 1; };
  M.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };

  M.easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  M.easeInCubic = function (t) { return t * t * t; };
  M.easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  M.easeOutBack = function (t) {
    var c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  M.easeOutElastic = function (t) {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
  };

  M.rand = function (a, b) { return a + Math.random() * (b - a); };
  M.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  M.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  M.chance = function (p) { return Math.random() < p; };

  /* 确定性哈希，用于给实体一个稳定的随机种子（同种植物呼吸相位不同） */
  M.hash01 = function (str) {
    var h = 2166136261;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 100003) / 100003;
  };

  /* 确定性随机数发生器（关卡无尽模式用，保证同种子同波次） */
  M.Rng = function (seed) {
    this.s = (seed >>> 0) || 1;
  };
  M.Rng.prototype.next = function () {
    // xorshift32
    var x = this.s;
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    this.s = x;
    return x / 4294967296;
  };
  M.Rng.prototype.range = function (a, b) { return a + this.next() * (b - a); };
  M.Rng.prototype.int = function (a, b) { return Math.floor(a + this.next() * (b - a + 1)); };
  M.Rng.prototype.pick = function (arr) { return arr[Math.floor(this.next() * arr.length)]; };

  /* ---------------- 颜色 ---------------- */
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgb2hex(r, g, b) {
    var s = '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1);
    return s;
  }
  M.hex2rgb = hex2rgb;
  M.rgb2hex = rgb2hex;

  /* 颜色插值：造型的 main/dark/accent 都要一起混，否则明暗关系会崩 */
  M.mixHex = function (a, b, t) {
    if (!a || !b) return a || b || '#888';
    if (a.charAt(0) !== '#' || b.charAt(0) !== '#') return t < 0.5 ? a : b;
    var A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
  };

  /* 变亮 / 变暗，用于高光与内阴影 */
  M.lighten = function (c, amt) { return M.mixHex(c, '#ffffff', amt); };
  M.darken = function (c, amt) { return M.mixHex(c, '#1a1208', amt); };

  M.alpha = function (c, a) {
    var C = hex2rgb(c);
    return 'rgba(' + C.r + ',' + C.g + ',' + C.b + ',' + a + ')';
  };

  /* '#rrggbb' -> 'rgba(r,g,b,a)' 缓存版（避免每帧拼字符串） */
  var alphaCache = {};
  M.a = function (c, a) {
    var k = c + '|' + a;
    var v = alphaCache[k];
    if (v) return v;
    v = M.alpha(c, a);
    if (Object.keys(alphaCache).length < 400) alphaCache[k] = v;
    return v;
  };
})();
