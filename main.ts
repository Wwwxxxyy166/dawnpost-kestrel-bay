// Dawnpost: Rings over Kestrel Bay — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json there with
// the vendored make.fun library, exactly as the competition requires.
// Play locally with `node serve.ts`, then open http://localhost:8080.
// Screenshots live in screenshots/ (01-flight is the cover); ?shot=flight,
// ?shot=cockpit, ?shot=landing and ?shot=title open preset scenes of the
// same game for re-shooting them.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text, at most 4 screenshots of 256 KiB each,
// and the game tree limits that share /output's overall entry cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyIntoOutput('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('Dawnpost: game/, screenshots/ and dossier.json written to', outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Dawnpost: no dossier.json written:', err.message);
  process.exitCode = 1;
}
