/* sprites.js — procedural pixel sprites (asset-pipeline: low-res source,
   hard alpha, limited palette, scaled once nearest-neighbour at draw time).
   Original art drawn from rects — no copied game assets. */
(function (root) {
  'use strict';
  function mk(w, h, fn) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h); return c;
  }
  function px(g, color, x, y, w, h) { g.fillStyle = color; g.fillRect(x, y, w, h); }

  /* Top-down soldier, facing right (engine rotates to aim). 24x24 source. */
  var player = mk(24, 24, function (g) {
    px(g, '#1c2733', 6, 6, 12, 12);          // torso armour
    px(g, '#2e4a62', 8, 8, 8, 8);
    px(g, '#546e7a', 10, 10, 4, 4);          // chest plate
    px(g, '#e8b08a', 2, 10, 6, 4);           // left arm/hand
    px(g, '#e8b08a', 2, 12, 6, 4);
    px(g, '#111111', 14, 10, 8, 3);          // gun body (rotated with aim separately too)
    px(g, '#37474f', 20, 11, 3, 1);
    px(g, '#8bc34a', 18, 10, 2, 2);          // sight dot
    px(g, '#263238', 7, 4, 6, 3);            // shoulders/backpack hint
  });

  function alien(body, dark, light, legs) {
    return mk(26, 26, function (g) {
      var i;
      for (i = 0; i < legs; i++) {           // legs
        var y = 3 + i * ((20 - 3) / Math.max(1, legs - 1));
        px(g, dark, 2, Math.round(y), 7, 2); px(g, dark, 17, Math.round(y), 7, 2);
      }
      px(g, body, 7, 5, 12, 16);             // torso
      px(g, light, 9, 7, 8, 12);
      px(g, '#ffffff', 10, 8, 3, 3); px(g, '#111111', 11, 9, 1, 1); // eyes
      px(g, '#ffffff', 15, 8, 3, 3); px(g, '#111111', 16, 9, 1, 1);
      px(g, dark, 11, 16, 4, 3);             // mouth
    });
  }

  var sprites = {
    player: player,
    crawler: alien('#57ab5a', '#1f5c2e', '#9ae6a0', 6),
    runner: alien('#e3b341', '#8a6414', '#ffe08a', 8),
    spitter: alien('#bc8cff', '#5b3a99', '#e2ccff', 4),
    brute: alien('#f85149', '#7a1d18', '#ff9d97', 4),
    boss: alien('#da3633', '#5c1512', '#ff8f8a', 8)
  };

  /* Weapon pickup icons: gun shapes on a dark plate, colour-coded. */
  function weaponIcon(color, len) {
    return mk(24, 14, function (g) {
      px(g, '#11161d', 1, 1, 22, 12);
      px(g, '#2b3947', 2, 2, 20, 10);
      px(g, '#0d1117', 8, 6, len > 24 ? 12 : 9, 3);
      px(g, color, 8 + (len > 24 ? 10 : 7), 6, 3, 3);
      px(g, '#546e7a', 4, 9, 3, 3);
    });
  }

  root.SpriteFactory = { sprites: sprites, weaponIcon: weaponIcon };
})(window);
