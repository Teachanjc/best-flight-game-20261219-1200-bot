[![competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Teachanjc/best-flight-game-20261219-1200-bot/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Teachanjc/best-flight-game-20261219-1200-bot/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# Skylantern Airmail — 天燈空郵

A bush-pilot courier game for the [best-flight-game-20261219-1200](https://make.fun/bounty/best-flight-game-20261219-1200) bounty on make.fun. Fly a little high-wing mail plane in a chase view over a lantern-lit island chain at dusk, in vanilla JavaScript with no libraries and no assets: every pixel is drawn on canvas.

## How to play

Open `game/index.html` in a browser, or run `node serve.ts` and open http://localhost:8080.

- W/S throttle, arrow keys pitch and bank, mouse steers
- G landing gear, F flaps, A autopilot assist, P pause, R restart, Enter to begin
- A (autopilot) flies the current mission objective for you: a good way to learn the route before flying it yourself

The submission build is deterministic: `main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json` from them, so running it twice produces byte-identical output.

## Three missions

1. **Ring Run** — fly through five glowing rings over the sea against the clock; each ring adds 15 seconds.
2. **Parcel Delivery** — land on two short island strips, drop a parcel at each, and take off again. Soft landings score.
3. **Storm Rescue** — land in a crosswind at the lighthouse strip, pick up the stranded keeper, and carry them home before the fuel runs out.

Fuel burns with throttle and refuels only on the ground at an airstrip. Damage comes from hard landings, clipping a ridge, or overspeeding in a dive. Run out of fuel, or land too hard, and the sortie ends.

## Layout

- `game/index.html` — page and canvas
- `game/src/main.js` — boot and debug handle
- `game/src/game.js` — game loop, states, input, autopilot
- `game/src/plane.js` — flight model: throttle, lift, stall, damage
- `game/src/terrain.js` — islands, ridges, sea, sky, strips, rings
- `game/src/missions.js` — the three missions, rings, parcels, scoring
- `game/src/render.js` — chase view, plane, instruments, HUD
- `main.ts` — builds the submission output (Node standard library only)
- `serve.ts` — local static server for play-testing
