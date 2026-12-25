# quiet-ember-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/muhammadaldy198/quiet-ember-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/muhammadaldy198/quiet-ember-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Floodgate** — a complete open-world game in the browser. Open
3 sluices to drain Glassmere Lake, watch the lantern-lit causeway
emerge from the dry lakebed past grounded sailboats, then walk or
drive it to Gullhaven — or close the gates, raise the water, and
sail instead. Two lake states, two routes, one connected valley:
7 beacons to relight, 3 timed delivery contracts, 24 ember shards,
9 named landmarks. You are Wren the lamplighter.
Nine named landmarks (Ternwick Village, Gullhaven Harbor, Barrow Keep, the
Listening Tree, Salt Arch, Mothlight Windmill, Cinder Falls, the Old Ferry
Crossing and Glassmere Lake) are joined by a lantern-lit road loop. Roads
are fast, meadows are slow, the lake can be swum, and a brass buggy waits
by the village road — every route to a beacon is a real choice, drawn as a
gold dashed line on the minimap and the full map (M).

Systems: 3 sluice gates that drain or refill the lake, a causeway route
drawn on minimap and full map, 7 beacon relights that change the night
skyline, 24 ember shards, 3 timed delivery contracts, villagers to talk
to, deer that flee, birds, drifting clouds, a day/night cycle,
procedural wind/birdsong/engine/sluice audio, stamina, swimming,
discovery toasts and saved progress including sluice state. No network
requests; everything runs from static files under `game/`.

Controls: WASD walk, Shift run, Space jump, E sluice / talk / drive /
relight, mouse drag look, wheel zoom, M map, Tab next task.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Hand-in check (writes `out/game`, `out/screenshots`, `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
