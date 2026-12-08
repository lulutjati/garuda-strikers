// Garuda Strikers — the make.fun entry point (Node 22, standard library only).
//
// The game is the static site in game/: index.html plus its ES modules, no
// libraries and no network requests, playable offline in a desktop browser.
// This file hands it in: it copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the vendored make.fun
// library, the summary the judge reads.
//
// Run it locally with MAKEFUN_OUTPUT_DIR=out node main.ts (the grader runs
// it with /output instead). Serve the game with `node serve.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB
// each, at most 993 files and 48 MiB under game/, no game/ path over 1000
// bytes, and the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    // buildDossier stops at its first refusal; its message names it. The
    // grader keeps a run's output, so a local run is where you read this
    // before you submit.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
