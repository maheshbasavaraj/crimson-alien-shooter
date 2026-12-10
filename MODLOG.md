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

## Verification (run 2026-12-10)
- `node --check` on `audio.js`, `game.js`, `perks.js`, `sprites.js`, `test.js`: all OK.
- `node test.js`: 56 passed, 0 failed.
