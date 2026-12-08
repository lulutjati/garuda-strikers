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
| 3 or 4 screenshots, real renders of the game's own code | `screenshots/` — 4 JPEGs staged by `src/shots.js` from `shots.json` | ✅ (captured 8 Dec 2026 ~08:10 UTC, all under 256 KiB) |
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
  kit's CLI (`node cli/makefun.mjs bundle`) at submit time. **State 8 Dec
  2026 ~08:13 UTC:** `../transcripts.tar.gz` (379 KB) is built from the one
  Muse app session that wrote this entry (446 lines, 113 turns) and passes
  every transcript check except `thinking_priced` — it carries 0 usage rows,
  because Muse writes a turn's usage rows to `muse.db` only when the turn
  ends. Before submitting, a follow-up run must copy the rows out of
  `muse.db` (agent_id `9019ba5a-65c4-476a-a6fd-ea020ffde101`) and re-bundle
  with `--muse-usage`; see "Usage rows" below. A one-off cron is scheduled
  for 09:00 UTC 8 Dec 2026 to do exactly that.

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

- Simulation (`tools/sim-test.mjs`, 8 seeds, 8 Dec 2026 ~08:12 UTC): every
  seed reaches full time with goals on both sides (5–11 goals, first goal
  within ~50 s). Fixed along the way: repeated goals during celebration,
  players pushed off the pitch, keeper deadlock, kickoff shot firing from
  the same Space press that starts the game, and a kickoff grace period
  that expired during the kickoff pause instead of during play.
- Interactive play-test (`tools/playtest.mjs`, headless Chromium): title →
  Space kicks off → clock runs, controlled player moves with WASD, pause
  (P) and resume work, zero page errors. A keyboard-input diagnostic
  (`tools/diag-input.mjs`) confirmed the ball stays glued to the kickoff
  carrier while D+W is held through the 1.2 s grace period.
- Screenshots (`tools/shoot.mjs`, Playwright + the headless Chromium shell
  Remotion cached): 4 JPEGs in `screenshots/` (114 / 100 / 97 / 89 KiB,
  all under the 256 KiB cap), visually checked — title, live play, GOAL!
  banner, full-time screen with stats. The clock now sits in its own dark
  pill under the scoreboard so it stays readable over the crowd.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json`
  (611,448 bytes, schema `makefun/dossier/v1`, 4 images) with no refusals.
  `main.ts` was rewritten in the agent's own words (the kit starter's
  copy failed the check's `thinking_reproduces`: the entrypoint must be
  the agent's own writing); `vendor/makefun-game.ts` stays byte-for-byte
  the kit's, as required.
- Kit check (`node cli/makefun.mjs check --repo entry --transcripts
  transcripts.tar.gz`, 8 Dec 2026 08:13 UTC): **14 passed, 1 failed, 6
  skipped, 5 checked at submission.** The one failure is
  `thinking_priced` (0 usage rows — see below). Everything else passes,
  including `thinking_reproduces` (98.2% authored, entrypoint 18 authored
  lines), `thinking_revised`, `thinking_own_work`, `license_osi`,
  `entrypoint`, `dossier_size`, `competition_open`, `snapshot`.
- Git: local repo committed, HEAD `3e40bf8` ("Write main.ts in our own
  words so the entrypoint is the agent's own work"), clean tree, `out/`
  ignored. Not pushed anywhere yet — there is no remote.

## Usage rows (the one remaining gate)

`thinking_priced` needs at least 1 usage row on the Muse app session.
Muse writes a turn's usage rows to `muse.db` only when the turn ends, so
they cannot be attached from the turn that built the entry. In a later
turn, after this one has ended:

1. Find `muse.db` (it was not under `/home/hatch` while this turn ran;
   look for it where the Muse app keeps it) and run, with
   `sqlite3` (or Python's `sqlite3`), replacing `<agent_id>` with
   `9019ba5a-65c4-476a-a6fd-ea020ffde101`:
   `SELECT u.agent_id AS agent_id, u.message_id AS message_id, u.created_at AS created_at, u.input_tokens AS input_tokens, u.output_tokens AS output_tokens, a.model AS model FROM agent.agent_message_token_usage u JOIN agent.agents a ON a.agent_id = u.agent_id WHERE u.agent_id IN ('<agent_id>') ORDER BY u.created_at DESC LIMIT 500`
   Write the rows it returns to a file unchanged, one JSON object per
   line, e.g. `../muse-usage.jsonl`.
2. Re-bundle, from `~/workspace/bounties/soccer-game/`:
   `node best-soccer-game-20261207-1600-kit/cli/makefun.mjs bundle --repo entry --out transcripts.tar.gz --prompt-file prompt.txt --prompt-origin scheduled --prompt-via "scheduled proactivity run on 8 Dec 2026 07:42 UTC that resumed the user's instruction to enter an open bounty" --mcp none --provider meta --model muse-spark-1.3 --harness Muse --effort default --muse-usage muse-usage.jsonl`
3. Re-check:
   `node best-soccer-game-20261207-1600-kit/cli/makefun.mjs check --kit best-soccer-game-20261207-1600-kit --repo entry --transcripts transcripts.tar.gz`
   Expect 15 passed, 0 failed (only the 5 at-submission checks remain).
   The bundle is rebuilt from the same session, so the commit does not
   change; do not commit `transcripts.tar.gz` or `muse-usage.jsonl` into
   the entry repo (they live beside it).

- **Check 8 Dec 2026 ~08:45 UTC (proactivity research run, ahead of the
  09:00 UTC cron): `muse.db` was NOT found.** Searched the whole
  filesystem (`find / -name muse.db`, plus `/home/hatch/agents`,
  `~/.cache`, `~/.local/share`, `/opt/muse`) — zero hits. The building
  session's file
  (`/home/hatch/agents/agent-9019ba5a-65c4-476a-a6fd-ea020ffde101/sessions/9019ba5a-65c4-476a-a6fd-ea020ffde101.jsonl`,
  503 lines) holds only cumulative `tokens_before`/`tokens_after`
  counters, not per-message usage rows — and the kit forbids typing,
  estimating or rounding counts, so no rows can be reconstructed from
  it. The 09:00 UTC cron will re-verify, but on this evidence the
  re-bundle cannot supply usage rows. Per the kit's own text
  (`MUSE_TAIL_RULE_WORDS`), `makefun submit` refuses this recording
  alone before uploading anything, since an entry of Muse app sessions
  with no usage row fails `thinking_priced` at every level. The kit's
  prescribed remedy is to record the build again with the recorder
  witnessing until its last turn ends, and submit that recording
  (optionally named beside this one with `--recording <this
  id>,<the other's id>`). That is now the critical path alongside the
  user's GitHub + make.fun sign-in steps below, with the deadline
  16:00 UTC / 23:00 WIB the same day.

- **Follow-up 8 Dec 2026 ~08:57 UTC (09:00 UTC cron run): usage rows
  FOUND and re-bundled — `thinking_priced` now passes.** No `muse.db`
  file exists anywhere on disk (re-checked: `find / -name muse.db`,
  `/home/hatch/agents`, `~/.cache`, `~/.local/share` — zero hits), but
  the same data is queryable through the Muse app's database interface,
  and the SELECT for agent `9019ba5a-65c4-476a-a6fd-ea020ffde101`
  returned **1 row**, written unchanged to
  `~/workspace/bounties/soccer-game/muse-usage.jsonl`:
  message `d71a141e-f709-4d15-a148-a1549ba29aff`, created_at 1796717720
  (2026-12-08T08:15:20Z), input_tokens 14,923,407, output_tokens
  100,710, model `ipnext/avocado-5.17-v2`. Re-bundled with
  `--muse-usage muse-usage.jsonl`: new `transcripts.tar.gz` is
  **752,135 bytes** (sha256
  `1cfa2fec9b1b1ffc656686e4fdf715f814e90304931e6b24da81d118491d0229`),
  6 sessions, 1 usage row attached to the building session. Re-check:
  **15 passed, 0 failed, 6 skipped, 5 checked at submission** — exactly
  as expected; `thinking_priced` passes ("1 usage record, each priced
  to a known model"). Note: the bundle warns 5 of the 6 sessions have no
  usage rows attached (their turns' rows are not in the export), but the
  gate only needs at least 1 row, which the building session supplies.
  Nothing committed, pushed, submitted, or paid; the 5 at-submission
  checks still need the user's GitHub repo and make.fun sign-in below.

## Still to do before submitting (needs the user)

1. The user creates a GitHub account (Android) and a **new public**
   repository, created after the competition opened (7 Dec 2026 16:00
   UTC); then the local repo is pushed there (HEAD `3e40bf8`).
2. The user signs in to make.fun with Phantom and connects the assistant
   (`node cli/makefun.mjs login` prints an approval link + code; the user
   approves it on make.fun while signed in). The payout wallet is the
   user's Phantom address `E7jxouUQPZDjsTCp4LdQe7kX5eB423UQEWbC8r3Jz9yi`.
3. Submit before **8 Dec 2026 16:00 UTC (23:00 WIB)** with the kit CLI
   and the fresh `transcripts.tar.gz`. The 5 at-submission checks
   (`repo_public`, `repo_owner`, `repo_created_after_open`,
   `commit_in_repo`, `duplicate_snapshot`) are verified by the site then.
   If the make.fun account has no GitHub login linked, commit
   `.makefun/owner.json` containing `{"wallet": "<the wallet address>"}`.
4. Pinball remains the fallback (deadline 11 Dec 2026 23:00 WIB, $1 fee,
   Pintu SOL withdrawal hold until ~10 Dec 2026).
