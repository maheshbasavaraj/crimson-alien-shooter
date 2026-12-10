/* game.js — Crimson Alien Shooter engine.
   Rules ported (mashup Pattern 5, reimplemented — no copied assets/code):
   Alien Shooter twin-stick top-down shooting + Crimsonland wave arena and
   end-of-level perk choice. NO shop: weapons drop from aliens. */
(function () {
  'use strict';
  var G = window.GameLogic;
  var cv = document.getElementById('game'), ctx = cv.getContext('2d');
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  var S = {
    mode: 'menu',           // menu | playing | perkPick | paused | over | win
    level: 1, score: 0, kills: 0, runSeed: 1,
    perkActiveId: null, perkChoices: [], perkSel: 0,
    stats: G.computeStats(null), lvl: null,
    player: null, enemies: [], bullets: [], ebullets: [], pickups: [], particles: [], texts: [],
    keys: {}, mouse: { x: 0, y: 0, down: false, clicked: false },
    spawnT: 0, shake: 0, hurtFlash: 0, time: 0, boss: null, bossSpawned: false
  };

  function resize() {
    cv.width = Math.min(window.innerWidth, 1920); cv.height = Math.min(window.innerHeight, 1200);
  }
  window.addEventListener('resize', resize); resize();

  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._h); toast._h = setTimeout(function () { t.hidden = true; }, ms || 2400);
  }

  /* ---------------- level / run flow ---------------- */
  function startGame() {
    S.score = 0; S.level = 1; S.perkActiveId = null; S.runSeed = (Math.random() * 1e9) | 0;
    S.inv = { weapons: { pistol: true }, ammo: {}, current: 'pistol' }; // weapons persist across levels; perks do not
    $('menu-overlay').style.display = 'none'; $('end-panel').hidden = true; $('perk-panel').hidden = true;
    $('hud').hidden = false;
    startLevel(1);
    AudioFX.click();
  }

  function startLevel(level) {
    S.level = level;
    S.stats = G.computeStats(S.perkActiveId);       // perk applies for THIS level only
    S.lvl = G.createLevel(level, S.runSeed + level * 7919);
    S.enemies = []; S.bullets = []; S.ebullets = []; S.pickups = []; S.particles = []; S.texts = [];
    S.kills = 0; S.spawnT = 400; S.boss = null; S.bossSpawned = false; S.shake = 0;
    var st = S.stats;
    if (!S.inv) S.inv = { weapons: { pistol: true }, ammo: {}, current: 'pistol' };
    S.player = {
      x: 300, y: G.WORLD.h / 2, r: 18, aim: 0, hp: st.maxHp, shield: st.shield,
      weapons: S.inv.weapons, ammo: S.inv.ammo,
      current: S.inv.weapons[S.inv.current] ? S.inv.current : 'pistol',
      fireT: 0, dashT: 0, dashCd: 0, dashing: 0, touchCd: 0, dead: false
    };
    if (S.perkActiveId) {
      var p = G.perkById(S.perkActiveId);
      var b = $('perk-banner'); b.hidden = false;
      b.textContent = 'PERK (this level only): ' + p.icon + ' ' + p.name + ' — ' + p.desc;
    } else $('perk-banner').hidden = true;
    $('boss-bar').hidden = !S.lvl.isBoss;
    if (S.lvl.isBoss) toast('⚠ HIVE TYRANT detected — level ' + level, 3200);
    S.mode = 'playing';
    updateHUD();
    cv.focus();
  }

  function levelCleared() {
    var bonus = 500 + S.level * 100;
    S.score += bonus;
    AudioFX.portal();
    if (S.level >= 10) { endGame(true); return; }
    S.perkActiveId = null;                          // previous perk expires
    S.perkChoices = G.pickPerks(4);
    S.perkSel = 0; S.mode = 'perkPick';
    showPerkPanel(bonus);
  }

  function pickPerk(i) {
    if (S.mode !== 'perkPick' || !S.perkChoices[i]) return;
    S.perkActiveId = S.perkChoices[i].id;           // active for next level only
    $('perk-panel').hidden = true;
    AudioFX.perk();
    toast('Perk chosen: ' + S.perkChoices[i].name + ' (next level only)', 2600);
    startLevel(S.level + 1);
  }

  function showPerkPanel(bonus) {
    $('perk-prompt').textContent =
      'Level cleared! Bonus +' + bonus + ' pts. Choose 1 perk for the next level — it expires after that level.';
    var grid = $('perk-grid'); grid.innerHTML = '';
    S.perkChoices.forEach(function (p, i) {
      var d = document.createElement('div');
      d.className = 'perk-card' + (i === S.perkSel ? ' arrow-sel' : '');
      d.setAttribute('role', 'button'); d.setAttribute('tabindex', '0');
      d.innerHTML = '<div class="perk-icon">' + p.icon + '</div><div class="perk-name">' + p.name +
        '</div><div class="perk-desc">' + p.desc + '</div><div class="perk-key">KEY ' + (i + 1) + '</div>';
      d.addEventListener('click', function () { pickPerk(i); });
      grid.appendChild(d);
    });
    $('perk-panel').hidden = false;
    AudioFX.perk();
  }

  function refreshPerkSel() {
    var cards = document.querySelectorAll('.perk-card');
    cards.forEach(function (c, i) { c.classList.toggle('arrow-sel', i === S.perkSel); });
  }

  function endGame(won) {
    S.mode = won ? 'win' : 'over';
    $('perk-panel').hidden = true;
    $('end-title').textContent = won ? '★ GALAXY SAVED — YOU WIN ★' : 'MISSION FAILED';
    $('end-title').style.color = won ? '#2ea043' : '#f85149';
    $('end-stats').textContent = 'Reached level ' + S.level + ' · Score ' + S.score +
      ' · Kills this run tracked per level · ' + (won ? 'All 10 levels cleared.' : 'The swarm wins this time.');
    $('end-panel').hidden = false;
  }

  /* ---------------- spawning / drops ---------------- */
  function spawnPos() {
    var p = S.player, x = 0, y = 0, tries = 0;
    do {
      var side = (Math.random() * 4) | 0;
      if (side === 0) { x = rand(60, G.WORLD.w - 60); y = 60; }
      else if (side === 1) { x = rand(60, G.WORLD.w - 60); y = G.WORLD.h - 60; }
      else if (side === 2) { x = 60; y = rand(60, G.WORLD.h - 60); }
      else { x = G.WORLD.w - 60; y = rand(60, G.WORLD.h - 60); }
    } while (dist(x, y, p.x, p.y) < 420 && ++tries < 12);
    return { x: x, y: y };
  }

  function spawnEnemy(id, at) {
    var def = G.enemyDef(id, S.level);
    var pos = at || spawnPos();
    var e = {
      id: id, x: pos.x, y: pos.y, r: def.r, hp: def.hp, maxHp: def.maxHp,
      speed: def.speed * rand(0.85, 1.15), dmg: def.dmg, score: def.score,
      range: def.range, color: def.color, shootT: rand(800, 1600), touchCd: 0,
      flash: 0, wob: rand(0, 6.28), dead: false
    };
    S.enemies.push(e);
    burst(e.x, e.y, def.color, 8, 120);
    return e;
  }

  function dropRoll(x, y) {
    var p = S.player, r = Math.random(), st = S.stats;
    if (r < 0.13) {
      var unowned = G.WEAPON_ORDER.filter(function (w) { return w !== 'pistol' && !p.weapons[w]; });
      if (unowned.length) {
        var w = unowned[(Math.random() * unowned.length) | 0];
        S.pickups.push({ kind: 'weapon', weapon: w, x: x, y: y, r: 16, t: 0 });
        return;
      }
      r = 0.5; // all owned -> fall through to ammo/health
    }
    if (r < 0.38) S.pickups.push({ kind: 'ammo', x: x, y: y, r: 13, t: 0 });
    else if (r < 0.52 && p.hp < st.maxHp) S.pickups.push({ kind: 'health', x: x, y: y, r: 13, t: 0 });
    else if (r < 0.58) S.pickups.push({ kind: 'ammo', x: x, y: y, r: 13, t: 0 });
  }

  /* ---------------- combat ---------------- */
  function burst(x, y, color, n, spd) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, 6.283), s = rand(spd * 0.3, spd);
      S.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                         life: rand(0.25, 0.7), t: 0, color: color, r: rand(2, 4.5) });
    }
  }
  function addText(x, y, txt, color) { S.texts.push({ x: x, y: y, txt: txt, color: color || '#e6edf3', t: 0 }); }

  function hurtPlayer(dmg) {
    var p = S.player;
    if (p.dashing > 0 || p.dead) return;
    dmg = Math.round(dmg * S.stats.armorMul);
    if (p.shield > 0) { var absorbed = Math.min(p.shield, dmg); p.shield -= absorbed; dmg -= absorbed; }
    p.hp -= dmg; S.hurtFlash = 0.35; S.shake = Math.max(S.shake, 7);
    AudioFX.hurt(); burst(p.x, p.y, '#f85149', 6, 160);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; burst(p.x, p.y, '#f85149', 40, 300); endGame(false); }
    updateHUD();
  }

  function damageEnemy(e, rawDmg, splashR, x, y) {
    if (e.dead) return;
    e.hp -= rawDmg; e.flash = 0.12;
    burst(x || e.x, y || e.y, e.color, 4, 150);
    if (e.hp <= 0) killEnemy(e);
    else AudioFX.hit();
  }

  function killEnemy(e) {
    e.dead = true; S.kills++; S.score += e.score;
    burst(e.x, e.y, e.color, e.id === 'boss' ? 60 : 16, 240);
    addText(e.x, e.y - 20, '+' + e.score, '#ffd75e');
    AudioFX.kill();
    if (e.id === 'boss') { S.shake = 14; $('boss-bar').hidden = true; toast('Hive Tyrant destroyed!', 3000); }
    if (S.stats.lifesteal && Math.random() < S.stats.lifesteal)
      S.player.hp = Math.min(S.stats.maxHp, S.player.hp + 1);
    dropRoll(e.x, e.y);
    if (!S.lvl.portalOpen && S.kills >= S.lvl.quota) {
      S.lvl.portalOpen = true;
      toast('✔ Quota complete — portal open! Reach the glowing portal →', 3600);
      AudioFX.portal();
    }
  }

  function switchWeapon(id) {
    var p = S.player;
    if (!p.weapons[id] || p.current === id) return;
    p.current = id; S.inv.current = id; p.fireT = Math.max(p.fireT, 120);
    AudioFX.click(); updateHUD();
  }
  function cycleWeapon(dir) {
    var owned = G.WEAPON_ORDER.filter(function (w) { return S.player.weapons[w]; });
    var i = owned.indexOf(S.player.current);
    switchWeapon(owned[(i + dir + owned.length) % owned.length]);
  }

  function fire() {
    var p = S.player, w = G.WEAPONS[p.current], st = S.stats;
    if (!w.infinite) {
      if ((p.ammo[p.current] || 0) <= 0) {
        toast('No ammo for ' + w.name + ' — switched to Pistol', 1600);
        switchWeapon('pistol'); AudioFX.click(); return;
      }
      p.ammo[p.current]--;
    }
    var pellets = w.pellets + (st.projectiles - 1);
    for (var i = 0; i < pellets; i++) {
      var maxOff = w.pellets > 1 || pellets > 1 ? 0.16 : 0;
      var off = pellets > 1 ? (-maxOff + (2 * maxOff * i) / Math.max(1, pellets - 1)) : 0;
      var a = p.aim + off + rand(-w.spread, w.spread);
      var crit = Math.random() < st.critChance;
      var dmg = w.dmg * st.damageMul * (crit ? 2 : 1);
      S.bullets.push({
        x: p.x + Math.cos(p.aim) * 22, y: p.y + Math.sin(p.aim) * 22,
        vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
        dmg: dmg, crit: crit, pierce: w.pierce, splash: Math.max(w.splash || 0, st.splash),
        color: w.color, r: w.id === 'plasma' ? 6 : w.id === 'rail' ? 4 : 3, life: 1.4, weapon: w.id
      });
    }
    p.fireT = w.rate * st.fireRateMul;
    S.shake = Math.max(S.shake, w.id === 'shotgun' || w.id === 'rail' ? 5 : 1.5);
    burst(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26, '#ffd75e', 2, 90);
    AudioFX.shoot(p.current);
    updateHUD();
  }

  /* ---------------- collision helpers ---------------- */
  function collideObstacles(ent, r) {
    var obs = S.lvl.obstacles;
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      var nx = clamp(ent.x, o.x, o.x + o.w), ny = clamp(ent.y, o.y, o.y + o.h);
      var dx = ent.x - nx, dy = ent.y - ny, d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        if (d2 < 0.01) { ent.x += r; continue; }
        var d = Math.sqrt(d2);
        ent.x = nx + (dx / d) * r; ent.y = ny + (dy / d) * r;
      }
    }
    ent.x = clamp(ent.x, r + 8, G.WORLD.w - r - 8);
    ent.y = clamp(ent.y, r + 8, G.WORLD.h - r - 8);
  }
  function insideObstacle(x, y, pad) {
    var obs = S.lvl.obstacles;
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      if (x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) return true;
    }
    return false;
  }

  /* ---------------- update ---------------- */
  function update(dtMs) {
    var dt = dtMs / 1000, p = S.player, st = S.stats;
    S.time += dtMs;
    if (st.regen) p.hp = Math.min(st.maxHp, p.hp + st.regen * dt);
    p.fireT -= dtMs; p.dashCd -= dtMs; p.touchCd -= dtMs; if (p.dashing > 0) p.dashing -= dtMs;

    /* movement */
    var mx = (S.keys['KeyD'] || S.keys['ArrowRight'] ? 1 : 0) - (S.keys['KeyA'] || S.keys['ArrowLeft'] ? 1 : 0);
    var my = (S.keys['KeyS'] || S.keys['ArrowDown'] ? 1 : 0) - (S.keys['KeyW'] || S.keys['ArrowUp'] ? 1 : 0);
    var ml = Math.sqrt(mx * mx + my * my) || 1;
    var dashKey = S.keys['ShiftLeft'] || S.keys['ShiftRight'] || S.keys['Space'];
    if (dashKey && p.dashCd <= 0 && (mx || my)) {
      p.dashing = 170; p.dashCd = 2200 * st.dashCdMul;
      p.dashVx = (mx / ml) * st.speed * 3.4; p.dashVy = (my / ml) * st.speed * 3.4;
      AudioFX.dash(); burst(p.x, p.y, '#79c0ff', 10, 140);
    }
    if (p.dashing > 0) { p.x += p.dashVx * dt; p.y += p.dashVy * dt; }
    else if (mx || my) { p.x += (mx / ml) * st.speed * dt; p.y += (my / ml) * st.speed * dt; }
    collideObstacles(p, p.r);

    /* aim: mouse screen -> world via camera */
    var cam = camera();
    var wx = S.mouse.x + cam.x, wy = S.mouse.y + cam.y;
    p.aim = Math.atan2(wy - p.y, wx - p.x);

    /* firing */
    var w = G.WEAPONS[p.current];
    if (p.fireT <= 0 && ((w.auto && S.mouse.down) || (!w.auto && S.mouse.clicked))) fire();
    S.mouse.clicked = false;

    /* spawning */
    S.spawnT -= dtMs;
    var alive = S.enemies.filter(function (e) { return !e.dead; }).length;
    if (S.spawnT <= 0 && alive < S.lvl.maxAlive && S.kills < S.lvl.quota + 6) {
      var mix = S.lvl.mix;
      spawnEnemy(mix[(Math.random() * mix.length) | 0]);
      S.spawnT = S.lvl.spawnInterval * rand(0.6, 1.3);
    }
    if (S.lvl.isBoss && !S.bossSpawned) {
      S.bossSpawned = true;
      S.boss = spawnEnemy('boss', { x: G.WORLD.w - 320, y: 300 });
      toast('⚠ HIVE TYRANT approaching!', 2800);
    }

    /* enemies */
    S.enemies.forEach(function (e) {
      if (e.dead) return;
      e.flash -= dt; e.touchCd -= dtMs; e.wob += dt * 6;
      var d = dist(e.x, e.y, p.x, p.y);
      var a = Math.atan2(p.y - e.y, p.x - e.x);
      var move = true;
      if (e.range && d < e.range) {
        move = d > e.range * 0.72;
        e.shootT -= dtMs;
        if (e.shootT <= 0 && d < e.range + 60 && !insideObstacle(e.x, e.y, 4)) {
          e.shootT = rand(1400, 2000);
          S.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, dmg: e.dmg, r: 5, life: 3 });
        }
      }
      if (move) {
        var wobA = a + Math.sin(e.wob) * 0.18;
        e.x += Math.cos(wobA) * e.speed * dt; e.y += Math.sin(wobA) * e.speed * dt;
      }
      /* separation */
      S.enemies.forEach(function (o) {
        if (o === e || o.dead) return;
        var dd = dist(e.x, e.y, o.x, o.y), min = e.r + o.r;
        if (dd > 0 && dd < min) { e.x += (e.x - o.x) / dd * 40 * dt; e.y += (e.y - o.y) / dd * 40 * dt; }
      });
      collideObstacles(e, e.r);
      if (d < e.r + p.r && e.touchCd <= 0) { e.touchCd = 800; hurtPlayer(e.dmg); bumpFrom(e.x, e.y, 26); }
    });
    S.enemies = S.enemies.filter(function (e) { return !e.dead; });

    /* player bullets */
    for (var bi = S.bullets.length - 1; bi >= 0; bi--) {
      var b = S.bullets[bi];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var dead = b.life <= 0 || b.x < 0 || b.y < 0 || b.x > G.WORLD.w || b.y > G.WORLD.h || insideObstacle(b.x, b.y, 0);
      if (!dead) {
        b._hits = b._hits || [];
        for (var ei = 0; ei < S.enemies.length; ei++) {
          var e = S.enemies[ei];
          if (e.dead || b._hits.indexOf(e) >= 0) continue;
          if (dist(b.x, b.y, e.x, e.y) < e.r + b.r) {
            b._hits.push(e);
            explodeAt(b, e);
            if (b.pierce > 0) { b.pierce--; }
            else { dead = true; }
            break;
          }
        }
      }
      if (dead) { if (b.splash) splashDamage(b); S.bullets.splice(bi, 1); }
    }

    /* enemy bullets */
    for (var qi = S.ebullets.length - 1; qi >= 0; qi--) {
      var eb = S.ebullets[qi];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
      if (eb.life <= 0 || insideObstacle(eb.x, eb.y, 0)) { S.ebullets.splice(qi, 1); continue; }
      if (dist(eb.x, eb.y, p.x, p.y) < p.r + eb.r) { hurtPlayer(eb.dmg); S.ebullets.splice(qi, 1); }
    }

    /* pickups */
    for (var pi = S.pickups.length - 1; pi >= 0; pi--) {
      var pk = S.pickups[pi]; pk.t += dt;
      if (dist(pk.x, pk.y, p.x, p.y) < st.pickupRadius) {
        var nx = p.x - pk.x, ny = p.y - pk.y, nd = Math.sqrt(nx * nx + ny * ny) || 1;
        if (nd > 26) { pk.x += (nx / nd) * 340 * dt; pk.y += (ny / nd) * 340 * dt; }
        else { collectPickup(pk); S.pickups.splice(pi, 1); }
      }
    }

    /* particles + texts */
    S.particles.forEach(function (q) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy *= 0.92; });
    S.particles = S.particles.filter(function (q) { return q.t < q.life; });
    S.texts.forEach(function (t) { t.t += dt; t.y -= 42 * dt; });
    S.texts = S.texts.filter(function (t) { return t.t < 1; });

    S.shake = Math.max(0, S.shake - dtMs * 0.03);
    S.hurtFlash = Math.max(0, S.hurtFlash - dt);

    /* portal */
    var portal = S.lvl.portal;
    if (S.lvl.portalOpen && dist(p.x, p.y, portal.x, portal.y) < portal.r + p.r) levelCleared();
    updateHUD();
  }

  function bumpFrom(x, y, amt) {
    var p = S.player, a = Math.atan2(p.y - y, p.x - x);
    p.x += Math.cos(a) * amt; p.y += Math.sin(a) * amt; collideObstacles(p, p.r);
  }
  var _exploded = [];
  function explodeAt(b, direct) {
    if (b.splash) splashDamage(b, direct);
    else { damageEnemy(direct, b.dmg, 0, b.x, b.y); if (b.crit) addText(direct.x, direct.y - 30, 'CRIT', '#ff7b72'); }
  }
  function splashDamage(b, direct) {
    if (_exploded.indexOf(b) >= 0) return; _exploded.push(b);
    burst(b.x, b.y, b.color, 12, 220);
    S.enemies.slice().forEach(function (e) {
      if (e.dead) return;
      var d = dist(b.x, b.y, e.x, e.y);
      if (d < b.splash + e.r) damageEnemy(e, b.dmg * (e === direct ? 1 : 0.6), b.splash, e.x, e.y);
    });
  }

  function collectPickup(pk) {
    var p = S.player, st = S.stats;
    if (pk.kind === 'weapon') {
      var fresh = !p.weapons[pk.weapon];
      p.weapons[pk.weapon] = true; p.ammo[pk.weapon] = (p.ammo[pk.weapon] || 0) + Math.round((G.START_AMMO[pk.weapon] || 40) * st.ammoMul);
      switchWeapon(pk.weapon);
      toast((fresh ? 'Picked up ' : '+Ammo for ') + G.WEAPONS[pk.weapon].name + '!', 2200);
      AudioFX.weapon(); addText(p.x, p.y - 34, G.WEAPONS[pk.weapon].name.toUpperCase(), '#7ee787');
    } else if (pk.kind === 'ammo') {
      var amt = 0;
      G.WEAPON_ORDER.forEach(function (w) {
        if (w !== 'pistol' && p.weapons[w]) { var gain = Math.round((G.START_AMMO[w] || 30) * 0.5 * st.ammoMul); p.ammo[w] = (p.ammo[w] || 0) + gain; amt += gain; }
      });
      if (!amt) { S.score += 25; addText(p.x, p.y - 30, '+25', '#ffd75e'); }
      else { toast('+Ammo for your weapons', 1400); addText(p.x, p.y - 30, '+AMMO', '#ffd75e'); }
      AudioFX.pickup();
    } else if (pk.kind === 'health') {
      var heal = Math.round(st.maxHp * 0.25); p.hp = Math.min(st.maxHp, p.hp + heal);
      addText(p.x, p.y - 30, '+' + heal + ' HP', '#7ee787'); AudioFX.pickup();
    }
    updateHUD();
  }

  /* ---------------- camera / render ---------------- */
  function camera() {
    var p = S.player || { x: G.WORLD.w / 2, y: G.WORLD.h / 2 };
    return {
      x: clamp(p.x - cv.width / 2, 0, Math.max(0, G.WORLD.w - cv.width)),
      y: clamp(p.y - cv.height / 2, 0, Math.max(0, G.WORLD.h - cv.height))
    };
  }

  function drawSprite(img, x, y, angle, scale) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    var w = scale || 46;
    ctx.drawImage(img, -w / 2, -w / 2, w, w * img.height / img.width);
    ctx.restore();
  }

  function render() {
    var cam = camera();
    var shx = S.shake ? rand(-S.shake, S.shake) : 0, shy = S.shake ? rand(-S.shake, S.shake) : 0;
    ctx.save(); ctx.translate(-cam.x + shx, -cam.y + shy);

    /* floor */
    ctx.fillStyle = '#10151c'; ctx.fillRect(cam.x - 20, cam.y - 20, cv.width + 40, cv.height + 40);
    ctx.strokeStyle = 'rgba(121,192,255,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    var gs = 80, gx = Math.floor(cam.x / gs) * gs, gy = Math.floor(cam.y / gs) * gs;
    for (var x = gx; x < cam.x + cv.width + gs; x += gs) { ctx.moveTo(x, Math.max(0, cam.y - 10)); ctx.lineTo(x, Math.min(G.WORLD.h, cam.y + cv.height + 10)); }
    for (var y = gy; y < cam.y + cv.height + gs; y += gs) { ctx.moveTo(Math.max(0, cam.x - 10), y); ctx.lineTo(Math.min(G.WORLD.w, cam.x + cv.width + 10), y); }
    ctx.stroke();
    ctx.strokeStyle = '#f85149'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, G.WORLD.w - 4, G.WORLD.h - 4);

    if (!S.lvl) { ctx.restore(); drawMenuBackdrop(cam); return; }

    /* obstacles */
    S.lvl.obstacles.forEach(function (o) {
      ctx.fillStyle = '#1b2634'; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#38465a'; ctx.lineWidth = 2; ctx.strokeRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
      ctx.fillStyle = 'rgba(255,215,94,0.16)';
      for (var i = 0; i < o.w; i += 46) ctx.fillRect(o.x + 8 + i, o.y + 8, 22, 4);
    });

    /* portal */
    var portal = S.lvl.portal, open = S.lvl.portalOpen, pulse = 1 + Math.sin(S.time / 180) * 0.12;
    ctx.save(); ctx.translate(portal.x, portal.y);
    ctx.beginPath(); ctx.arc(0, 0, portal.r * pulse, 0, 6.284);
    ctx.fillStyle = open ? 'rgba(46,160,67,0.35)' : 'rgba(139,148,158,0.22)'; ctx.fill();
    ctx.strokeStyle = open ? '#2ea043' : '#8b949e'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, portal.r * 0.55, S.time / 300, S.time / 300 + 4.2);
    ctx.strokeStyle = open ? '#7ee787' : '#57606a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = open ? '#7ee787' : '#8b949e'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(open ? 'PORTAL OPEN — ENTER' : 'PORTAL (locked)', portal.x, portal.y - portal.r - 12);

    /* pickups */
    S.pickups.forEach(function (pk) {
      var bob = Math.sin(pk.t * 4) * 3;
      ctx.save(); ctx.translate(pk.x, pk.y + bob);
      ctx.beginPath(); ctx.arc(0, 0, pk.r + 4, 0, 6.284);
      ctx.fillStyle = 'rgba(13,17,23,0.85)';
      ctx.strokeStyle = pk.kind === 'weapon' ? '#ffd75e' : pk.kind === 'health' ? '#2ea043' : '#79c0ff';
      ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
      if (pk.kind === 'weapon') {
        var wdef = G.WEAPONS[pk.weapon];
        ctx.rotate(0.15); ctx.fillStyle = '#0d1117'; ctx.fillRect(-11, -3, wdef.len * 0.62, 6);
        ctx.fillStyle = wdef.color; ctx.fillRect(wdef.len * 0.2, -2, 5, 4);
        ctx.fillStyle = '#546e7a'; ctx.fillRect(-9, 2, 5, 5);
      } else if (pk.kind === 'health') {
        ctx.fillStyle = '#2ea043'; ctx.fillRect(-3, -9, 6, 18); ctx.fillRect(-9, -3, 18, 6);
      } else {
        ctx.fillStyle = '#79c0ff'; ctx.fillRect(-7, -4, 14, 9); ctx.fillStyle = '#ffd75e'; ctx.fillRect(-7, -8, 14, 4);
      }
      ctx.restore();
    });

    /* enemies */
    S.enemies.forEach(function (e) {
      if (e.dead) return;
      var img = SpriteFactory.sprites[e.id === 'boss' ? 'boss' : e.id] || SpriteFactory.sprites.crawler;
      var a = Math.atan2(S.player.y - e.y, S.player.x - e.x);
      drawSprite(img, e.x, e.y, a, e.id === 'boss' ? 110 : e.id === 'brute' ? 72 : 46);
      if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.284); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      if (e.hp < e.maxHp && e.id !== 'boss') {
        ctx.fillStyle = '#21262d'; ctx.fillRect(e.x - 20, e.y - e.r - 12, 40, 5);
        ctx.fillStyle = '#f85149'; ctx.fillRect(e.x - 20, e.y - e.r - 12, 40 * Math.max(0, e.hp / e.maxHp), 5);
      }
    });

    /* player */
    var p = S.player;
    if (p && !p.dead) {
      /* pickup radius hint when magnet perk */
      if (S.stats.pickupRadius > 80) {
        ctx.beginPath(); ctx.arc(p.x, p.y, S.stats.pickupRadius, 0, 6.284);
        ctx.strokeStyle = 'rgba(121,192,255,0.20)'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 18, 7, 0, 0, 6.284); ctx.fill();
      drawSprite(SpriteFactory.sprites.player, p.x, p.y, p.aim, 46);
      var w2 = G.WEAPONS[p.current];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.aim);
      ctx.fillStyle = '#11161d'; ctx.fillRect(12, -3, w2.len * 0.75, 6);
      ctx.fillStyle = w2.color; ctx.fillRect(12 + w2.len * 0.6, -2, 5, 4);
      ctx.restore();
      if (p.shield > 0) { ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, 6.284); ctx.strokeStyle = 'rgba(121,192,255,0.55)'; ctx.lineWidth = 2; ctx.stroke(); }
    }

    /* bullets */
    S.bullets.forEach(function (b) {
      ctx.strokeStyle = b.color; ctx.lineWidth = b.r === 6 ? 4 : 2.5;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, 6.284); ctx.fill();
    });
    S.ebullets.forEach(function (b) {
      ctx.fillStyle = '#bc8cff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.284); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x - 1, b.y - 1, 2, 0, 6.284); ctx.fill();
    });

    /* particles + texts */
    S.particles.forEach(function (q) {
      ctx.globalAlpha = Math.max(0, 1 - q.t / q.life);
      ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.284); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    S.texts.forEach(function (t) { ctx.globalAlpha = 1 - t.t; ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y); });
    ctx.globalAlpha = 1;
    ctx.restore();

    /* hurt flash + minimap (screen space) */
    if (S.hurtFlash > 0) { ctx.fillStyle = 'rgba(248,81,73,' + (S.hurtFlash * 0.5) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
    if (S.player && S.lvl) drawMinimap();
  }

  function drawMenuBackdrop() {
    ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(121,192,255,0.08)'; ctx.beginPath();
    for (var x = 0; x < cv.width; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, cv.height); }
    for (var y = 0; y < cv.height; y += 80) { ctx.moveTo(0, y); ctx.lineTo(cv.width, y); }
    ctx.stroke();
  }

  function drawMinimap() {
    var mw = 170, mh = Math.round(mw * G.WORLD.h / G.WORLD.w), mx = cv.width - mw - 14, my = 118;
    var sx = mw / G.WORLD.w, sy = mh / G.WORLD.h;
    ctx.fillStyle = 'rgba(13,17,23,0.82)'; ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
    ctx.strokeStyle = '#30363d'; ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
    ctx.fillStyle = '#38465a';
    S.lvl.obstacles.forEach(function (o) { ctx.fillRect(mx + o.x * sx, my + o.y * sy, Math.max(2, o.w * sx), Math.max(2, o.h * sy)); });
    ctx.fillStyle = S.lvl.portalOpen ? '#2ea043' : '#57606a';
    ctx.beginPath(); ctx.arc(mx + S.lvl.portal.x * sx, my + S.lvl.portal.y * sy, 4, 0, 6.284); ctx.fill();
    ctx.fillStyle = '#f85149';
    S.enemies.forEach(function (e) { if (!e.dead) ctx.fillRect(mx + e.x * sx - 2, my + e.y * sy - 2, e.id === 'boss' ? 7 : 3, e.id === 'boss' ? 7 : 3); });
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(mx + S.player.x * sx, my + S.player.y * sy, 3.5, 0, 6.284); ctx.fill();
    ctx.fillStyle = '#8b949e'; ctx.font = '10px system-ui'; ctx.textAlign = 'left'; ctx.fillText('MAP', mx, my - 8);
  }

  /* ---------------- HUD ---------------- */
  function updateHUD() {
    var p = S.player; if (!p) return;
    var st = S.stats, w = G.WEAPONS[p.current];
    $('hp-text').textContent = Math.ceil(p.hp) + '/' + st.maxHp + (p.shield > 0 ? ' +' + Math.ceil(p.shield) : '');
    $('hp-fill').style.width = clamp(100 * p.hp / st.maxHp, 0, 100) + '%';
    $('shield-fill').style.width = clamp(100 * p.shield / Math.max(1, st.maxHp), 0, 100) + '%';
    $('level-text').textContent = S.level;
    $('quota-text').textContent = S.lvl.portalOpen ? 'PORTAL OPEN →' : 'Kills ' + Math.min(S.kills, S.lvl.quota) + '/' + S.lvl.quota;
    $('weapon-name').textContent = w.name;
    $('ammo-text').textContent = w.infinite ? '∞ ammo' : (p.ammo[p.current] || 0) + ' ammo';
    $('weapon-keys').style.opacity = 1;
    $('score-text').textContent = S.score;
    $('dash-text').textContent = p.dashCd <= 0 ? 'DASH ready (Shift)' : 'DASH ' + Math.ceil(p.dashCd / 1000) + 's';
    $('objective').textContent = S.lvl.portalOpen ? '→ Reach the green portal (bottom-right of the map)' :
      (S.lvl.isBoss ? 'Boss level — kill ' + S.lvl.quota + ' aliens to open the portal' : 'Kill ' + S.lvl.quota + ' aliens to open the portal');
    if (S.boss && !S.boss.dead) {
      $('boss-fill').style.width = clamp(100 * S.boss.hp / S.boss.maxHp, 0, 100) + '%';
      $('boss-name').textContent = 'HIVE TYRANT · ' + Math.max(0, Math.ceil(S.boss.hp)) + ' HP';
    }
  }

  /* ---------------- input ---------------- */
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.matches && e.target.matches('input,select,textarea')) return;
    S.keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (S.mode === 'perkPick') {
      if (e.key >= '1' && e.key <= '4') pickPerk(+e.key - 1);
      else if (e.key === 'ArrowLeft') { S.perkSel = (S.perkSel + 3) % 4; refreshPerkSel(); AudioFX.click(); }
      else if (e.key === 'ArrowRight') { S.perkSel = (S.perkSel + 1) % 4; refreshPerkSel(); AudioFX.click(); }
      else if (e.key === 'Enter') pickPerk(S.perkSel);
      return;
    }
    if (S.mode === 'playing') {
      var wi = G.WEAPON_ORDER.indexOf(G.WEAPONS[G.WEAPON_ORDER[0]].id);
      if (e.key >= '1' && e.key <= '6') {
        var wid = G.WEAPON_ORDER[+e.key - 1];
        if (S.player.weapons[wid]) switchWeapon(wid);
        else toast(G.WEAPONS[wid].name + ' not found yet — aliens drop weapons', 1800);
      }
      if (e.code === 'KeyQ') cycleWeapon(1);
      if (e.code === 'KeyP' || e.code === 'Escape') { S.mode = 'paused'; toast('⏸ PAUSED — press P to resume', 4000); }
    } else if (S.mode === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
      S.mode = 'playing'; toast('', 1); $('toast').hidden = true;
    }
    if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', function (e) { S.keys[e.code] = false; });
  cv.addEventListener('mousemove', function (e) {
    var r = cv.getBoundingClientRect();
    S.mouse.x = (e.clientX - r.left) * cv.width / r.width;
    S.mouse.y = (e.clientY - r.top) * cv.height / r.height;
  });
  cv.addEventListener('mousedown', function (e) {
    if (e.button === 0) { S.mouse.down = true; S.mouse.clicked = true; cv.focus(); }
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 0) S.mouse.down = false; });
  cv.addEventListener('wheel', function (e) {
    if (S.mode !== 'playing') return;
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  function toggleMute() {
    var m = AudioFX.toggleMute();
    $('mute-btn').textContent = m ? '✕' : '♪';
    toast(m ? 'Sound muted' : 'Sound on', 1200);
  }
  $('mute-btn').addEventListener('click', toggleMute);
  $('start-btn').addEventListener('click', startGame);
  $('again-btn').addEventListener('click', function () { startGame(); });

  /* ---------------- main loop ---------------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(50, now - last); last = now;
    if (S.mode === 'playing' && S.player && !S.player.dead) update(dt);
    else { S.mouse.clicked = false; }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* Test/debug oracle for headless verification (not a cheat: read-only snapshot + flow drivers). */
  window.GAME_DEBUG = {
    state: function () {
      return {
        mode: S.mode, level: S.level, score: S.score, kills: S.kills,
        perkActive: S.perkActiveId, perkChoices: S.perkChoices.map(function (p) { return p.id; }),
        hp: S.player ? Math.round(S.player.hp) : null,
        weapon: S.player ? S.player.current : null,
        owned: S.player ? Object.keys(S.player.weapons) : [],
        enemies: S.enemies.filter(function (e) { return !e.dead; }).length,
        portalOpen: S.lvl ? !!S.lvl.portalOpen : false,
        quota: S.lvl ? S.lvl.quota : null
      };
    },
    start: startGame,
    pickPerk: pickPerk,
    forcePortal: function () { if (S.lvl && S.player) { S.kills = S.lvl.quota; S.lvl.portalOpen = true; } },
    teleportPortal: function () { if (S.lvl && S.player) { S.player.x = S.lvl.portal.x; S.player.y = S.lvl.portal.y; } },
    hurt: function (n) { hurtPlayer(n || 10); }
  };
})();
