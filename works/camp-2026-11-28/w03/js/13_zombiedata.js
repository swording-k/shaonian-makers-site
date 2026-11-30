/* ============================================================
 * 13_zombiedata.js —— 10 种僵尸 + 2 个 Boss + 僵尸融合表
 * ------------------------------------------------------------
 * armor 是独立的一条血，先扣 armor 再扣 hp（路障/铁桶/铁门/报纸）。
 * mutate:true 的僵尸带紫色变异标记，只有它们能互相融合。
 * ============================================================ */
(function () {
  function Z(id, o) {
    o.id = id;
    o.hp = o.hp || 190;
    o.armor = o.armor || 0;
    o.speed = o.speed || 22;
    o.bite = o.bite || { interval: 1.0, dmg: 100 };
    o.resist = o.resist || { chill: 0, stun: 0, burn: 0 };
    o.weight = o.weight || 1;
    o.scale = o.scale || 1;
    o.art = o.art || 'zombie';
    o.acc = o.acc || [];
    PVZ.ZOMBIES[id] = o;
    return o;
  }

  /* ---------------- 普通僵尸 ---------------- */
  Z('basic', {
    name: '普通僵尸', hp: 190, speed: 23,
    bite: { interval: 1.0, dmg: 100 },
    codex: '标准单位。数量就是它的战术。'
  });

  /* ---------------- 路障僵尸 ---------------- */
  Z('conehead', {
    name: '路障僵尸', hp: 190, armor: 370, speed: 23,
    acc: ['cone'], weight: 1.1,
    codex: '多一层路障，血量翻倍。路障碎了会掉下来。'
  });

  /* ---------------- 撑杆僵尸 ---------------- */
  Z('polevaulter', {
    name: '撑杆僵尸', hp: 220, speed: 26,
    acc: ['pole'], vault: true,
    codex: '遇到第一株植物会撑杆跳过。别在它面前放土豆雷。'
  });

  /* ---------------- 铁桶僵尸 ---------------- */
  Z('buckethead', {
    name: '铁桶僵尸', hp: 190, armor: 1100, speed: 22,
    acc: ['bucket'], weight: 0.9,
    codex: '铁桶 1100 点护甲。火豌豆无视护甲，是最省事的解法。'
  });

  /* ---------------- 报纸僵尸 ---------------- */
  Z('newspaper', {
    name: '报纸僵尸', hp: 220, armor: 160, speed: 20,
    acc: ['paper'], rage: true,
    codex: '报纸被撕碎后会暴走，速度翻倍。别用 AOE 顺手把它惹毛。'
  });

  /* ---------------- 铁门僵尸 ---------------- */
  Z('screendoor', {
    name: '铁门僵尸', hp: 190, armor: 980, speed: 20,
    acc: ['door'], weight: 0.85,
    codex: '举着铁门挡子弹。抛物线（玉米/爆米花）可以从上方越过。'
  });

  /* ---------------- 橄榄球僵尸 ---------------- */
  Z('football', {
    name: '橄榄球僵尸', hp: 420, armor: 1000, speed: 33,
    acc: ['helmet'], weight: 0.7,
    bite: { interval: 0.9, dmg: 130 },
    codex: '又快又硬。它是检验你前排厚度的标准件。'
  });

  /* ---------------- 舞者僵尸 ---------------- */
  Z('dancer', {
    name: '舞者僵尸', hp: 280, speed: 26,
    acc: ['afro'], summon: { zombies: ['basic', 'basic'], n: 2 },
    codex: '登场时会召唤两个伴舞。清掉它，伴舞也会跟着散场。'
  });

  /* ---------------- 巨人僵尸 ---------------- */
  Z('gargantuar', {
    name: '巨人僵尸', hp: 3200, speed: 13, scale: 1.42,
    acc: ['club'], smash: true, weight: 0.5,
    bite: { interval: 1.4, dmg: 1800 },
    resist: { chill: 0.25, stun: 0.7, burn: 0 },
    codex: '一锤带走任何植物（1800 伤害）。只能靠减速和爆发硬顶。'
  });

  /* ---------------- 变异僵尸 ---------------- */
  Z('mutant', {
    name: '变异僵尸', hp: 250, speed: 24,
    acc: ['mutate'], mutate: true, weight: 0.8,
    resist: { chill: 0.15, stun: 0.2, burn: 0 },
    codex: '身上泛着紫光。两只变异的相遇会融合成更可怕的东西。'
  });

  /* ---------------- Boss 1：融合卫士 ---------------- */
  Z('boss_guard', {
    name: '融合卫士', hp: 4200, armor: 600, speed: 15, scale: 1.6,
    art: 'zombie_boss', acc: ['crown'], boss: true, mutate: true,
    bite: { interval: 1.1, dmg: 400 },
    resist: { chill: 0.4, stun: 1, burn: 0.2 },
    immune: ['stun'],
    phases: [
      { at: 0.65, act: 'summon', args: { zombies: ['mutant'], n: 2 } },
      { at: 0.32, act: 'charge', args: { dur: 6, mul: 1.9 } }
    ],
    codex: '第一个融合体。会不断召唤变异僵尸补给自己的「材料」。'
  });

  /* ---------------- Boss 2：融合领主 ---------------- */
  Z('boss_lord', {
    name: '融合领主', hp: 5600, speed: 12, scale: 1.95,
    art: 'zombie_boss', acc: ['crown', 'mutate'], boss: true, mutate: true,
    bite: { interval: 1.0, dmg: 700 },
    resist: { chill: 0.5, stun: 1, burn: 0.35 },
    immune: ['stun'],
    weak: { chillBonus: 1.5 },   // 被冰冻时受伤 +50%
    phases: [
      { at: 0.75, act: 'summon', args: { zombies: ['mutant', 'conehead'], n: 3 } },
      { at: 0.5, act: 'storm', args: { dur: 12 } },
      { at: 0.25, act: 'rage', args: { mul: 2.0 } }
    ],
    codex: '一切融合的源头。三阶段：召唤 → 融合风暴 → 狂暴。冰系是它的弱点。'
  });

  /* ============================================================
   * 僵尸融合表（无序 key）
   * ============================================================ */
  var ZR = PVZ.ZRECIPES;
  ZR['buckethead|conehead'] = 'z_steelcone';
  ZR['football|polevaulter'] = 'z_charger';
  ZR['newspaper|screendoor'] = 'z_shieldpress';
  ZR['gargantuar|mutant'] = 'z_mutgarg';
  ZR['basic|dancer'] = 'z_danceking';
  ZR['basic|mutant'] = 'z_mutbasic';
  ZR['conehead|mutant'] = 'z_mutcone';

  /* 融合僵尸：均为 mutate:true（可继续融合），血量护甲由双亲叠加 */
  Z('z_steelcone', {
    name: '钢盔铁桶', hp: 420, armor: 1600, speed: 20, scale: 1.1,
    acc: ['cone', 'bucket'], mutate: true, fused: true, from: ['conehead', 'buckethead'],
    bite: { interval: 0.95, dmg: 140 },
    codex: '路障扣在铁桶上。2000 点总血量，需要专门的火力点。'
  });

  Z('z_charger', {
    name: '冲锋铁卫', hp: 700, armor: 1200, speed: 42, scale: 1.12,
    acc: ['helmet', 'pole'], mutate: true, fused: true, from: ['football', 'polevaulter'],
    vault: true,
    bite: { interval: 0.8, dmg: 180 },
    resist: { chill: 0.3, stun: 0.3, burn: 0 },
    codex: '42 的速度还会撑杆跳。它冲过来的时候，你只有两秒。'
  });

  Z('z_shieldpress', {
    name: '盾墙记者', hp: 380, armor: 1400, speed: 19, scale: 1.08,
    acc: ['door', 'paper'], mutate: true, fused: true, from: ['newspaper', 'screendoor'],
    rage: true,
    bite: { interval: 1.0, dmg: 150 },
    codex: '铁门后面还在看报纸。破门之后会暴走。'
  });

  Z('z_mutgarg', {
    name: '变异巨人', hp: 4400, speed: 14, scale: 1.6,
    acc: ['club', 'mutate'], mutate: true, fused: true, from: ['gargantuar', 'mutant'],
    smash: true, boss: false,
    bite: { interval: 1.3, dmg: 2000 },
    resist: { chill: 0.4, stun: 0.8, burn: 0.2 },
    codex: '巨人吞噬了变异体。它每一步都让地面发紫。'
  });

  Z('z_danceking', {
    name: '舞群领主', hp: 520, speed: 28, scale: 1.1,
    acc: ['afro', 'crown'], mutate: true, fused: true, from: ['basic', 'dancer'],
    summon: { zombies: ['basic'], n: 3 },
    codex: '一个跳着舞的领袖，身后永远跟着三个伴舞。'
  });

  Z('z_mutbasic', {
    name: '变异路兵', hp: 480, speed: 26, scale: 1.05,
    acc: ['mutate'], mutate: true, fused: true, from: ['basic', 'mutant'],
    bite: { interval: 0.9, dmg: 140 },
    codex: '两个最普通的单位融合出的东西，却比铁桶还难缠。'
  });

  Z('z_mutcone', {
    name: '变异路障', hp: 460, armor: 520, speed: 25, scale: 1.05,
    acc: ['cone', 'mutate'], mutate: true, fused: true, from: ['conehead', 'mutant'],
    bite: { interval: 0.95, dmg: 130 },
    codex: '路障上爬满了紫色纹路，护甲比原来更硬。'
  });

  /* 通用僵尸融合：未命中表时按双亲叠加，确定性 id 'zgen:a|b' */
  PVZ.zombieFuse = function (a, b) {
    var key = PVZ.rkey(a.id, b.id);
    var id = 'zgen:' + key;
    if (PVZ.ZOMBIES[id]) return PVZ.ZOMBIES[id];
    var base = (b.hp + b.armor > a.hp + a.armor) ? b : a;
    var other = (base === a) ? b : a;
    var def = {
      id: id,
      name: base.name + '·融合',
      hp: Math.round((a.hp + b.hp) * 1.15),
      armor: Math.round((a.armor + b.armor) * 1.2),
      speed: Math.min(a.speed, b.speed) * 0.95 | 0,
      scale: Math.max(a.scale, b.scale) * 1.06,
      art: base.art,
      acc: (base.acc || []).concat(other.acc || [], ['mutate']),
      mutate: true, fused: true, gen: true,
      bite: { interval: Math.min(a.bite.interval, b.bite.interval), dmg: Math.round(Math.max(a.bite.dmg, b.bite.dmg) * 1.2) },
      resist: { chill: Math.max(a.resist.chill, b.resist.chill), stun: Math.max(a.resist.stun, b.resist.stun), burn: 0 },
      smash: !!(a.smash || b.smash),
      vault: !!(a.vault || b.vault),
      weight: 0,
      from: [a.id, b.id],
      codex: '变异体互相吞噬的产物。'
    };
    PVZ.ZOMBIES[id] = def;
    return def;
  };

  /* 与 PVZ.plantById 同理：通用僵尸融合体刷新后不在表里，读档要能重建 */
  PVZ.zombieById = function (id) {
    if (!id) return null;
    var d = PVZ.ZOMBIES[id];
    if (d) return d;
    if (id.indexOf('zgen:') !== 0) return null;
    var body = id.slice(5);
    for (var i = 0; i < body.length; i++) {
      if (body.charAt(i) !== '|') continue;
      var A = PVZ.zombieById(body.slice(0, i));
      if (!A) continue;
      var B = PVZ.zombieById(body.slice(i + 1));
      if (!B) continue;
      var out = PVZ.zombieFuse(A, B);
      if (out.id === id) return out;
    }
    return null;
  };
})();
