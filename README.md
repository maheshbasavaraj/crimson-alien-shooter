# Crimson Alien Shooter

Top-down arena shooter combining Alien Shooter's twin-stick combat with Crimsonland's end-of-level perk picker. **No shop, no weapon buying** — weapons drop from aliens in-level.

## Rules
- **Weapons:** Start with Pistol (infinite ammo). SMG, Shotgun, Assault Rifle, Plasma Gun, and Railgun drop from defeated aliens and persist across levels.
- **Perks:** Clear the level's kill quota and enter the portal to pick **1 of 4** perks (keys `1`–`4`, arrows + `Enter`, or click). Active for the **next level only**, then expires.
- **Bosses:** Hive Tyrant every 3rd level. 10 levels total.

## Controls
- `WASD` / Arrows: Move
- `Mouse` + `LMB`: Aim & fire
- `Shift` / `Space`: Dash
- `1`–`6` / `Q` / Wheel: Switch weapon
- `P` / `Esc`: Pause · `M`: Mute

## Run
```bash
python -m http.server 8091 --bind 127.0.0.1
# open http://127.0.0.1:8091/
```

## Tests
```bash
node test.js
```
