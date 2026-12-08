# Bounty checklist — “Make the best soccer game”

Bounty: `best-soccer-game-20261207-1600` · $100 · 50 places paid ·
deadline **8 Dec 2026, 16:00 UTC (23:00 WIB)** · no entry fee.

## The brief, item by item

| Brief item | Where it lives | Status |
| --- | --- | --- |
| A complete soccer game | `game/` — full match loop in `src/world.js` | ✅ |
| Runs in a desktop browser from static files, no network request | `game/index.html` + `src/*.js`, no libraries, no fetches, no audio files | ✅ |
| Played with keyboard and mouse | `src/input.js` — WASD/arrows, Space, Shift, click; P pause, M mute | ✅ |
| A pitch | `src/render.js` `drawPitch()` — striped mow, lines, boxes, arcs | ✅ |
| Two goals | `src/render.js` `drawGoal()` — posts, crossbar, net, depth | ✅ |
| Two teams | `src/config.js` `TEAM_DEFS` — Garuda FC vs Komodo FC, 4 players each | ✅ |
| A ball | `src/world.js` ball physics; `src/render.js` `drawBall()` | ✅ |
| A scoreboard and a clock | `src/render.js` `drawScoreboard()` — names, score, 02:00 countdown, “GG” | ✅ |
| A match that can end | 2:00 clock → full time; draw → golden goal; `src/world.js` `fullTime()` | ✅ |
| Its own idea, art, sounds and names | All art drawn in canvas code; all sound synthesised in `src/audio.js`; Garuda/Komodo are original names | ✅ |
| Node.js 22.18+ and a desktop browser to play-test | Tested with Node 24 and headless Chromium (see below) | ✅ |
| 3 or 4 screenshots, real renders of the game's own code | `screenshots/` — 4 JPEGs staged by `src/shots.js` from `shots.json` | ✅ (pending final capture) |
| Dossier the judge reads | `main.ts` + `vendor/makefun-game.ts` build `dossier.json` | ✅ (verified by local `main.ts` run) |

## Deliverables

- Public GitHub repository owned by the entrant's own GitHub account, created
  after the competition opened, under an OSI-approved license (MIT — `LICENSE`).
  **Still to do:** the user creates the GitHub account and repository, then the
  local repo is pushed there.
- `main.ts` at the repository root (Node 22 entrypoint the grader runs).
- `vendor/makefun-game.ts`, copied from the kit unchanged.
- `game/` — static files, `index.html` at its root.
- 3 or 4 screenshots under `screenshots/` (the first by name is the cover).
- AI coding-agent transcripts of the sessions that built it — made with the
  kit's CLI (`node cli/makefun.mjs bundle`) at submit time.

## Submission limits

At most 10 submissions a day and 20 in all; the last submission before the
deadline is the final entry, unless an earlier finished entry is picked as
final while entries are open.

## How it is judged

An AI judge compares the games two at a time by their screenshots and an
outline of their source, and entries rank by how often it picks them. The 50
highest-ranked entries share $100 (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3,
6th–14th $2, 15th–50th $1). The board's top 10 games are playable on
makefun.gg while they hold those places.

## Local verification log

- `node --check`-style import of the world in plain Node: simulation runs,
  goals happen, full time is reached (see `tools/sim-test.mjs`).
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json` with no
  refusals.
- Screenshots captured with headless Chromium from `?shot=…` scenes and
  checked under the 256 KiB cap each.
