/* perks.js — pure game logic for Crimson Alien Shooter.
   Dual export (window + module.exports) like CPU RUSH algos.js, so the
   browser game and the node tests call the SAME functions. No DOM here. */
(function (root) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var WEAPONS = {
    pistol:  { id: 'pistol',  name: 'Pistol',          key: '1', dmg: 14, rate: 230, speed: 760,  spread: 0.03, pellets: 1, auto: false, pierce: 0, infinite: true,  color: '#ffd75e', len: 16 },
    smg:     { id: 'smg',     name: 'SMG',             key: '2', dmg: 9,  rate: 85,  speed: 780,  spread: 0.10, pellets: 1, auto: true,  pierce: 0, infinite: false, color: '#7ee787', len: 20 },
    shotgun: { id: 'shotgun', name: 'Shotgun',         key: '3', dmg: 11, rate: 680, speed: 700,  spread: 0.20, pellets: 6, auto: false, pierce: 0, infinite: false, color: '#ff9e64', len: 24 },
    rifle:   { id: 'rifle',   name: 'Rifle',           key: '4', dmg: 30, rate: 300, speed: 950,  spread: 0.02, pellets: 1, auto: true,  pierce: 2, infinite: false, color: '#79c0ff', len: 28 },
    plasma:  { id: 'plasma',  name: 'Plasma Caster',   key: '5', dmg: 20, rate: 150, speed: 620,  spread: 0.05, pellets: 1, auto: true,  pierce: 0, infinite: false, color: '#d2a8ff', len: 22, splash: 46 },
    rail:    { id: 'rail',    name: 'Railgun',         key: '6', dmg: 95, rate: 900, speed: 1500, spread: 0.0,  pellets: 1, auto: false, pierce: 99, infinite: false, color: '#ff7b72', len: 32 }
  };
  var WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'plasma', 'rail'];
  var START_AMMO = { smg: 120, shotgun: 24, rifle: 60, plasma: 60, rail: 12 };

  var ENEMIES = {
    crawler: { id: 'crawler', name: 'Crawler', hp: 30,  speed: 95,  dmg: 10, r: 16, score: 50,  color: '#57ab5a' },
    runner:  { id: 'runner',  name: 'Runner',  hp: 18,  speed: 185, dmg: 8,  r: 13, score: 75,  color: '#e3b341' },
    spitter: { id: 'spitter', name: 'Spitter', hp: 26,  speed: 80,  dmg: 7,  r: 16, score: 100, color: '#bc8cff', range: 340 },
    brute:   { id: 'brute',   name: 'Brute',   hp: 150, speed: 55,  dmg: 22, r: 28, score: 250, color: '#f85149' },
    boss:    { id: 'boss',    name: 'Hive Tyrant', hp: 900, speed: 62, dmg: 30, r: 44, score: 2000, color: '#da3633' }
  };

  var BASE_STATS = {
    maxHp: 100, speed: 250, damageMul: 1, fireRateMul: 1, ammoMul: 1,
    projectiles: 1, pickupRadius: 70, regen: 0, armorMul: 1,
    dashCdMul: 1, critChance: 0.05, splash: 0, lifesteal: 0, shield: 0
  };

  /* Crimsonland-style perk pool. One perk is picked at level end and is
     active for the NEXT level only, then expires (see computeStats). */
  var PERKS = [
    { id: 'hp',       name: 'Toughness',      icon: '♥', desc: 'Max HP +30%',              apply: function (s) { s.maxHp = Math.round(s.maxHp * 1.30); } },
    { id: 'speed',    name: 'Wind Boots',     icon: '»', desc: 'Move speed +20%',          apply: function (s) { s.speed = Math.round(s.speed * 1.20); } },
    { id: 'damage',   name: 'Heavy Calibre',  icon: '✸', desc: 'Weapon damage +25%',       apply: function (s) { s.damageMul *= 1.25; } },
    { id: 'ammo',     name: 'Bandolier',      icon: '▣', desc: 'Ammo pickups +75%',        apply: function (s) { s.ammoMul *= 1.75; } },
    { id: 'firerate', name: 'Rapid Mechanism',icon: '≋', desc: 'Fire rate +30%',           apply: function (s) { s.fireRateMul *= 0.70; } },
    { id: 'multi',    name: 'Split Barrel',   icon: '✚', desc: '+1 projectile per shot',   apply: function (s) { s.projectiles += 1; } },
    { id: 'magnet',   name: 'Magnet Gloves',  icon: '⊕', desc: 'Pickup radius x2.2',       apply: function (s) { s.pickupRadius = Math.round(s.pickupRadius * 2.2); } },
    { id: 'regen',    name: 'Nano Repair',    icon: '+', desc: 'Regenerate 2.5 HP/s',      apply: function (s) { s.regen += 2.5; } },
    { id: 'armor',    name: 'Plated Vest',    icon: '⛨', desc: 'Damage taken -25%',        apply: function (s) { s.armorMul *= 0.75; } },
    { id: 'dash',     name: 'Phase Step',     icon: '➤', desc: 'Dash recharges 50% faster',apply: function (s) { s.dashCdMul *= 0.50; } },
    { id: 'crit',     name: 'Dead Eye',       icon: '◎', desc: '+25% crit chance (x2 dmg)',apply: function (s) { s.critChance += 0.25; } },
    { id: 'splash',   name: 'Explosive Rounds',icon:'✹', desc: 'Shots explode (splash 55)',apply: function (s) { s.splash = 55; } },
    { id: 'vampire',  name: 'Leech Protocol', icon: '♱', desc: 'Kills heal 1 HP (25% chance)', apply: function (s) { s.lifesteal = 0.25; } },
    { id: 'shield',   name: 'Energy Shield',  icon: '⬢', desc: '+40 shield at level start',apply: function (s) { s.shield += 40; } }
  ];

  function perkById(id) {
    for (var i = 0; i < PERKS.length; i++) if (PERKS[i].id === id) return PERKS[i];
    return null;
  }

  /* Stats for a level = base + (activePerk or nothing). After the level,
     activePerk is cleared by the caller, so the perk lasts exactly one level. */
  function computeStats(perkId) {
    var s = {};
    for (var k in BASE_STATS) s[k] = BASE_STATS[k];
    var p = perkId ? perkById(perkId) : null;
    if (p) p.apply(s);
    return s;
  }

  /* Pick n distinct perks with an injectable rng (default Math.random). */
  function pickPerks(n, rng) {
    var r = rng || Math.random;
    var pool = PERKS.slice();
    var out = [];
    while (out.length < n && pool.length) {
      var idx = Math.floor(r() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  var WORLD = { w: 2400, h: 1800 };

  /* Deterministic level: quota of kills opens the portal; boss every 3rd level. */
  function createLevel(level, seed) {
    var rng = mulberry32(seed || (level * 7919 + 12345));
    var obstacles = [];
    var want = 5 + Math.floor(level / 2);
    var guard = 0;
    while (obstacles.length < want && guard++ < 200) {
      var w = 90 + rng() * 220, h = 60 + rng() * 160;
      var x = 160 + rng() * (WORLD.w - w - 320), y = 160 + rng() * (WORLD.h - h - 320);
      var bad = false;
      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        if (x < o.x + o.w + 70 && x + w + 70 > o.x && y < o.y + o.h + 70 && y + h + 70 > o.y) { bad = true; break; }
      }
      if (!bad) obstacles.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
    }
    var isBoss = (level % 3 === 0);
    var quota = 14 + level * 4 + (isBoss ? 6 : 0);
    var mix = ['crawler', 'crawler', 'runner'];
    if (level >= 2) mix.push('spitter');
    if (level >= 3) mix.push('runner', 'spitter');
    if (level >= 4) mix.push('brute');
    if (level >= 6) mix.push('brute', 'spitter');
    return {
      level: level, obstacles: obstacles, quota: quota, isBoss: isBoss,
      mix: mix, hpScale: 1 + (level - 1) * 0.22,
      spawnInterval: Math.max(650, 1600 - level * 90),
      maxAlive: Math.min(9 + level * 2, 30),
      portal: { x: WORLD.w - 220, y: WORLD.h - 220, r: 34 }
    };
  }

  function enemyDef(id, line) {
    var d = ENEMIES[id], s = createLevel(line || 1).hpScale;
    return { id: id, name: d.name, hp: Math.round(d.hp * s), maxHp: Math.round(d.hp * s),
             speed: d.speed, dmg: d.dmg, r: d.r, score: d.score, range: d.range || 0, color: d.color };
  }

  var api = {
    mulberry32: mulberry32, WEAPONS: WEAPONS, WEAPON_ORDER: WEAPON_ORDER, START_AMMO: START_AMMO,
    ENEMIES: ENEMIES, PERKS: PERKS, BASE_STATS: BASE_STATS, WORLD: WORLD,
    perkById: perkById, computeStats: computeStats, pickPerks: pickPerks,
    createLevel: createLevel, enemyDef: enemyDef
  };
  root.GameLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
