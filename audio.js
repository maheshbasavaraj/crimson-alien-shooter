/* audio.js — WebAudio synth SFX, zero asset files (cs-edu-games pattern). */
(function (root) {
  'use strict';
  var ctx = null, muted = localStorageFx(), lastShot = 0;
  function localStorageFx() { try { return localStorage.getItem('fxMuted') === '1'; } catch (e) { return false; } }
  function ensure() {
    if (!ctx) { try { ctx = new (root.AudioContext || root.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (muted) return;
    var c = ensure(); if (!c) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  root.AudioFX = {
    shoot: function (kind) {
      var now = performance.now(); if (now - lastShot < 45) return; lastShot = now;
      if (kind === 'rail') tone(1400, 0.22, 'sawtooth', 0.10, 0, 120);
      else if (kind === 'shotgun') tone(220, 0.16, 'sawtooth', 0.12, 0, 60);
      else if (kind === 'plasma') tone(880, 0.12, 'sine', 0.09, 0, 240);
      else tone(620, 0.07, 'square', 0.05, 0, 180);
    },
    hit: function () { tone(180, 0.06, 'square', 0.06, 0, 90); },
    kill: function () { tone(340, 0.14, 'triangle', 0.10, 0, 70); tone(520, 0.10, 'square', 0.05, 0.03, 140); },
    hurt: function () { tone(110, 0.18, 'sawtooth', 0.12, 0, 55); },
    pickup: function () { tone(660, 0.09, 'sine', 0.09, 0); tone(990, 0.12, 'sine', 0.09, 0.07); },
    weapon: function () { tone(440, 0.09, 'square', 0.08, 0); tone(660, 0.09, 'square', 0.08, 0.08); tone(880, 0.14, 'square', 0.08, 0.16); },
    perk: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.10, i * 0.09); }); },
    portal: function () { tone(392, 0.2, 'sine', 0.1, 0); tone(587, 0.3, 'sine', 0.1, 0.12); },
    dash: function () { tone(300, 0.12, 'sine', 0.06, 0, 700); },
    click: function () { tone(800, 0.05, 'square', 0.05, 0); },
    toggleMute: function () {
      muted = !muted;
      try { localStorage.setItem('fxMuted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    isMuted: function () { return muted; }
  };
})(window);
