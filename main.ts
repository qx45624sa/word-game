// Wordforge entry point.
//
// This program hands the game in: it copies the playable game and its
// screenshots into the output directory, then writes the dossier the
// judge reads, built from exactly those copied files.
//
// Run it from the repository root, for example:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader the output directory defaults to /output.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the directory this file lives in, so the
// program works no matter which directory it is launched from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyFresh(name) {
  const destination = join(outputDir, name);
  rmSync(destination, { recursive: true, force: true });
  cpSync(join(repoRoot, name), destination, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyFresh('game');
copyFresh('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
