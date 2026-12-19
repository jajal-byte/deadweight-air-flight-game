// DEADWEIGHT AIR hand-in program (Node 22+, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; it plays offline with keyboard and mouse, no build step).
// This program copies game/ and screenshots/ beside this file into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with buildDossier from the vendored make.fun library, so
// the judge reads exactly the files this repository ships.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and the game tree limits (993 entries, 48 MiB, paths of
// at most 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  // Deterministic by construction: the same repository always produces the
  // same bytes here, which the two-run hash check before submitting relies on.
  console.log(`DEADWEIGHT AIR: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`DEADWEIGHT AIR: dossier refused — ${err.message}`);
    console.error('Fix the named file (screenshot size/count or game tree cap) and run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
