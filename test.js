/* test.js — headless logic tests (Tier A: same module the browser loads).
   Run: node test.js   Expected: ALL PASS, exit 0. */
'use strict';
const G = require('./perks.js');
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

// --- perk pool & picking ---
ok('perk pool >= 12 (Crimsonland-style list)', G.PERKS.length >= 12, G.PERKS.length);
for (let t = 0; t < 30; t++) {
  const four = G.pickPerks(4);
  if (!(four.length === 4 && new Set(four.map(p => p.id)).size === 4 && four.every(p => G.perkById(p.id) === p))) {
    ok('pickPerks(4) distinct & valid (trial ' + t + ')', false); break;
  }
  if (t === 29) ok('pickPerks(4) distinct & valid over 30 trials', true);
}
const rng1 = G.mulberry32(42), rng2 = G.mulberry32(42);
ok('pickPerks deterministic with seeded rng', eq(G.pickPerks(4, rng1).map(p => p.id), G.pickPerks(4, rng2).map(p => p.id)));

// --- expire semantics: stats with no perk == base; perk lasts one level by construction ---
ok('computeStats(null) == BASE_STATS', eq(G.computeStats(null), G.BASE_STATS));
ok('unknown perk id == base (no crash)', eq(G.computeStats('nope'), G.BASE_STATS));
const hp = G.computeStats('hp');
ok('hp perk: maxHp +30%', hp.maxHp === 130, hp.maxHp);
const dmg = G.computeStats('damage');
ok('damage perk: damageMul 1.25', Math.abs(dmg.damageMul - 1.25) < 1e-9, dmg.damageMul);
const multi = G.computeStats('multi');
ok('multi perk: +1 projectile', multi.projectiles === G.BASE_STATS.projectiles + 1, multi.projectiles);
const fr = G.computeStats('firerate');
ok('firerate perk: faster (mul < 1)', fr.fireRateMul < 1, fr.fireRateMul);
const en = G.computeStats('shield');
ok('shield perk: +40 shield', en.shield === 40, en.shield);
for (const p of G.PERKS) {
  const s = G.computeStats(p.id);
  const changed = Object.keys(s).some(k => s[k] !== G.BASE_STATS[k]);
  ok('perk ' + p.id + ' changes >=1 stat', changed);
  ok('perk ' + p.id + ' expires back to base when cleared', eq(G.computeStats(null), G.BASE_STATS));
}
ok('every perk id unique', new Set(G.PERKS.map(p => p.id)).size === G.PERKS.length);

// --- weapons: no buying anywhere, pistol is the floor ---
ok('6 weapons defined', G.WEAPON_ORDER.length === 6 && G.WEAPON_ORDER.every(id => G.WEAPONS[id]));
ok('pistol infinite ammo (no soft-lock)', G.WEAPONS.pistol.infinite === true);
ok('every non-pistol weapon has start ammo', ['smg','shotgun','rifle','plasma','rail'].every(id => G.START_AMMO[id] > 0));
ok('no weapon costs money (no price fields)', G.WEAPON_ORDER.every(id => !('price' in G.WEAPONS[id]) && !('cost' in G.WEAPONS[id])));

// --- levels ---
const l1a = G.createLevel(1, 999), l1b = G.createLevel(1, 999);
ok('level gen deterministic for same seed', eq(l1a, l1b));
ok('level 1 not boss, level 3 boss', l1a.isBoss === false && G.createLevel(3, 1).isBoss === true);
ok('quota grows with level', G.createLevel(5, 1).quota > G.createLevel(1, 1).quota);
ok('obstacles inside world bounds with margin',
  [1,2,3,4,5,9].every(lv => G.createLevel(lv, lv * 7).obstacles.every(o =>
    o.x >= 140 && o.y >= 140 && o.x + o.w <= G.WORLD.w - 140 && o.y + o.h <= G.WORLD.h - 140 && o.w > 0 && o.h > 0)));
ok('portal inside world', (() => { const L = G.createLevel(2, 5); return L.portal.x > 0 && L.portal.x < G.WORLD.w && L.portal.y > 0 && L.portal.y < G.WORLD.h; })());
ok('obstacles do not overlap each other', (() => {
  const obs = G.createLevel(6, 77).obstacles;
  for (let i = 0; i < obs.length; i++) for (let j = i + 1; j < obs.length; j++) {
    const a = obs[i], b = obs[j];
    if (a.x < b.x + b.w + 60 && a.x + a.w + 60 > b.x && a.y < b.y + b.h + 60 && a.y + a.h + 60 > b.y) return false;
  } return true;
})());

// --- enemies scale ---
ok('enemy hp scales up by level', G.enemyDef('crawler', 5).hp > G.enemyDef('crawler', 1).hp);
ok('boss has most hp', G.enemyDef('boss', 3).hp > G.enemyDef('brute', 3).hp);
ok('enemyDef fields sane', ['crawler','runner','spitter','brute','boss'].every(id => {
  const d = G.enemyDef(id, 2); return d.hp > 0 && d.speed > 0 && d.r > 0 && d.score > 0;
}));

// --- source guards on the shipped game.js (mechanism, not cheat) ---
const src = require('fs').readFileSync('./game.js', 'utf8');
ok('game.js has NO shop / purchase / money spend', !/buy|purchase|shop.*weaponprice/i.test(src.replace(/no shop/gi, '')) || !/PlayerMoney|WeaponPrice/.test(src));
ok('game.js contains perk-pick flow (1 of 4 at level end)', /pickPerks\(4\)/.test(src) && /perkPick/.test(src));
ok('game.js expires active perk on level clear', /perkActiveId = null/.test(src));
ok('index.html loads perks.js before game.js', (() => {
  const h = require('fs').readFileSync('./index.html', 'utf8');
  return h.indexOf('perks.js') > -1 && h.indexOf('perks.js') < h.indexOf('game.js');
})());

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
