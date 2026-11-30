/* ============================================================
 * 02_pool.js —— 固定容量对象池
 * 容量固定，超出时「拒绝分配」而不是扩容：这样帧率不会因为
 * 某次大规模爆炸而突然雪崩。
 * ============================================================ */
(function () {
  PVZ.makePool = function (Ctor, n) {
    var items = new Array(n);
    var free = new Array(n);
    for (var i = 0; i < n; i++) {
      items[i] = new Ctor();
      items[i]._i = i;
      items[i].alive = false;
      free[i] = n - 1 - i;
    }
    return {
      items: items,
      free: free,
      cap: n,
      live: 0,

      alloc: function () {
        if (!free.length) return null;
        var o = items[free.pop()];
        o.alive = true;
        this.live++;
        return o;
      },

      release: function (o) {
        if (!o || !o.alive) return;
        o.alive = false;
        this.live--;
        free.push(o._i);
      },

      /* 遍历活跃对象：倒序，便于安全删除 */
      each: function (fn) {
        var it = this.items;
        for (var i = 0; i < it.length; i++) {
          if (it[i].alive) fn(it[i], i);
        }
      },

      reset: function () {
        free.length = 0;
        for (var i = n - 1; i >= 0; i--) {
          items[i].alive = false;
          free.push(i);
        }
        this.live = 0;
      }
    };
  };

  /* 数组「交换删除」，避免 splice 引起的 O(n) 搬移与 GC 压力 */
  PVZ.swapRemove = function (arr, i) {
    var last = arr.length - 1;
    if (i !== last) arr[i] = arr[last];
    arr.pop();
  };
})();
