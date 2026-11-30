/* ============================================================
 * 15_leveldata.js —— 10 关 + 无尽模式
 * ------------------------------------------------------------
 * 用「时间轴事件流」而不是「波次数组」：
 * 能直接表达「第 30 秒两路同时来 + 触发融合风暴」这类组合，调参直观。
 *   { at, ev:'spawn', z, n, spread, lane }
 *   { at, ev:'flag' }            进度条旗帜 + 音效
 *   { at, ev:'storm', dur }      融合风暴
 *   { at, ev:'boss', z }
 *
 * 难度用「血量预算」校准，不是拍脑袋数僵尸：
 *   僵尸血量  普通 190 / 路障 560 / 铁桶 1290 / 铁门 1170
 *             橄榄球 1420 / 报纸 380 / 变异 250 / 巨人 3200
 *   levelHP / 时长 = 每秒要打掉的血量，这个值才真正决定难度。
 *
 * 实测（_dev/balance.js，一套会铺经济/压火力/埋雷/融合的 AI，每关 4~8 局）：
 *   1 关 1.9k/108s = 18 HP/s   100%
 *   2 关 2.8k/122s = 23 HP/s   100%
 *   3 关 4.3k/135s = 32 HP/s    75%
 *   4 关 5.0k/150s = 33 HP/s   100%
 *   5 关 5.9k/162s = 36 HP/s    50%
 *   6 关 7.2k/175s = 41 HP/s    50%
 *   7 关 12.9k/185s（含 Boss）  25%
 *   8 关 5.8k/195s = 30 HP/s    50%
 *   9 关 13.2k/205s（两个巨人）  0%
 *  10 关 13.9k/220s（含 Boss）   0%
 * 结论：纯"铺火力"打到 6 关就是极限，7 关之后必须用融合 + 樱桃炸弹 + 窝瓜，
 * 这正是设计意图。这个 AI 不会用铲子换位、不会集火 Boss，真人会明显更好。
 * 注意 4 局以内的胜率有 ±30% 的抖动（僵尸落哪条路是随机的），别照着单次结果调参。
 * ============================================================ */
(function () {
  function S(at, z, n, spread) {
    return { at: at, ev: 'spawn', z: z, n: n || 1, spread: spread == null ? 1.8 : spread };
  }
  function F(at) { return { at: at, ev: 'flag' }; }
  function ST(at, dur) { return { at: at, ev: 'storm', dur: dur || 12 }; }
  function B(at, z) { return { at: at, ev: 'boss', z: z }; }

  PVZ.LEVELS = [
    /* ---------------- 1 · 1.9k HP / 108s = 17 HP/s —— 教学 ---------------- */
    {
      id: 1, name: '前院·晴天', sub: '第一条防线',
      bg: 'day', sun: 175, cart: true, flags: 1,
      cards: ['sunflower', 'peashooter', 'wallnut'],
      hint: '先种向日葵攒阳光，再用豌豆射手清路。',
      timeline: [
        S(18, 'basic', 1), S(32, 'basic', 1),
        F(44), S(46, 'basic', 2, 3.0),
        S(62, 'basic', 1), S(76, 'conehead', 1),
        S(92, 'basic', 2, 2.8),
        { at: 108, ev: 'end' }
      ]
    },
    /* ---------------- 2 · 2.8k HP / 122s = 23 HP/s —— 路障初登场 ---------------- */
    {
      id: 2, name: '前院·路障来袭', sub: '便宜的赌注',
      bg: 'day', sun: 125, cart: true, flags: 2,
      cards: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'sunshroom'],
      hint: '土豆地雷埋在前排，但它要 14 秒才出土；阳光菇 25 阳光就能补产能。',
      timeline: [
        S(12, 'basic', 1), S(22, 'basic', 1), S(32, 'basic', 1),
        F(42), S(44, 'conehead', 1), S(56, 'basic', 2, 2.4),
        S(68, 'basic', 1), S(80, 'conehead', 1),
        F(90), S(92, 'basic', 2, 2.0), S(106, 'basic', 1),
        { at: 122, ev: 'end' }
      ]
    },
    /* ---------------- 3 · 4.5k HP / 135s = 33 HP/s —— 铁桶 + 寒冰 ---------------- */
    {
      id: 3, name: '黄昏·铁桶', sub: '寒冰的用武之地',
      bg: 'dusk', sun: 175, cart: true, flags: 2,
      cards: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'snowpea', 'cactus'],
      hint: '仙人掌的尖刺能穿透两只僵尸；寒冰只减速移动，不减速啃食。',
      timeline: [
        S(12, 'basic', 2, 2), S(22, 'conehead', 1), S(34, 'basic', 2, 2.2),
        F(44), S(46, 'buckethead', 1), S(58, 'conehead', 1), S(70, 'basic', 1),
        F(82), S(84, 'basic', 2, 2), S(96, 'basic', 2, 2),
        S(110, 'basic', 1),
        { at: 135, ev: 'end' }
      ]
    },
    /* ---------------- 4 · 4.9k HP / 150s = 33 HP/s —— 融合 + 变异体 ---------------- */
    {
      id: 4, name: '前院·融合初现', sub: '两只植物，一只新物种',
      bg: 'day', sun: 175, cart: true, flags: 2,
      cards: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'sunshroom', 'snowpea', 'cactus', 'cherrybomb'],
      hint: '把植物拖到另一株植物上就能融合。紫光僵尸也会互相融合。',
      fusion: true,
      timeline: [
        S(12, 'basic', 2, 2), S(22, 'conehead', 1), S(32, 'mutant', 1),
        F(42), S(44, 'basic', 2, 1.8), S(56, 'mutant', 1), S(68, 'buckethead', 1),
        F(80), S(82, 'conehead', 2, 1.8), S(96, 'basic', 2, 1.8),
        S(110, 'basic', 2, 1.6),
        { at: 150, ev: 'end' }
      ]
    },
    /* ---------------- 5 · 5.9k HP / 162s = 36 HP/s —— 报纸 + 多线 ---------------- */
    {
      id: 5, name: '后院·双线', sub: '火力密度',
      bg: 'yard', sun: 275, cart: true, flags: 2,
      cards: ['sunflower', 'peashooter', 'wallnut', 'sunshroom', 'cactus', 'snowpea', 'repeater', 'threepeater'],
      hint: '三线射手放在中间行，一次覆盖三条路。',
      fusion: true,
      timeline: [
        S(12, 'basic', 2, 2), S(22, 'newspaper', 1), S(34, 'conehead', 2, 2.2),
        F(44), S(46, 'buckethead', 1), S(58, 'basic', 2, 1.6), S(70, 'mutant', 1),
        F(82), S(84, 'newspaper', 2, 2.4), S(96, 'conehead', 1),
        S(110, 'basic', 2, 1.6), S(124, 'basic', 2, 1.4),
        { at: 162, ev: 'end' }
      ]
    },
    /* ---------------- 6 · 7.2k HP / 175s = 41 HP/s —— 橄榄球 / 铁门 / 火炬 ---------------- */
    {
      id: 6, name: '后院·火炬', sub: '点燃它们',
      bg: 'yard', sun: 275, cart: true, flags: 3,
      cards: ['sunflower', 'peashooter', 'wallnut', 'chomper', 'fumeflower', 'repeater', 'torchwood', 'snowpea'],
      hint: '大喷菇不用瞄准，慢慢磨；大嘴花一口一只但要嚼 13 秒；火炬树桩能点燃豌豆。',
      fusion: true,
      timeline: [
        S(12, 'conehead', 2, 2.4), S(24, 'football', 1), S(36, 'screendoor', 1),
        F(46), S(48, 'buckethead', 1), S(60, 'basic', 2, 1.5), S(72, 'mutant', 1),
        F(84), S(88, 'conehead', 1), S(100, 'basic', 2, 1.4), S(114, 'mutant', 1),
        F(126), S(128, 'basic', 2, 1.4),
        { at: 175, ev: 'end' }
      ]
    },
    /* ---------------- 7 · 8.1k + 卫士 / 185s —— 第一个 Boss ---------------- */
    {
      id: 7, name: '后院·融合卫士', sub: '第一个融合体',
      bg: 'dusk', sun: 300, cart: true, flags: 3,
      cards: ['sunflower', 'twinsun', 'peashooter', 'wallnut', 'repeater', 'torchwood', 'kernelpult', 'snowpea'],
      hint: 'Boss 会在 65% 和 32% 血时变身，留好爆发。',
      fusion: true, boss: true,
      timeline: [
        S(12, 'basic', 2, 2), S(22, 'conehead', 2, 2.2), F(32),
        S(34, 'buckethead', 1), S(46, 'mutant', 2, 2.6), F(58),
        S(60, 'football', 1), S(70, 'screendoor', 1),
        B(88, 'boss_guard'),
        S(108, 'mutant', 2, 3), S(124, 'basic', 3, 1.6), S(144, 'conehead', 2, 2),
        { at: 185, ev: 'end' }
      ]
    },
    /* ---------------- 8 · 7.3k / 195s + 融合风暴 ---------------- */
    {
      id: 8, name: '后院·融合风暴', sub: '它们开始互相吞噬',
      bg: 'yard', sun: 325, cart: true, flags: 4,
      cards: ['sunflower', 'twinsun', 'peashooter', 'wallnut', 'snowpea', 'starfruit', 'fumeflower', 'melonpult'],
      hint: '西瓜投手一发炸一片；融合风暴期间变异僵尸会互相靠拢合并，提前清掉。',
      fusion: true,
      timeline: [
        S(12, 'mutant', 2, 2.6), S(22, 'basic', 2, 1.5), F(32),
        S(34, 'dancer', 1), S(46, 'mutant', 1, 2.2), F(58),
        ST(70, 10), S(72, 'mutant', 2, 2), S(84, 'conehead', 1),
        S(96, 'screendoor', 1), F(108),
        S(110, 'mutant', 1, 2.2), S(122, 'basic', 3, 1.4),
        F(136), S(138, 'buckethead', 1),
        { at: 195, ev: 'end' }
      ]
    },
    /* ---------------- 9 · 7.1k + 两个巨人 / 205s ---------------- */
    {
      id: 9, name: '后院·巨人', sub: '一锤一个',
      bg: 'dusk', sun: 325, cart: true, flags: 4,
      cards: ['sunflower', 'twinsun', 'peashooter', 'wallnut', 'fumeflower', 'melonpult', 'squash', 'spikeweed'],
      hint: '巨人一锤 1800 伤害。用窝瓜换它的血，用地刺磨它。',
      fusion: true,
      timeline: [
        S(12, 'basic', 3, 1.8), S(22, 'conehead', 2, 2.2), F(32),
        S(34, 'gargantuar', 1), S(50, 'mutant', 2, 3), F(62),
        S(64, 'football', 1), S(76, 'buckethead', 1),
        S(90, 'gargantuar', 1), F(104),
        S(106, 'mutant', 1, 2.4), S(120, 'basic', 3, 1.3),
        S(136, 'conehead', 2, 2),
        { at: 205, ev: 'end' }
      ]
    },
    /* ---------------- 10 · 7.9k + 巨人 + 领主 / 220s ---------------- */
    {
      id: 10, name: '后院·融合领主', sub: '万物归一',
      bg: 'night', sun: 350, cart: true, flags: 4,
      cards: ['sunflower', 'twinsun', 'peashooter', 'wallnut', 'iceshroom', 'melonpult', 'cobcannon', 'torchwood'],
      hint: '寒冰菇全场减速，领主受额外 50% 伤害；玉米加农炮 16 秒一发 700 伤。',
      fusion: true, boss: true,
      timeline: [
        S(12, 'basic', 3, 1.8), S(20, 'conehead', 2, 2.2), F(28),
        S(30, 'buckethead', 1), S(42, 'mutant', 2, 3), F(52),
        S(54, 'football', 1), S(66, 'screendoor', 1), F(78),
        S(80, 'mutant', 1, 2.4), S(92, 'screendoor', 1),
        F(106), B(110, 'boss_lord'),
        S(150, 'mutant', 1, 2.4), S(166, 'basic', 3, 1.3),
        { at: 220, ev: 'end' }
      ]
    },
    /* ---------------- 11 · 无尽 ---------------- */
    {
      id: 11, name: '无尽模式', sub: '你能守住第几波？',
      bg: 'night', sun: 250, cart: true, flags: 0,
      cards: ['sunflower', 'twinsun', 'peashooter', 'wallnut', 'snowpea', 'melonpult', 'cobcannon', 'fumeflower'],
      hint: '波次无限递增，尽力拖长。',
      fusion: true, endless: true,
      timeline: []
    }
  ];

  /* 无尽模式的波次生成：难度系数随波次线性上升 */
  PVZ.endlessWave = function (wave) {
    var pool = ['basic', 'conehead', 'newspaper', 'buckethead', 'mutant', 'football', 'screendoor', 'dancer'];
    if (wave >= 4) pool.push('mutant', 'buckethead');
    if (wave >= 7) pool.push('gargantuar');
    var z = pool[Math.floor(Math.random() * pool.length)];
    var n = 1 + Math.floor(wave / 2.2);
    if (n > 7) n = 7;
    return { z: z, n: n, spread: Math.max(0.8, 2.4 - wave * 0.12) };
  };
})();
