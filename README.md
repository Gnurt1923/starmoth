# Starmoth

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Gnurt1923/starmoth/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Gnurt1923/starmoth/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

*Fly close to the light.* An original arcade shooter for the desktop browser: you are a moth in a night full of enemy light. Bullets that pass close to your white core without touching it are **grazes**. They add **heat**, and heat sets the multiplier on every point you score, from x1 up to x6. Spend the heat on a **Burst** to turn every bullet on screen into points, or keep grazing for the bigger multiplier. A hit cools all of it.

![Starmoth, wave 7](screenshots/1-play.jpg)

- Five enemies, each with one readable rule. The first five waves introduce them one at a time: Mite, Spinner, Lancer, Splitter, and the Warden boss with three phases.
- The score is at the top, lives are in the top-right corner, and the wave number is top left. The game-over screen shows the final score, your best, and what brought you down.
- Plain 2D canvas and ES modules, no library. Every sound is synthesised with Web Audio. It runs offline from `game/`.

## Controls

| | |
|---|---|
| Move | WASD or arrow keys (hold Shift to fly slow and see your core) |
| Shoot | hold the mouse button or Space (aims at the pointer, or at the nearest enemy with no mouse) |
| Burst | E or right click (needs 40 heat) |
| Pause / mute | P or Esc / M |

## Run it

```sh
node serve.ts                     # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in: copies game/ and screenshots/, writes dossier.json
```

The screenshots are real frames of the game. `?shot=play|boss|title|over&seed=1` plays the rules forward with the built-in autopilot (`game/src/pilot.js`) and paints that scene; `shots.json` lists them.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
