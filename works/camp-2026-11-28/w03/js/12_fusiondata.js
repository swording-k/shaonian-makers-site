/* ============================================================
 * 12_fusiondata.js —— 融合植物 + 通用融合生成器
 * ------------------------------------------------------------
 * 每个融合体都是 PVZ.PLANTS 的正式成员，所以三级融合天然支持：
 *   rkey('sunpea','wallnut') -> 查表 -> 通用生成
 * artSpec 描述「用哪个基底造型 + 叠加谁的特征 + 色调混合比例」，
 * 由 22_art_fusion.js 的组合渲染器消费，不为每个融合体单画一套。
 * ============================================================ */
(function () {
  function F(id, o) {
    o.id = id;
    o.tier = o.tier || 1;
    o.tags = o.tags || [];
    o.cost = 0;               // 融合体不进卡片栏
    o.cooldown = 0;
    o.fusion = o.fusion || { power: 1.2, cost: 25 };
    PVZ.PLANTS[id] = o;
    return o;
  }

  /* ---------------- 1. 向日豌豆 ---------------- */
  F('sunpea', {
    name: '向日豌豆', short: '向豆',
    hp: 340, art: 'sunpea', tags: ['attack', 'pea', 'ranged', 'sun'],
    atk: { kind: 'shoot', interval: 1.3, dmg: 26, proj: 'pea', speed: 400, onKillSun: 15 },
    fusion: { power: 1.15, cost: 25 },
    from: ['peashooter', 'sunflower'],
    artSpec: {
      base: 'peashooter', blend: 0.5,
      overlays: [{ art: 'sunflower', part: 'petals', slot: 'bg', anchor: 'head', scale: 0.92, rot: -0.15 }],
      decals: ['sun']
    },
    codex: '每击杀一只僵尸返还 15 阳光。打得越久越省钱，是长线防守的最优解。'
  });

  /* ---------------- 2. 双生豌豆 ---------------- */
  F('twinpea', {
    name: '双生豌豆', short: '双生',
    hp: 320, art: 'twinpea', tags: ['attack', 'pea', 'ranged'],
    atk: { kind: 'shoot', interval: 1.35, dmg: 20, proj: 'pea', speed: 400, shots: 3, gap: 0.13 },
    fusion: { power: 1.3, cost: 30 },
    from: ['peashooter', 'repeater'],
    artSpec: {
      base: 'repeater', blend: 0.4,
      overlays: [{ art: 'peashooter', part: 'barrel', slot: 'fg', anchor: 'mouth', scale: 0.7, rot: -0.5 }],
      decals: []
    },
    codex: '一轮三发。单纯把双发的节奏再压一层，DPS 是基础豌豆的 3.4 倍。'
  });

  /* ---------------- 3. 霜甲坚果 ---------------- */
  F('frostnut', {
    name: '霜甲坚果', short: '霜甲',
    hp: 2400, art: 'frostnut', tags: ['defense', 'chill'],
    onBite: { chill: 0.6, dur: 3 },
    fusion: { power: 1.3, cost: 30 },
    from: ['snowpea', 'wallnut'],
    artSpec: {
      base: 'wallnut', blend: 0.45,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.95, rot: 0 }],
      decals: ['ice']
    },
    codex: '被啃时反过来冻住啃它的僵尸。2400 血 + 减速，是最省心的前排。'
  });

  /* ---------------- 4. 钢化坚果 ---------------- */
  F('steelnut', {
    name: '钢化坚果', short: '钢果',
    hp: 3400, art: 'steelnut', tags: ['defense', 'armor'],
    fusion: { power: 1.4, cost: 30 },
    from: ['wallnut', 'wallnut'],
    artSpec: {
      base: 'wallnut', blend: 0.55,
      overlays: [{ art: 'wallnut', part: 'shell', slot: 'fg', anchor: 'head', scale: 1.05, rot: 0 }],
      decals: ['armor']
    },
    codex: '两个坚果合体。3400 血意味着它能扛住铁桶僵尸 30 秒。'
  });

  /* ---------------- 5. 冰火藤 ---------------- */
  F('frostfire', {
    name: '冰火藤', short: '冰火',
    hp: 380, art: 'frostfire', tags: ['attack', 'pea', 'ranged', 'chill', 'fire'],
    atk: { kind: 'shoot', interval: 1.5, dmg: 30, proj: 'steam', speed: 360, splash: 58, chill: 0.4, burn: 10 },
    fusion: { power: 1.45, cost: 35 },
    from: ['snowpea', 'torchwood'],
    artSpec: {
      base: 'torchwood', blend: 0.45,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.8, rot: 0.3 }],
      decals: ['ice', 'flame']
    },
    codex: '冰与火同时作用于蒸汽弹，命中造成范围伤害并同时减速、点燃。'
  });

  /* ---------------- 6. 火焰射手 ---------------- */
  F('firepea', {
    name: '火焰射手', short: '焰豆',
    hp: 320, art: 'firepea', tags: ['attack', 'pea', 'ranged', 'fire'],
    atk: { kind: 'shoot', interval: 1.45, dmg: 34, proj: 'firepea', speed: 400, burn: 16 },
    fusion: { power: 1.4, cost: 30 },
    from: ['peashooter', 'torchwood'],
    artSpec: {
      base: 'peashooter', blend: 0.5,
      overlays: [{ art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'top', scale: 0.75, rot: 0 }],
      decals: ['flame']
    },
    codex: '永久火豌豆，无需火炬树桩。点燃无视护甲，对铁桶、铁门特别有效。'
  });

  /* ---------------- 7. 核弹地雷 ---------------- */
  F('nukemine', {
    name: '核弹地雷', short: '核雷',
    hp: 300, art: 'nukemine', tags: ['trap', 'boom', 'aoe'],
    atk: { kind: 'selfboom', arm: 8, dmg: 2600, radius: 152, trigger: 'proximity' },
    fusion: { power: 1.6, cost: 40 },
    from: ['cherrybomb', 'potatomine'],
    artSpec: {
      base: 'potatomine', blend: 0.5,
      overlays: [{ art: 'cherrybomb', part: 'cob', slot: 'fg', anchor: 'top', scale: 0.8, rot: 0 }],
      decals: ['flame']
    },
    codex: '8 秒出土，2600 伤害、152 半径。埋两枚就能锁死一条路。'
  });

  /* ---------------- 8. 尖刺大嘴 ---------------- */
  F('spikermaw', {
    name: '尖刺大嘴', short: '棘噬',
    hp: 520, art: 'spikermaw', tags: ['attack', 'melee', 'ground'],
    atk: { kind: 'melee', dmg: 1800, range: 78, chew: 7, aura: 22 },
    fusion: { power: 1.5, cost: 35 },
    from: ['chomper', 'spikeweed'],
    artSpec: {
      base: 'chomper', blend: 0.45,
      overlays: [{ art: 'spikeweed', part: 'spikes', slot: 'fg', anchor: 'base', scale: 1.0, rot: 0 }],
      decals: ['thorn']
    },
    codex: '一口 1800，咀嚼时间只要 7 秒，站着还在持续扎人。'
  });

  /* ---------------- 9. 冰星 ---------------- */
  F('icestar', {
    name: '冰星', short: '冰星',
    hp: 320, art: 'icestar', tags: ['attack', 'star', 'multi', 'chill'],
    atk: { kind: 'shoot', interval: 1.4, dmg: 22, proj: 'snowstar', speed: 360, rows: [-1, 0, 1], chill: 0.45 },
    fusion: { power: 1.35, cost: 30 },
    from: ['starfruit', 'snowpea'],
    artSpec: {
      base: 'starfruit', blend: 0.5,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.7, rot: -0.3 }],
      decals: ['ice', 'star']
    },
    codex: '三行冰星同时减速，是处理「一大波」最优雅的方式。'
  });

  /* ---------------- 10. 爆米花投手 ---------------- */
  F('popcornpult', {
    name: '爆米花投手', short: '爆米',
    hp: 320, art: 'popcornpult', tags: ['attack', 'lob', 'fire', 'aoe'],
    atk: { kind: 'lob', interval: 2.4, dmg: 48, splash: 72, arc: 170, burn: 14, stunChance: 0.18, stunTime: 1.2 },
    fusion: { power: 1.4, cost: 30 },
    from: ['kernelpult', 'torchwood'],
    artSpec: {
      base: 'kernelpult', blend: 0.5,
      overlays: [{ art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'top', scale: 0.7, rot: 0.2 }],
      decals: ['flame']
    },
    codex: '焦糖爆米花砸下来会烧一片，落点还带小概率眩晕。'
  });

  /* ---------------- 11. 太阳堡垒 ---------------- */
  F('sunfort', {
    name: '太阳堡垒', short: '阳堡',
    hp: 1900, art: 'sunfort', tags: ['defense', 'produce', 'sun'],
    prod: { interval: 9, amount: 25, firstDelay: 3 },
    onHitSun: { chance: 0.35, amount: 10 },
    fusion: { power: 1.3, cost: 30 },
    from: ['sunflower', 'wallnut'],
    artSpec: {
      base: 'wallnut', blend: 0.45,
      overlays: [{ art: 'sunflower', part: 'petals', slot: 'bg', anchor: 'head', scale: 0.95, rot: 0.1 }],
      decals: ['sun']
    },
    codex: '1900 血的向日葵。挨打时还会掉阳光 —— 被啃也在赚钱。'
  });

  /* ---------------- 12. 散射射手 ---------------- */
  F('scattershot', {
    name: '散射射手', short: '散射',
    hp: 330, art: 'scattershot', tags: ['attack', 'pea', 'ranged', 'multi'],
    atk: { kind: 'shoot', interval: 1.5, dmg: 18, proj: 'pea', speed: 380, shots: 2, gap: 0.12, rows: [-1, 0, 1] },
    fusion: { power: 1.55, cost: 40 },
    from: ['threepeater', 'repeater'],
    artSpec: {
      base: 'threepeater', blend: 0.4,
      overlays: [{ art: 'repeater', part: 'barrel', slot: 'fg', anchor: 'mouth', scale: 0.6, rot: 0 }],
      decals: []
    },
    codex: '三行 × 两发。一轮六颗豌豆，是全游戏理论 DPS 最高的单位。'
  });

  /* ---------------- 13. 铁瓜 ---------------- */
  F('ironmelon', {
    name: '铁瓜', short: '铁瓜',
    hp: 1400, art: 'ironmelon', tags: ['defense', 'boom', 'melee'],
    atk: { kind: 'selfboom', dmg: 2200, radius: 80, trigger: 'proximity', range: 100, windup: 0.5, after: 'wall', afterHp: 900 },
    fusion: { power: 1.35, cost: 30 },
    from: ['squash', 'wallnut'],
    artSpec: {
      base: 'squash', blend: 0.5,
      overlays: [{ art: 'wallnut', part: 'shell', slot: 'fg', anchor: 'head', scale: 0.9, rot: 0 }],
      decals: ['armor']
    },
    codex: '砸死一只，然后原地变成 900 血的铁墙。一次投入，两重收益。'
  });

  /* ---------------- 14. 荆棘之王 ---------------- */
  F('thornking', {
    name: '荆棘之王', short: '棘王',
    hp: 600, art: 'thornking', tags: ['defense', 'ground', 'melee', 'fire'],
    ground: true,
    atk: { kind: 'aura', dps: 46, range: 46, burn: 20 },
    fusion: { power: 1.35, cost: 30 },
    from: ['spikeweed', 'torchwood'],
    artSpec: {
      base: 'spikeweed', blend: 0.5,
      overlays: [{ art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'base', scale: 0.85, rot: 0 }],
      decals: ['flame', 'thorn']
    },
    codex: '燃烧的荆棘，踩上去每秒 46 点还带点燃。永久且不可被啃食。'
  });

  /* ============================================================
   * 第二批融合体（15~20）
   * 每一个都用到第二批基础植物，并且都带一个"新玩法点"：
   * 冰冻抛射 / 叠加地刺 / 穿透点燃 / 控制爆炸 / 冰雾持续 / 四连发
   * ============================================================ */

  /* ---------------- 冰西瓜 ---------------- */
  F('icemelon', {
    name: '冰西瓜', short: '冰瓜',
    hp: 340, art: 'icemelon', tags: ['attack', 'lob', 'aoe', 'chill'],
    atk: { kind: 'lob', interval: 3.1, dmg: 68, splash: 88, arc: 205, chill: 0.55, visual: 'icemelon' },
    fusion: { power: 1.35, cost: 30 },
    from: ['melonpult', 'snowpea'],
    artSpec: {
      base: 'melonpult', blend: 0.45,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.8, rot: 0.2 }],
      decals: ['ice']
    },
    codex: '冰镇西瓜：落点一圈既掉血又减速。处理"一大波"最省手的单位。'
  });

  /* ---------------- 地刺王 ---------------- */
  F('spikerock', {
    name: '地刺王', short: '刺王',
    hp: 700, art: 'spikerock', tags: ['defense', 'ground', 'melee'],
    ground: true,
    atk: { kind: 'aura', dps: 42, range: 44 },
    fusion: { power: 1.3, cost: 25 },
    from: ['spikeweed', 'spikeweed'],
    artSpec: {
      base: 'spikeweed', blend: 0.5,
      overlays: [{ art: 'spikeweed', part: 'spikes', slot: 'fg', anchor: 'base', scale: 1.2, rot: 0 }],
      decals: ['thorn']
    },
    codex: '两丛地刺合体，每秒 42 点。仍然是永久且不会被啃的免费输出。'
  });

  /* ---------------- 火焰仙人掌 ---------------- */
  F('flarecactus', {
    name: '火焰仙人掌', short: '焰刺',
    hp: 340, art: 'flarecactus', tags: ['attack', 'spike', 'ranged', 'pierce', 'fire'],
    atk: { kind: 'shoot', interval: 1.9, dmg: 28, proj: 'spike', speed: 460, pierce: 3, burn: 14 },
    fusion: { power: 1.35, cost: 30 },
    from: ['cactus', 'torchwood'],
    artSpec: {
      base: 'cactus', blend: 0.45,
      overlays: [{ art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'top', scale: 0.8, rot: 0 }],
      decals: ['flame']
    },
    codex: '燃烧的尖刺穿透三只僵尸并点燃它们。点燃无视护甲，是铁桶的克星。'
  });

  /* ---------------- 冰爆菇 ---------------- */
  F('frostnova', {
    name: '冰爆菇', short: '冰爆',
    hp: 300, art: 'frostnova', tags: ['boom', 'chill', 'aoe'],
    atk: { kind: 'selfboom', fuse: 0.9, dmg: 900, radius: 210, trigger: 'timer', chill: 0.9 },
    fusion: { power: 1.5, cost: 35 },
    from: ['iceshroom', 'cherrybomb'],
    artSpec: {
      base: 'iceshroom', blend: 0.5,
      overlays: [{ art: 'cherrybomb', part: 'cob', slot: 'fg', anchor: 'head', scale: 0.85, rot: 0 }],
      decals: ['ice']
    },
    codex: '炸开一片冰：900 伤害、210 半径、全场减速。寒冰菇终于有了伤害。'
  });

  /* ---------------- 冰雾菇 ---------------- */
  F('frostfume', {
    name: '冰雾菇', short: '冰雾',
    hp: 340, art: 'frostfume', tags: ['attack', 'fume', 'ranged', 'chill'],
    atk: { kind: 'aura', dps: 30, range: 92, puff: true, chill: 0.3 },
    fusion: { power: 1.3, cost: 30 },
    from: ['fumeflower', 'snowpea'],
    artSpec: {
      base: 'fumeflower', blend: 0.45,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.75, rot: -0.2 }],
      decals: ['ice']
    },
    codex: '持续喷冷雾：一边掉血一边被冻。不需要瞄准，站着就把前排磨死。'
  });

  /* ---------------- 机枪射手 ---------------- */
  F('gattling', {
    name: '机枪射手', short: '机枪',
    hp: 340, art: 'gattling', tags: ['attack', 'pea', 'ranged'],
    atk: { kind: 'shoot', interval: 1.2, dmg: 20, proj: 'pea', speed: 420, shots: 4, gap: 0.1 },
    fusion: { power: 1.45, cost: 30 },
    from: ['repeater', 'repeater'],
    artSpec: {
      base: 'repeater', blend: 0.45,
      overlays: [{ art: 'repeater', part: 'barrel', slot: 'fg', anchor: 'mouth', scale: 0.6, rot: 0 }],
      decals: []
    },
    codex: '一轮四发，1.2 秒一轮。它是豌豆线的中继站 —— 两个机枪射手还能再合成「大哥」。'
  });

  /* ============================================================
   * 第三批融合体（21~32）：融合体 × 卡牌植物 = 专精（tier 2）
   * ------------------------------------------------------------
   * 为什么是这一批：卡片栏里只有基础植物，所以玩家最自然的第二步
   * 操作是「把一张卡拖到场上已有的融合体上」。以前这种组合一律落到
   * 通用生成器 —— 名字随机、数值机械、手感没有个性。这里给它们身份。
   *
   * 数值基准：通用 tier2 大约是双亲的 1.28 倍伤害、1.25 倍血量，
   * 显式配方按「同等强度但有一个明确的独特卖点」来定，不靠堆数字。
   * ============================================================ */

  /* ---------------- 阳刺长枪：穿透 + 回阳光 ---------------- */
  F('sunlance', {
    name: '阳刺长枪', short: '阳刺', tier: 2,
    hp: 400, art: 'sunlance', tags: ['attack', 'spike', 'ranged', 'pierce', 'sun'],
    atk: { kind: 'shoot', interval: 1.25, dmg: 30, proj: 'spike', speed: 460, pierce: 3, onKillSun: 12 },
    fusion: { power: 1.45, cost: 35 },
    from: ['sunpea', 'cactus'],
    artSpec: {
      base: 'cactus', blend: 0.5,
      overlays: [{ art: 'sunflower', part: 'petals', slot: 'bg', anchor: 'head', scale: 0.85, rot: -0.1 }],
      decals: ['sun']
    },
    codex: '尖刺一次穿三只，每杀一只返 12 阳光。整条路越打越赚。'
  });

  /* ---------------- 双日连射：四连发 + 回阳光 ---------------- */
  F('sunvolley', {
    name: '双日连射', short: '双日', tier: 2,
    hp: 400, art: 'sunvolley', tags: ['attack', 'pea', 'ranged', 'sun'],
    atk: { kind: 'shoot', interval: 1.3, dmg: 22, proj: 'pea', speed: 400, shots: 4, gap: 0.1, onKillSun: 8 },
    fusion: { power: 1.5, cost: 35 },
    from: ['twinpea', 'twinsun'],
    artSpec: {
      base: 'twinsun', blend: 0.45,
      overlays: [{ art: 'repeater', part: 'barrel', slot: 'fg', anchor: 'mouth', scale: 0.68, rot: 0 }],
      decals: ['sun']
    },
    codex: '一轮四发还带返还阳光。产能和火力压在同一格上，是中期的最优解。'
  });

  /* ---------------- 冰川坚果：超高血 + 啃咬强冻 ---------------- */
  F('glaciernut', {
    name: '冰川坚果', short: '冰川', tier: 2,
    hp: 4600, art: 'glaciernut', tags: ['defense', 'chill'],
    onBite: { chill: 1.0, dur: 3.4 },
    fusion: { power: 1.5, cost: 35 },
    from: ['frostnut', 'wallnut'],
    artSpec: {
      base: 'wallnut', blend: 0.5,
      overlays: [{ art: 'iceshroom', part: 'cap', slot: 'fg', anchor: 'top', scale: 0.95, rot: 0 }],
      decals: ['ice', 'armor']
    },
    codex: '4600 血，被啃就把对方冻住 3.4 秒。铁桶也得啃上半分钟 —— 记得给它配输出。'
  });

  /* ---------------- 岩浆雷：更快出土、更大范围、带燃烧 ---------------- */
  F('magmamine', {
    name: '岩浆雷', short: '岩浆', tier: 2,
    hp: 320, art: 'magmamine', tags: ['trap', 'boom', 'aoe', 'fire'],
    atk: { kind: 'selfboom', arm: 6, dmg: 3200, radius: 170, trigger: 'proximity', burn: 26 },
    fusion: { power: 1.55, cost: 40 },
    from: ['nukemine', 'potatomine'],
    artSpec: {
      base: 'potatomine', blend: 0.5,
      overlays: [{ art: 'cherrybomb', part: 'cob', slot: 'fg', anchor: 'top', scale: 0.95, rot: 0 }],
      decals: ['flame']
    },
    codex: '6 秒出土（比土豆地雷快 8 秒），3200 伤害、170 半径还点燃。一颗抵一条路。'
  });

  /* ---------------- 噬棘巨口：连咬 + 咀嚼时反刺 ---------------- */
  F('gorejaw', {
    name: '噬棘巨口', short: '噬棘', tier: 2,
    hp: 620, art: 'gorejaw', tags: ['attack', 'melee', 'thorn'],
    atk: { kind: 'melee', dmg: 2400, range: 80, chew: 3.5, aura: 30 },
    fusion: { power: 1.5, cost: 35 },
    from: ['spikermaw', 'chomper'],
    artSpec: {
      base: 'chomper', blend: 0.45,
      overlays: [{ art: 'spikeweed', part: 'spikes', slot: 'fg', anchor: 'base', scale: 1.15, rot: 0 }],
      decals: ['thorn']
    },
    codex: '一口 2400，只嚼 3.5 秒 —— 从「一次性」变成「能连咬」。咀嚼时身上还在扎人。'
  });

  /* ---------------- 星霜涡流：三行冰星提速 ---------------- */
  F('starblizzard', {
    name: '星霜涡流', short: '星霜', tier: 2,
    hp: 380, art: 'starblizzard', tags: ['attack', 'star', 'multi', 'chill'],
    atk: { kind: 'shoot', interval: 1.3, dmg: 24, proj: 'snowstar', speed: 380, rows: [-1, 0, 1], chill: 0.5 },
    fusion: { power: 1.45, cost: 35 },
    from: ['icestar', 'starfruit'],
    artSpec: {
      base: 'starfruit', blend: 0.5,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.9, rot: 0 }],
      decals: ['ice', 'star']
    },
    codex: '三行冰星再快一档。铺两株就能把半场的僵尸全按成慢动作。'
  });

  /* ---------------- 焦糖重炮：重炮 + 点燃 + 眩晕 ---------------- */
  F('caramelcannon', {
    name: '焦糖重炮', short: '焦炮', tier: 2,
    hp: 420, art: 'caramelcannon', tags: ['attack', 'lob', 'aoe', 'fire', 'heavy'],
    atk: { kind: 'lob', interval: 7, dmg: 650, splash: 120, arc: 240, burn: 20, stunChance: 0.4, stunTime: 2.2, visual: 'cob' },
    fusion: { power: 1.55, cost: 40 },
    from: ['popcornpult', 'cobcannon'],
    artSpec: {
      base: 'cobcannon', blend: 0.5,
      overlays: [{ art: 'kernelpult', part: 'cob', slot: 'fg', anchor: 'head', scale: 0.62, rot: 0.25 }],
      decals: ['flame']
    },
    codex: '7 秒一发 650，落点 120 半径燃烧、40% 概率眩晕 2.2 秒。加农炮的持续化版本。'
  });

  /* ---------------- 日光壁垒：高血产能 ---------------- */
  F('sunbastion', {
    name: '日光壁垒', short: '日壁', tier: 2,
    hp: 2600, art: 'sunbastion', tags: ['defense', 'produce', 'sun'],
    prod: { interval: 6.5, amount: 50, firstDelay: 2.5 },
    onHitSun: { chance: 0.5, amount: 15 },
    fusion: { power: 1.45, cost: 35 },
    from: ['sunfort', 'sunflower'],
    artSpec: {
      base: 'wallnut', blend: 0.45,
      overlays: [
        { art: 'sunflower', part: 'petals', slot: 'bg', anchor: 'head', scale: 1.0, rot: 0 },
        { art: 'twinsun', part: 'petals', slot: 'fg', anchor: 'head', scale: 0.62, rot: 0.35 }
      ],
      decals: ['sun']
    },
    codex: '2600 血的产能单位：每 6.5 秒 50 阳光，挨打还掉钱。中期就该把它种在最前排。'
  });

  /* ---------------- 瓜雨散射：三行 × 两发 × 溅射 ---------------- */
  F('melonstorm', {
    name: '瓜雨散射', short: '瓜雨', tier: 2,
    hp: 400, art: 'melonstorm', tags: ['attack', 'pea', 'ranged', 'multi', 'aoe'],
    atk: { kind: 'shoot', interval: 1.7, dmg: 28, proj: 'pea', speed: 380, shots: 2, gap: 0.12, rows: [-1, 0, 1], splash: 44 },
    fusion: { power: 1.6, cost: 40 },
    from: ['scattershot', 'melonpult'],
    artSpec: {
      base: 'threepeater', blend: 0.45,
      overlays: [{ art: 'melonpult', part: 'melon', slot: 'fg', anchor: 'head', scale: 0.72, rot: 0 }],
      decals: []
    },
    codex: '三行 × 两发，每颗豌豆都带 44 半径溅射。僵尸越挤，它越强。'
  });

  /* ---------------- 荆棘王座：强化地刺 ---------------- */
  F('thorncrown', {
    name: '荆棘王座', short: '棘座', tier: 2,
    hp: 800, art: 'thorncrown', tags: ['defense', 'ground', 'melee', 'fire'],
    ground: true,
    atk: { kind: 'aura', dps: 72, range: 52, burn: 24 },
    fusion: { power: 1.45, cost: 35 },
    from: ['thornking', 'spikeweed'],
    artSpec: {
      base: 'spikeweed', blend: 0.5,
      overlays: [
        { art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'base', scale: 0.9, rot: 0 },
        { art: 'spikeweed', part: 'spikes', slot: 'fg', anchor: 'base', scale: 1.25, rot: 0 }
      ],
      decals: ['flame']
    },
    codex: '每秒 72 点还带燃烧，永久且不会被啃。放在坚果后面就是一台免费绞肉机。'
  });

  /* ---------------- 霜雾蔓延：更长更冷的喷雾 ---------------- */
  F('frostspread', {
    name: '霜雾蔓延', short: '霜雾', tier: 2,
    hp: 400, art: 'frostspread', tags: ['attack', 'fume', 'ranged', 'chill'],
    atk: { kind: 'aura', dps: 46, range: 108, puff: true, puffColor: '#bfe8ff', chill: 0.42 },
    fusion: { power: 1.4, cost: 35 },
    from: ['frostfume', 'fumeflower'],
    artSpec: {
      base: 'fumeflower', blend: 0.45,
      overlays: [{ art: 'snowpea', part: 'ice', slot: 'fg', anchor: 'top', scale: 0.85, rot: 0 }],
      decals: ['ice']
    },
    codex: '雾的射程涨到 108（比大喷菇远 20），每秒 46 点并持续减速。第 3 格就够得着僵尸。'
  });

  /* ---------------- 机关连射：六连发 ---------------- */
  F('chainbarrel', {
    name: '机关连射', short: '机关', tier: 2,
    hp: 380, art: 'chainbarrel', tags: ['attack', 'pea', 'ranged'],
    atk: { kind: 'shoot', interval: 1.1, dmg: 20, proj: 'pea', speed: 440, shots: 6, gap: 0.09 },
    fusion: { power: 1.55, cost: 35 },
    from: ['gattling', 'repeater'],
    artSpec: {
      base: 'repeater', blend: 0.45,
      overlays: [{ art: 'repeater', part: 'barrel', slot: 'fg', anchor: 'mouth', scale: 0.6, rot: -0.2 }],
      decals: []
    },
    codex: '一轮六发、1.1 秒一轮。纯输出的尽头，代价依旧是零防御 —— 前面得有东西挡着。'
  });

  /* ============================================================
   * 顶点融合（tier 3）：需要把两个二阶融合体再合一次
   * ------------------------------------------------------------
   * 这是整条融合链的终点，也是"值得为它攒阳光"的目标：
   *   冰路线：寒冰射手 + 坚果 → 霜甲坚果，再 + 坚果 → 冰川坚果
   *           ，再 + 钢化坚果 → 永冻堡垒（共 4 株植物、3 次融合）
   * 有了顶点，三级融合才不是"数值更大的一级融合"。
   * ============================================================ */

  /* ---------------- 永冻堡垒 ---------------- */
  F('eternalfort', {
    name: '永冻堡垒', short: '永冻', tier: 3,
    hp: 12000, art: 'eternalfort', tags: ['defense', 'chill', 'armor'],
    onBite: { chill: 1.0, dur: 4 },
    fusion: { power: 1.7, cost: 50 },
    from: ['glaciernut', 'steelnut'],
    artSpec: {
      base: 'wallnut', blend: 0.55,
      overlays: [
        { art: 'iceshroom', part: 'cap', slot: 'fg', anchor: 'top', scale: 1.1, rot: 0 },
        { art: 'wallnut', part: 'shell', slot: 'fg', anchor: 'head', scale: 1.15, rot: 0 }
      ],
      decals: ['ice', 'armor']
    },
    codex: '12000 血、被啃就冻 4 秒。造出它的那一刻，这一路基本可以不管了。'
  });

  /* ---------------- 末日炮台 ---------------- */
  F('doomcannon', {
    name: '末日炮台', short: '末日', tier: 3,
    hp: 500, art: 'doomcannon', tags: ['attack', 'lob', 'aoe', 'fire', 'heavy'],
    atk: { kind: 'lob', interval: 5.5, dmg: 900, splash: 140, arc: 250, burn: 28, stunChance: 0.5, stunTime: 2.5, visual: 'cob' },
    fusion: { power: 1.75, cost: 55 },
    from: ['caramelcannon', 'melonstorm'],
    artSpec: {
      base: 'cobcannon', blend: 0.55,
      overlays: [
        { art: 'melonpult', part: 'melon', slot: 'fg', anchor: 'top', scale: 0.75, rot: 0 },
        { art: 'torchwood', part: 'flame', slot: 'fg', anchor: 'base', scale: 0.85, rot: 0 }
      ],
      decals: ['flame']
    },
    codex: '5.5 秒一发 900，落点 140 半径燃烧并大概率眩晕。整局只需要一门，它负责"这一波我不同意"。'
  });

  /* ---------------- 大哥 ----------------
   * 豌豆线的顶点，也是全游戏唯一的「弹幕型」植物：
   *   豌豆射手 ×2 -> 双发射手 ×2 -> 机枪射手 ×2 -> 大哥
   * 四张双发射手（800 阳光）才换得到一株，所以它可以夸张。
   * 两个动作：每 4.5 秒一轮 60 连发；每 10 秒一次铺满五路的 150 发散射。
   * ------------------------------------------------------------ */
  F('dage', {
    name: '大哥', short: '大哥', tier: 3,
    hp: 760, art: 'dage', tags: ['attack', 'pea', 'ranged', 'heavy'],
    atk: {
      kind: 'shoot', interval: 4.5, dmg: 14, proj: 'pea', speed: 560,
      shots: 60, gap: 0.05,
      /* 散射大招由 30_entities 的 doShoot 分派，不占用普通攻击的 cd */
      burst: { every: 10, shots: 150, dmg: 9, proj: 'pea', speed: 520 }
    },
    fusion: { power: 1.85, cost: 60 },
    from: ['gattling', 'gattling'],
    codex: '一次 60 发，四秒半一轮；每过 10 秒还要朝五条路各泼 30 发，一共 150 发。' +
      '它不解决某一条路，它解决"整片草坪"。'
  });

  /* ============================================================
   * 通用融合生成器
   * 未命中显式配方时使用：数值 = 双亲属性并集，id 确定性生成（无随机），
   * 因此存档里的 id 永远可复现，不需要补全 105 种组合表。
   * ============================================================ */
  var PREFIX = {
    produce: '向阳', chill: '霜', fire: '焰', star: '星', boom: '爆',
    defense: '铁', ground: '棘', multi: '散', melee: '噬', lob: '掷', trap: '伏',
    spike: '刺', fume: '雾', heavy: '重', pierce: '穿'
  };
  var PREF_PARTS = ['petals', 'flame', 'ice', 'spikes', 'shell', 'cob', 'barrel', 'jaw', 'star', 'pod', 'fuse', 'leaf'];

  function prefixOf(def) {
    for (var i = 0; i < def.tags.length; i++) {
      if (PREFIX[def.tags[i]]) return PREFIX[def.tags[i]];
    }
    return '混';
  }

  function baseArtOf(def) {
    if (def.artSpec) return def.artSpec.base;
    return def.art;
  }

  function pickPart(def) {
    var art = PVZ.ART_PLANTS[baseArtOf(def)];
    if (!art || !art.parts) return null;
    for (var i = 0; i < PREF_PARTS.length; i++) {
      if (art.parts[PREF_PARTS[i]]) return PREF_PARTS[i];
    }
    for (var k in art.parts) if (art.parts.hasOwnProperty(k)) return k;
    return null;
  }

  var ATK_PRIO = { shoot: 6, lob: 5, melee: 4, aura: 3, boost: 2, selfboom: 1 };

  function mergeAtk(a, b) {
    var A = a.atk, B = b.atk;
    var src = null;
    if (A && B) src = (ATK_PRIO[B.kind] || 0) > (ATK_PRIO[A.kind] || 0) ? B : A;
    else src = A || B;
    if (!src) return null;

    var out = {};
    for (var k in src) if (src.hasOwnProperty(k)) out[k] = src[k];
    if (out.dmg) out.dmg = Math.round(out.dmg * 1.28);
    if (out.dps) out.dps = Math.round(out.dps * 1.28);

    /* 合并双亲的附加属性 */
    var tags = a.tags.concat(b.tags);
    if (tags.indexOf('chill') >= 0 && !out.chill) out.chill = 0.42;
    if (tags.indexOf('fire') >= 0 && !out.burn) out.burn = 14;

    /* rows 取并集，实现「多路覆盖」 */
    var rowsA = (A && A.rows) || null, rowsB = (B && B.rows) || null;
    if (!rowsA && !rowsB) return out;
    var set = {};
    (rowsA || [0]).forEach(function (v) { set[v] = 1; });
    (rowsB || [0]).forEach(function (v) { set[v] = 1; });
    var rows = [];
    for (var kk in set) rows.push(parseInt(kk, 10));
    rows.sort(function (x, y) { return x - y; });
    out.rows = rows;
    return out;
  }

  PVZ.genFusion = function (a, b) {
    var key = PVZ.rkey(a.id, b.id);
    var id = 'gen:' + key;
    if (PVZ.PLANTS[id]) return PVZ.PLANTS[id];

    var tier = Math.min(3, Math.max(a.tier, b.tier) + 1);
    var base = (b.fusion.power > a.fusion.power) ? b : a;
    var other = (base === a) ? b : a;
    var pw = (a.fusion.power + b.fusion.power) / 2;

    var part = pickPart(other);
    var overlays = [];
    if (part) {
      overlays.push({
        art: baseArtOf(other), part: part,
        slot: 'fg', anchor: 'head', scale: 0.82, rot: 0
      });
    }

    var decals = [];
    var tags = a.tags.concat(b.tags);
    if (tags.indexOf('chill') >= 0) decals.push('ice');
    if (tags.indexOf('fire') >= 0) decals.push('flame');
    if (tags.indexOf('star') >= 0) decals.push('star');
    if (tags.indexOf('defense') >= 0) decals.push('armor');
    if (tags.indexOf('ground') >= 0) decals.push('thorn');
    if (tags.indexOf('sun') >= 0) decals.push('sun');
    if (decals.length > 2) decals.length = 2;

    var def = {
      id: id, name: prefixOf(other) + base.short, short: prefixOf(other) + base.short.charAt(0),
      tier: tier, cost: 0, cooldown: 0,
      hp: Math.round(Math.max(a.hp, b.hp) * (0.85 + 0.3 * pw) * (1 + 0.12 * tier)),
      art: 'fused:' + key,
      tags: uniq(tags),
      atk: mergeAtk(a, b),
      prod: a.prod || b.prod || null,
      ground: !!(a.ground || b.ground),
      fusion: { power: pw, cost: 25 + tier * 5 },
      artSpec: { base: baseArtOf(base), blend: 0.45, overlays: overlays, decals: decals },
      gen: true,
      from: [a.id, b.id],
      codex: '未记录的组合。' + a.name + ' 与 ' + b.name + ' 的意外产物，数值来自双亲的叠加。'
    };

    PVZ.PLANTS[id] = def;
    return def;
  };

  /* ------------------------------------------------------------
   * 按 id 取植物，必要时重建
   * ------------------------------------------------------------
   * 通用融合体只活在内存里（页面刷新就没了），所以正常查表
   * PVZ.PLANTS[id] 会返回 undefined。读档时如果直接跳过，
   * 存档里那个通用融合体就会凭空消失。这里按 id 反推双亲重建，
   * 且递归处理「融合体的融合体」。
   * ------------------------------------------------------------ */
  PVZ.plantById = function (id) {
    if (!id) return null;
    var d = PVZ.PLANTS[id];
    if (d) return d;
    if (id.indexOf('gen:') !== 0) return null;
    /* 不能只按第一个 | 切：融合体再融合会得到 gen:gen:a|b|c 这种多段 id。
     * 枚举所有切分点，用「重建出来的 id 是否等于原 id」做回验。 */
    var body = id.slice(4);
    for (var i = 0; i < body.length; i++) {
      if (body.charAt(i) !== '|') continue;
      var A = PVZ.plantById(body.slice(0, i));
      if (!A) continue;
      var B = PVZ.plantById(body.slice(i + 1));
      if (!B) continue;
      var out = PVZ.genFusion(A, B);
      if (out.id === id) return out;
    }
    return null;
  };

  function uniq(arr) {
    var out = [], seen = {};
    for (var i = 0; i < arr.length; i++) {
      if (!seen[arr[i]]) { seen[arr[i]] = 1; out.push(arr[i]); }
    }
    return out;
  }
})();