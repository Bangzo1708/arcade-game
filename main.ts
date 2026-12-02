// EMBERFALL — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the hand-in
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR anywhere else) and
// writes /output/dossier.json with the vendored make.fun library, which is
// the summary the judge reads. The copy is byte for byte: the program never
// edits, generates or reorders a file, so running it twice writes the same
// bytes twice.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts   # then open http://localhost:8080 to play the game

import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where the repository lives, and where the hand-in goes.
const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The scorer's own caps, as the kit's gate states them: the dossier text cap
// shapes the bytes, the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface HandedFile {
  rel: string;
  bytes: number;
}

// Walk one directory tree into another, file by file, and remember what
// landed. Symlinks and special files are refused: game/ holds plain files.
function handInTree(srcDir: string, dstDir: string, relBase: string, out: HandedFile[]): void {
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    const rel = relBase === '' ? entry.name : `${relBase}/${entry.name}`;
    const st = lstatSync(src);
    if (st.isDirectory()) {
      handInTree(src, dst, rel, out);
    } else if (st.isFile()) {
      copyFileSync(src, dst);
      out.push({ rel, bytes: st.size });
    } else {
      throw new Error(`refusing ${rel}: not a plain file or directory`);
    }
  }
}

// A plain-language report of every cap the hand-in would break, so a local
// run shows all of them at once instead of buildDossier stopping at the first.
function findBreaks(gameFiles: HandedFile[], shotFiles: HandedFile[]): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');
  const gameCap = caps.game_max_files ?? 993;
  if (gameFiles.length > gameCap) {
    problems.push(`game/ holds ${fmt(gameFiles.length)} files (max ${fmt(gameCap)})`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  const bytesCap = caps.game_max_bytes ?? 50331648;
  if (gameBytes > bytesCap) {
    problems.push(`game/ comes to ${fmt(gameBytes)} bytes (max ${fmt(bytesCap)})`);
  }
  for (const f of gameFiles) {
    if (Buffer.byteLength(f.rel) > GAME_PATH_MAX_BYTES) {
      problems.push(`game/${f.rel} is a path of ${fmt(Buffer.byteLength(f.rel))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
    }
  }
  const index = gameFiles.find((f) => f.rel === 'index.html');
  if (!index) problems.push('game/index.html is missing');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  if (shotFiles.length === 0) problems.push('screenshots/ holds no image');
  if (shotFiles.length > DOSSIER_MAX_IMAGES) {
    problems.push(`screenshots/ holds ${shotFiles.length} files (max ${fmt(DOSSIER_MAX_IMAGES)})`);
  }
  for (const f of shotFiles) {
    if (f.bytes > DOSSIER_MAX_BYTES) {
      problems.push(`screenshots/${f.rel} is ${fmt(f.bytes)} bytes (max ${fmt(DOSSIER_MAX_BYTES)})`);
    }
    const head = readFileSync(join(outDir, 'screenshots', f.rel)).subarray(0, 3);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${f.rel} is neither a PNG nor a JPEG`);
  }
  return problems;
}

// Write the dossier, reporting every violation at once when it is refused.
function handInDossier(gameFiles: HandedFile[], shotFiles: HandedFile[]): boolean {
  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    for (const p of findBreaks(gameFiles, shotFiles)) console.error(`  - ${p}`);
    return false;
  }
}

mkdirSync(outDir, { recursive: true });
const gameFiles: HandedFile[] = [];
handInTree(join(repoRoot, 'game'), join(outDir, 'game'), '', gameFiles);
const shotFiles: HandedFile[] = [];
handInTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), '', shotFiles);

if (!handInDossier(gameFiles, shotFiles)) {
  process.exitCode = 1;
} else {
  const totalGameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  console.log(
    `EMBERFALL handed in: ${gameFiles.length} game files (${totalGameBytes.toLocaleString('en-US')} bytes), ` +
    `${shotFiles.length} screenshots, dossier.json written to ${join(outDir, 'dossier.json')}`,
  );
}
