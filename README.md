# Garuda Strikers — 3v3 Arcade Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lulutjati/garuda-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lulutjati/garuda-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original arcade soccer game that plays offline in a desktop
browser from its own files. Built for the make.fun bounty **“Make the best
soccer game”** (`best-soccer-game-20261207-1600`).

**Garuda FC (red) vs Komodo FC (green)**, under the lights: a two-minute
match, a roaring crowd, golden goal if it ends level.

## Play it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in a desktop browser. No build step, no
libraries, no network requests — the game is plain HTML, CSS and ES modules.

## How to play

| Input | Does |
| --- | --- |
| WASD / arrow keys | Move your player (gold ring). Auto-switches to the Garuda player nearest the ball. |
| Space | Shoot at goal — or tackle when an opponent has the ball. |
| Shift | Sprint. |
| Click | Pass / shoot toward the pointer — or send your player there when you don't have the ball. |
| P / Esc | Pause. M: mute. |

The match lasts **2:00**. Most goals wins; a draw goes to **golden goal**
(next goal wins). Full time shows the result plus shots, saves and
possession, and Space starts a rematch.

## What is in the game

- **A real match, not a toy:** 4v4 (keeper + three outfield players a side),
  dribbling, shooting, tackling, keeper saves and clearances, kick-offs after
  every goal, a running clock and golden-goal overtime.
- **Teammates and opponents with a plan:** formation spots, support runs,
  pressing, goal-side marking, keepers who track the ball and rush out.
- **A stadium at night:** striped pitch, penalty boxes and arcs, nets,
  a 1,100-strong crowd that waves when a goal goes in, floodlight glow,
  sprint dust, goal confetti and a live scoreboard.
- **Sound, synthesised:** kick thumps, whistles and a goal cheer, all made
  with the Web Audio API — no audio files.
- **Deterministic replays:** `?seed=N` fixes the match, and
  `?shot=start|play|goal|end&seed=N` stages the four screenshot scenes by
  playing the real rules forward with an autopilot.

## Files

- `main.ts` — the entrypoint the grader runs; copies `game/` and
  `screenshots/` to the output and writes `dossier.json` (kit glue, as
  supplied in the bounty kit).
- `vendor/makefun-game.ts` — make.fun's game library, copied unchanged from the kit.
- `game/` — the playable game as static files (`index.html` + `src/*.js`).
- `screenshots/` — 4 real renders of the game's own code (start, play, goal,
  full time). See `shots.json` for the scene behind each one.
- `serve.ts` — a tiny static server for local play-testing (kit file).
- `BOUNTY.md` — the brief, mapped to the code, checklist by checklist.

## License

MIT — see `LICENSE`.
