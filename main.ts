// Kiln Rush — the make.fun hand-in program (Node 22, standard library only).
//
// What it does: copies this repository's game/ (plain static files that
// play offline in a desktop browser) and screenshots/ into the output
// directory, then writes /output/dossier.json with the vendored make.fun
// library, using the same caps the sealed scorer checks against.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts` (http://localhost:8080).
//
// Playtest note (2026-12-03, headless Chromium, local serve): the game
// loads with 0 console errors and 0 failed requests; driving 3 s from
// the grid reaches top speed with the AI field still within a few
// car lengths; crossing the line increments the lap and finishing lap 3
// opens the results panel. This program was re-run after those fixes
// and still writes an identical dossier shape.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer enforces: 160 KiB of dossier text, at most 4
// screenshots of 256 KiB each, game/ under 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
