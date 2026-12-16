# Crimson Alien Shooter — MODLOG

## Intake
- Rebuild Alien Shooter (user's copy at `C:\Program Files (x86)\GameTop.com\Alien Shooter`) as a playable game.
- Crimsonland-style perk system, **no weapon purchasing** (weapons found/dropped in-level).
- Assets from `D:\DOWNLOADS\Crimsonland_Free_Download_PC_Game_Archive_get_387994`: **rejected** — folder is a Ren'Py shell, no `game\` scripts, no Crimsonland sprites/maps/sounds; `Setup.exe` unsigned/packed. Do not run/use. Assets are recreated original, Crimsonland-style.

## Decisions (user, earlier in session)
- Weapons: stay as found on the map; shop stops selling them.
- Perk points: 1 perk choice per level cleared.
- Perk picker: at level end, list of 4 perks, pick 1; active for next level only, then disabled; pick again next level.

## Routes taken
1. Native LGC mod in `C:\Users\MAHESH\Desktop\AlienShooter-Perks\Maps\` (COMMON.LGC/SHOP.LGC) — user reports perk working. Originals backed up in `AlienShooter-Perks_orig_LGC_backup\`. Original install untouched (Program Files write-protected).
2. Standalone rebuild (this folder) — mashup-mods Pattern 5: reimplement both games' rules (Alien Shooter twin-stick top-down shooter + Crimsonland perk/wave loop) as a browser game. No copied game assets.

## Build
- `perks.js` — pure logic (dual window/module.exports): weapons, perks, enemies, level gen, stat computation.
- `sprites.js` — procedural pixel sprites (asset-pipeline: fit to frame size, hard alpha, limited palette).
- `audio.js` — WebAudio synth SFX (cs-edu-games pattern, zero asset files).
- `game.js` — canvas engine: camera world, collisions, AI, drops, portal, perk picker wiring.
- `index.html` / `style.css` — menu, HUD, perk cards (keys 1-4 + click + arrows).
- `test.js` — headless logic tests (Tier A).

## Verification (run 2026-12-12)
- `node --check` on `audio.js`, `game.js`, `perks.js`, `sprites.js`, `test.js`: all OK.
- `node test.js`: 56 passed, 0 failed.
- Headless Chrome E2E (`http://127.0.0.1:8091/`): menu -> start -> level 1 enemies spawn -> portal clear -> 4-card perk picker -> key `1` activates perk for level 2 -> level 2 clear expires perk (`perkActive === null`) -> key `2` starts level 3 boss (`HIVE TYRANT` bar visible) -> death -> game over -> restart resets to level 1 cleanly. 0 JS errors.

## Re-verification (run 2026-12-16)
- `node --check` on `audio.js`, `game.js`, `perks.js`, `sprites.js`, `test.js`: all OK.
- `node test.js`: 56 passed, 0 failed.
- Headless Chrome (`http://127.0.0.1:8137/`): live combat played with real input — synthetic mouse aim/fire + WASD strafe killed aliens (score 0 -> 150, kills 2), player took damage 100 -> 92 -> 58 -> 0, `mode` reached `over`. Restart (`PLAY AGAIN`) reset HP 100 / level 1. Portal clear -> 4-card picker (crit/dash/hp/magnet) -> real key `1` -> level 2 with `perkActive='crit'` and banner shown. Level 2 clear -> `perkActive === null` (perk expired) -> key `2` -> level 3 boss, `HIVE TYRANT · 1296 HP` bar visible, Toughness applied (`130/130`). 0 JS errors throughout.
- Note: headless tabs start `visibilityState: hidden`, which pauses `requestAnimationFrame`; call `Page.bringToFront` before asserting on gameplay.
