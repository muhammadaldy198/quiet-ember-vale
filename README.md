# quiet-ember-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/muhammadaldy198/quiet-ember-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/muhammadaldy198/quiet-ember-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Floodgate** — a complete open-world game in the browser. Open
3 sluices to drain Glassmere Lake, watch the causeway emerge from
the dry lakebed past grounded boats, then cross it to Gullhaven —
or close the gates and raise the water again. Around that arena
change: ride a giant stag with aurora antlers and light 12 aurora
gates, a turtle carries a shrine village over 12 shell shrines,
twelve festival kites draw routes in the sky, the Emberfleet
regatta rounds 12 buoys, a comet sheds 12 star-shards, a sky whale
migrates over 12 bells, one ember train loops 12 stops, the
Seasonwheel turns 4 seasons, 8 thermals lift mail, the tide
strands 12 villagers, a storm crosses 6 shutters and 16 sheep,
seven beacons wait, 3 timed delivery contracts run, 24 ember shards hide.
You are Wren the lamplighter, crossing one connected valley.
Nine named landmarks (Ternwick Village, Gullhaven Harbor, Barrow Keep, the
Listening Tree, Salt Arch, Mothlight Windmill, Cinder Falls, the Old Ferry
Crossing and Glassmere Lake) are joined by a lantern-lit road loop. Roads
are fast, meadows are slow, the lake can be swum, and a brass buggy waits
by the village road — every route to a beacon is a real choice, drawn as a
gold dashed line on the minimap and the full map (M).

Systems: 7 beacon relights that change the night skyline, 24 ember shards,
3 timed delivery contracts, villagers to talk to, deer that flee, birds,
drifting clouds, a day/night cycle, procedural wind/birdsong/engine audio,
stamina, swimming, discovery toasts and saved progress. No network
requests; everything runs from static files under `game/`.

Controls: WASD walk, Shift run, Space jump, E talk / drive / relight,
mouse drag look, wheel zoom, M map, Tab next task.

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
