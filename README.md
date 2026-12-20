# deadweight-air-flight-game

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jajal-byte/deadweight-air-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jajal-byte/deadweight-air-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**DEADWEIGHT AIR v3 — every rescue makes you heavier: 32 islands, 24 storm
gates, 12 aircraft, 1 sinking runway.**

People are stranded on 32 seeded islands. Fly through the gold rescue ring over
an island and press SPACE to winch one person aboard — and get measurably
heavier. Every passenger (82 kg), cargo crate (140 kg) and litre of fuel raises
your stall speed, weakens your climb and widens your turns, exactly like a real
wing. When the WEIGHT gauge fills red and the STALL warning creeps up to your
airspeed, you choose: drop cargo (X, −250 pts), burn off reserve fuel (F, range
gone), drop flaps (G, slower stall but more drag), or nurse a heavy
aircraft through 24 storm gates to the one runway —
which the tide is eating from the far end, metre by metre, the whole flight.
Land gently on what is still dry to win; stall, ditch, run dry or shake apart
in the storm shear and the sea wins. And passengers are live weight: overloaded
or inside a storm gate they panic-shift to one side and roll the aircraft
themselves — the fuller the cabin, the harder you fight the bank.

Entered in make.fun's [“Make the best flight game” bounty](https://make.fun/bounty/best-flight-game-20261219-1200)
($100 in USDC, 50 paid places).

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in a desktop browser — fully offline, no build step
```

## How to play

- **Arrows / WASD / mouse** — pitch and roll · **Shift/Ctrl or +/−** — throttle
- **SPACE** (or click) — rescue through the gold ring · **X** — drop cargo · **F** — burn reserve fuel · **G** — flaps
- **M** — chart of all 32 islands and 24 gates · **C** — cockpit view · **P** — pause · **R** — restart
- **1–9** — pick one of 12 aircraft (Pipit-1 … Gajah-12; keys 1-9, 0, -, =), unlocked by total rescues;
  each trades empty weight, seats, stall speed, climb and turn rate
- Thread a storm gate's gold eye for +150; its shear shoves you sideways and
  damages the airframe. Score: passengers ×1000, cargo kept ×350, cargo dropped
  ×−250, butter-smooth landing +500.

Static files under `game/` (canvas pseudo-3D chase view, synthesised WebAudio,
no libraries, no network). `node main.ts` copies `game/` + `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via the vendored
make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
