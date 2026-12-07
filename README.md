# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/song12805/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/song12805/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Foxes vs Azure Waves — a complete 5-a-side soccer game that runs in a desktop browser from static files, with no network requests. The Ember Foxes (red) host the Azure Waves (blue) in a 2:00 match: a striped pitch with marked areas, two goals with nets, numbered kits, a ball that reads at speed, a scoreboard with a clock, and a full-time result screen. Entry for make.fun — **Make the best soccer game** (`best-soccer-game-20261207-1600`). Free entry, $100 total prize.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

## How to play

- **WASD / arrow keys** — move the ringed player
- **Space** — pass to the best-placed teammate
- **Click or J** — shoot toward the cursor
- **Shift** — sprint (drains stamina, shown above the player)
- **P / Esc** — pause, **R** — restart, **Enter / click** — kick off

Goals trigger a banner and a jumping crowd; the match ends at 0:00 with a
full-time panel. Your best result is saved in the browser.

`main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
kit's vendored library. Screenshots are real renders of the game's own
code, staged deterministically with `?shot=start|play|goal|end&seed=1`
(see `shots.json`).

## Visuals

Night match at Ember Park: floodlit stadium with tiered stands, a jumping
crowd with flags, advertising boards for fictional sponsors (Ember Cola,
Azure Air, Fox Energy, Wave Sports, MakeFun Cup), a striped pitch with
grass texture and worn patches, goals with dense net mesh and highlighted
posts, players with numbered kits, skin/hair variation and a running bob,
a spinning ball with a gloss highlight, a modern scoreboard pill (team
chips, score, gold clock), and confetti on goals and at full time. All
drawn in-canvas; no network requests, no external files.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | The page: a 1280×720 canvas, nothing else |
| `game/src/config.js` | Teams, pitch, timing, tuning, palette |
| `game/src/random.js` | Seeded RNG, so screenshot scenes repeat |
| `game/src/input.js` | Keyboard + pointer input |
| `game/src/physics.js` | Acceleration, friction, circle collisions, kicks, goals |
| `game/src/ai.js` | Formation, pressing, support runs, goalkeeping, shooting |
| `game/src/world.js` | Match state: kickoff, goals, clock, stamina, events |
| `game/src/audio.js` | Synthesised whistle, kicks and crowd (WebAudio, no files) |
| `game/src/render.js` | Pitch, players, ball, HUD, panels — drawing only |
| `game/src/shots.js` | Deterministic screenshot scenes |
| `game/src/main.js` | Boot, fixed-step loop, screens |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Attribution

The physics approach — bodies that accelerate with friction, circle-on-
circle collisions, and goals detected in a band across the goal line — is
adapted from **Adem Pelit's `SoccerGameJS`**
(https://github.com/adem-pelit/SoccerGameJS, MIT License, copyright
(c) 2021 Adem Pelit). That game is a 1-v-1 duel with two circles, no
clock, no teams and no match end. Everything in this entry — the 5-a-side
teams and formations, the AI, passing/shooting/stamina, the 2:00 clock and
full-time flow, the pitch, kits, crowd, HUD, sound and all of the code —
was written from scratch in the session that built this entry. The kit's
starter files (`vendor/makefun-game.ts`, `serve.ts`, and the hand-in
program's structure) are MIT-licensed by make.fun and included as provided.
