/* ============================================================
 * 11_plantdata.js —— 21 个基础植物
 * ------------------------------------------------------------
 * 设计约定：
 *   atk.kind 只有 6 种：shoot / lob / melee / aura / selfboom / boost
 *   每种在 30_entities.js 里有唯一一个行为函数，新增植物只填数据 + 画造型，
 *   不新增逻辑分支 —— 这是控制代码膨胀的关键。
 * ============================================================ */
(function () {
  function P(id, o) {
    o.id = id;
    o.tier = o.tier || 0;
    o.tags = o.tags || [];
    o.fusion = o.fusion || { power: 1, cost: 15 };
    PVZ.PLANTS[id] = o;
  }

  /* ---------------- 1. 向日葵 ---------------- */
  P('sunflower', {
    name: '向日葵', short: '葵',
    cost: 50, cooldown: 7.5, hp: 300,
    art: 'sunflower', tags: ['produce', 'sun'],
    prod: { interval: 9.5, amount: 25, firstDelay: 4.5 },
    fusion: { power: 0.9, cost: 15 },
    codex: '阳光的来源。越早种收益越大，前三秒是投资回报最高的窗口。'
  });

  /* ---------------- 2. 豌豆射手 ---------------- */
  P('peashooter', {
    name: '豌豆射手', short: '豆',
    cost: 100, cooldown: 7.5, hp: 300,
    art: 'peashooter', tags: ['attack', 'pea', 'ranged'],
    atk: { kind: 'shoot', interval: 1.4, dmg: 20, proj: 'pea', speed: 380 },
    fusion: { power: 1.0, cost: 20 },
    codex: '最经典的防线，稳定输出。融合系统的万能基底 —— 几乎和谁都能搭。'
  });

  /* ---------------- 3. 坚果墙 ---------------- */
  P('wallnut', {
    name: '坚果墙', short: '坚果',
    cost: 50, cooldown: 20, hp: 1600,
    art: 'wallnut', tags: ['defense'],
    fusion: { power: 1.15, cost: 15 },
    codex: '1600 点血肉之躯。血越少裂纹越多，是全场最诚实的单位。'
  });

  /* ---------------- 4. 寒冰射手 ---------------- */
  P('snowpea', {
    name: '寒冰射手', short: '冰豆',
    cost: 175, cooldown: 7.5, hp: 300,
    art: 'snowpea', tags: ['attack', 'pea', 'ranged', 'chill'],
    atk: { kind: 'shoot', interval: 1.5, dmg: 20, proj: 'snow', speed: 380, chill: 0.5 },
    fusion: { power: 1.1, cost: 25 },
    codex: '冰豌豆造成减速。注意：减速只影响移动，不影响啃食速度 —— 所以它不是万能的。'
  });

  /* ---------------- 5. 土豆地雷 ---------------- */
  P('potatomine', {
    name: '土豆地雷', short: '土豆',
    cost: 25, cooldown: 12, hp: 300,
    art: 'potatomine', tags: ['trap', 'boom'],
    atk: { kind: 'selfboom', arm: 14, dmg: 1800, radius: 72, trigger: 'proximity' },
    fusion: { power: 1.0, cost: 15 },
    codex: '埋下后需要 14 秒出土。便宜的赌注，前提是你算得准僵尸的到达时间。'
  });

  /* ---------------- 6. 樱桃炸弹 ---------------- */
  P('cherrybomb', {
    name: '樱桃炸弹', short: '樱桃',
    cost: 150, cooldown: 28, hp: 300,
    art: 'cherrybomb', tags: ['boom', 'aoe'],
    atk: { kind: 'selfboom', fuse: 0.95, dmg: 1800, radius: 112, trigger: 'timer' },
    fusion: { power: 1.3, cost: 30 },
    codex: '落地 0.95 秒后引爆，半径 112 内清场。融合系统的核心爆炸材料。'
  });

  /* ---------------- 7. 双发射手 ---------------- */
  P('repeater', {
    name: '双发射手', short: '双发',
    cost: 200, cooldown: 7.5, hp: 300,
    art: 'repeater', tags: ['attack', 'pea', 'ranged'],
    atk: { kind: 'shoot', interval: 1.4, dmg: 20, proj: 'pea', speed: 380, shots: 2, gap: 0.16 },
    fusion: { power: 1.2, cost: 25 },
    /* 组装件：它既是卡牌，也能由两张豌豆射手拼出来。
     * assemble 让它绕开「产物等级必须高于素材」的校验，
     * 否则 0 级 + 0 级 → 0 级会被判成非法配方。 */
    from: ['peashooter', 'peashooter'],
    assemble: true,
    codex: '一次两发，DPS 翻倍。两张豌豆射手叠在一起也能拼出它 —— 两个双发射手再合体，就是机枪射手。'
  });

  /* ---------------- 8. 大嘴花 ---------------- */
  P('chomper', {
    name: '大嘴花', short: '大嘴',
    cost: 150, cooldown: 10, hp: 400,
    art: 'chomper', tags: ['attack', 'melee'],
    atk: { kind: 'melee', interval: 0, dmg: 1600, range: 74, chew: 13 },
    fusion: { power: 1.25, cost: 25 },
    codex: '一口一只，然后嚼 13 秒。嚼的时候是个活靶子 —— 给它配个坚果当护甲很聪明。'
  });

  /* ---------------- 9. 三线射手 ---------------- */
  P('threepeater', {
    name: '三线射手', short: '三线',
    cost: 325, cooldown: 7.5, hp: 300,
    art: 'threepeater', tags: ['attack', 'pea', 'ranged', 'multi'],
    atk: { kind: 'shoot', interval: 1.5, dmg: 20, proj: 'pea', speed: 380, rows: [-1, 0, 1] },
    fusion: { power: 1.35, cost: 30 },
    codex: '同时覆盖三条路，总 DPS 是豌豆射手的三倍，但价格也差不多。'
  });

  /* ---------------- 10. 火炬树桩 ---------------- */
  P('torchwood', {
    name: '火炬树桩', short: '火炬',
    cost: 175, cooldown: 7.5, hp: 400,
    art: 'torchwood', tags: ['boost', 'fire'],
    atk: { kind: 'boost', effect: 'fire', dmgBonus: 12 },
    fusion: { power: 1.2, cost: 25 },
    codex: '飞过的豌豆会变成火豌豆，伤害翻倍。是「火」系融合唯一的火种。'
  });

  /* ---------------- 11. 玉米投手 ---------------- */
  P('kernelpult', {
    name: '玉米投手', short: '玉米',
    cost: 100, cooldown: 7.5, hp: 300,
    art: 'kernelpult', tags: ['attack', 'lob'],
    atk: {
      kind: 'lob', interval: 2.6, dmg: 20, splash: 46, arc: 150,
      stunChance: 0.3, stunTime: 1.8
    },
    fusion: { power: 1.1, cost: 20 },
    codex: '越过前排直接砸后排，30% 概率黄油眩晕。抛物线弹道无视障碍。'
  });

  /* ---------------- 12. 杨桃 ---------------- */
  P('starfruit', {
    name: '杨桃', short: '杨桃',
    cost: 125, cooldown: 7.5, hp: 300,
    art: 'starfruit', tags: ['attack', 'star', 'multi'],
    atk: { kind: 'shoot', interval: 1.5, dmg: 18, proj: 'star', speed: 340, rows: [-1, 0, 1] },
    fusion: { power: 1.1, cost: 20 },
    codex: '五角星形状的弹道覆盖三行。放在中间那行收益最高。'
  });

  /* ---------------- 13. 窝瓜 ---------------- */
  P('squash', {
    name: '窝瓜', short: '窝瓜',
    cost: 50, cooldown: 20, hp: 300,
    art: 'squash', tags: ['trap', 'boom', 'melee'],
    atk: { kind: 'selfboom', dmg: 1800, radius: 56, trigger: 'proximity', range: 96, windup: 0.55 },
    fusion: { power: 1.2, cost: 20 },
    codex: '压死靠近的第一只僵尸。一次性，但它值得。和坚果融合会变成铁瓜。'
  });

  /* ---------------- 14. 地刺 ---------------- */
  P('spikeweed', {
    name: '地刺', short: '地刺',
    cost: 100, cooldown: 7.5, hp: 400,
    art: 'spikeweed', tags: ['defense', 'ground', 'melee'],
    ground: true,   // 僵尸会直接踩过去，不会啃
    atk: { kind: 'aura', dps: 20, range: 40 },
    fusion: { power: 1.0, cost: 15 },
    codex: '铺在地上，僵尸踩过持续掉血。不会被啃食 —— 所以它是永久的、免费的输出。'
  });

  /* ============================================================
   * 第二批：7 个扩展植物
   * 依然只落在 6 种 atk.kind 上，只是把每个方向的"极端"补齐：
   *   便宜产能 / 高密度产能 / 穿透 / 前向持续 / 重型抛射 / 全场控制
   * ============================================================ */

  /* ---------------- 15. 阳光菇 ---------------- */
  P('sunshroom', {
    name: '阳光菇', short: '菇',
    cost: 25, cooldown: 10, hp: 250,
    art: 'sunshroom', tags: ['produce', 'sun'],
    prod: { interval: 12, amount: 25, firstDelay: 5 },
    fusion: { power: 0.8, cost: 15 },
    codex: '25 阳光的产能单位。产量和向日葵一样，但慢 2.5 秒 —— 用它熬过开局那 30 秒。'
  });

  /* ---------------- 16. 双胞向日葵 ---------------- */
  P('twinsun', {
    name: '双胞向日葵', short: '双葵',
    cost: 150, cooldown: 18, hp: 320,
    art: 'twinsun', tags: ['produce', 'sun'],
    prod: { interval: 9.5, amount: 50, firstDelay: 5 },
    fusion: { power: 1.15, cost: 25 },
    codex: '两个花盘共用一根茎：产量等于两株向日葵，却只占一格。贵 50 阳光买的就是这个格子。'
  });

  /* ---------------- 17. 仙人掌 ---------------- */
  P('cactus', {
    name: '仙人掌', short: '仙人掌',
    cost: 125, cooldown: 7.5, hp: 300,
    art: 'cactus', tags: ['attack', 'spike', 'ranged', 'pierce'],
    atk: { kind: 'shoot', interval: 2.0, dmg: 24, proj: 'spike', speed: 440, pierce: 2 },
    fusion: { power: 1.05, cost: 20 },
    codex: '尖刺会穿透两只僵尸。射速慢，但一条直线上的僵尸越多它越值。'
  });

  /* ---------------- 18. 大喷菇 ---------------- */
  P('fumeflower', {
    name: '大喷菇', short: '喷菇',
    cost: 75, cooldown: 7.5, hp: 300,
    art: 'fumeflower', tags: ['attack', 'fume', 'ranged'],
    atk: { kind: 'aura', dps: 34, range: 88, puff: true },
    fusion: { power: 1.0, cost: 20 },
    codex: '向前持续喷孢子雾，范围内的僵尸一直掉血。不需要瞄准，也不会被闪避。'
  });

  /* ---------------- 19. 西瓜投手 ---------------- */
  P('melonpult', {
    name: '西瓜投手', short: '西瓜',
    cost: 300, cooldown: 12, hp: 320,
    art: 'melonpult', tags: ['attack', 'lob', 'aoe'],
    atk: { kind: 'lob', interval: 3.0, dmg: 75, splash: 80, arc: 200, visual: 'melon' },
    fusion: { power: 1.25, cost: 30 },
    codex: '一发西瓜砸下去，落点一圈都开花。前排有坚果时它才是真正的主力。'
  });

  /* ---------------- 20. 玉米加农炮 ---------------- */
  P('cobcannon', {
    name: '玉米加农炮', short: '加农',
    cost: 400, cooldown: 30, hp: 400,
    art: 'cobcannon', tags: ['attack', 'lob', 'aoe', 'heavy'],
    atk: { kind: 'lob', interval: 16, dmg: 700, splash: 104, arc: 240, visual: 'cob' },
    fusion: { power: 1.5, cost: 40 },
    codex: '16 秒一发，一发 700 伤。它不是持续输出，是"把这一波按回去"的按钮。'
  });

  /* ---------------- 21. 寒冰菇 ---------------- */
  P('iceshroom', {
    name: '寒冰菇', short: '冰菇',
    cost: 175, cooldown: 30, hp: 300,
    art: 'iceshroom', tags: ['boom', 'chill', 'aoe'],
    atk: { kind: 'selfboom', fuse: 0.9, dmg: 30, radius: 760, trigger: 'timer', chill: 1.0 },
    fusion: { power: 1.3, cost: 30 },
    codex: '落下 0.9 秒后炸开一层霜，全场僵尸减速。伤害很低，买的是时间 —— 一次性。'
  });
})();
