# Championship Curling — Red vs Yellow

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mayliongogogo-cpu/makefun-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mayliongogogo-cpu/makefun-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete top-down curling match in the browser: you throw the red stones
against an AI yellow team over 4 ends, 8 stones per team per end.

## How to play

- **Aim** — move the mouse over the sheet; the dashed line shows your line.
  Arrow keys (↑ / ↓) fine-tune the aim.
- **Curl** — press `1` (out-turn, bends up), `2` (straight) or `3`
  (in-turn, bends down), or click the curl buttons in the bottom panel.
  A spinning stone bends more as it slows down, just like real curl.
- **Weight (power)** — hold the mouse button (or hold `Enter`) to charge
  the power bar, release to deliver the stone.
- **Sweep** — while your stone slides, hold `Space` or move the mouse
  quickly back and forth. Sweeping warms the ice: the stone travels
  farther and curls less. Watch the brooms and the brush trail.
- **Take-outs** — hit an opponent stone squarely to knock it out of the
  house. Collisions are elastic, so guards and freezes work too.
- **Scoring** — after all 16 stones, only the team with the stone closest
  to the button scores: one point for every stone closer than the
  opponent's best. The team that did not score gets the hammer (last
  stone) next end; a blank end keeps the hammer where it is.
- `R` restarts the match. Sound (synthesized sliding and stone clicks)
  starts after your first interaction.

## Screenshot modes

Append `?shot=start`, `?shot=play` or `?shot=end` to the game URL for
deterministic showcase scenes: opening panorama, a mid-end position with
a stone being swept into the house, and an end-of-end scoring summary.

## Tech

Pure HTML canvas + ES modules, no external assets, no network requests.
Physics (friction, curl, elastic collisions), the AI opponent (draws and
take-outs with human-like error), rendering and synthesized WebAudio
sound each live in their own module under `game/src/`.
