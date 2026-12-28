# BUTTON & BRUSH

A curling match on one club sheet: draw, guard, take out, and sweep your
stone home against a rival skip who plans by simulating the same physics
you throw with.

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/rangga-jakti/button-and-brush/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/rangga-jakti/button-and-brush/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original browser game on one 1280x720 canvas: a full match of ends
against the rival, eight stones a side, hammer to the team that did not
score, guards protected by the five-rock free guard zone, late-breaking
curl, and sweeping that carries a stone farther and straighter. No
libraries, no network, no external assets: hand-written JavaScript,
canvas art and a WebAudio synth.

## How to play

Serve the game and open it in desktop Chrome:

```
node serve.ts
```

Then open http://localhost:8080. `?shot=cover|aim|takeout|score` stages
a deterministic screenshot scene through the same state a player reaches.

Mouse aims the broom; the red line is the swept path, the dashed line is
the same stone left alone, so you can see what sweeping buys before you
throw. Hold mouse or Space to charge weight through Guard, Draw, Hit and
Peel, release to deliver. While your stone slides, hold mouse or S and
scrub: the brushes warm the pebble, the stone runs farther, and the curl
holds off. Closest stone to the button scores, one point per stone inside
the rival best. Win the end and the hammer passes; blank it and the
hammer stays.

## Controls

- Mouse: aim the broom, hold to charge, release to deliver, scrub to sweep
- Q / E: in-turn or out-turn
- Space: charge and deliver, S: sweep
- P: pause, M: mute, Esc: menu, C: clear the shot lab

## Layout

- `game/` the playable static game (`index.html`, `src/config.js`,
  `src/physics.js`, `src/scoring.js`, `src/ai.js`, `src/render.js`,
  `src/audio.js`, `src/main.js`)
- `main.ts` hands the game in: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` four real renders: a swept draw, the aim fork, a
  take-out, and a scored end
