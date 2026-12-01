// VOLT HARVEST — the hand-in program (Node 22, standard library only).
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

interface CopiedFile {
  rel: string;
  bytes: number;
}

// Copy one directory tree into another, file by file, and remember what was
// copied. Symlinks and special files are refused: game/ holds plain files.
function copyTree(srcDir: string, dstDir: string, relBase: string): CopiedFile[] {
  const copied: CopiedFile[] = [];
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    const rel = relBase === '' ? entry.name : `${relBase}/${entry.name}`;
    const st = lstatSync(src);
    if (st.isDirectory()) {
      copied.push(...copyTree(src, dst, rel));
    } else if (st.isFile()) {
      copyFileSync(src, dst);
      copied.push({ rel, bytes: st.size });
    } else {
      throw new Error(`refusing ${rel}: not a plain file or directory`);
    }
  }
  return copied;
}

// A plain-language report of every cap the hand-in would break, so a local
// run shows all of them at once instead of buildDossier stopping at the first.
function listViolations(gameFiles: CopiedFile[], shotFiles: CopiedFile[]): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');
  if (gameFiles.length > (caps.game_max_files ?? 993)) {
    problems.push(`game/ holds ${fmt(gameFiles.length)} files (max ${fmt(caps.game_max_files ?? 993)})`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) {
    problems.push(`game/ comes to ${fmt(gameBytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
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
    problems.push(`screenshots/ holds ${shotFiles.length} files (max ${DOSSIER_MAX_IMAGES})`);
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
// Returns true when dossier.json was written.
function writeDossier(gameFiles: CopiedFile[], shotFiles: CopiedFile[]): boolean {
  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const problems = listViolations(gameFiles, shotFiles);
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    for (const p of problems) console.error(`  - ${p}`);
    return false;
  }
}

mkdirSync(outDir, { recursive: true });
const gameFiles = copyTree(join(repoRoot, 'game'), join(outDir, 'game'), '');
const shotFiles = copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), '');

if (!writeDossier(gameFiles, shotFiles)) {
  process.exitCode = 1;
} else {
  const totalGameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  console.log(
    `VOLT HARVEST handed in: ${gameFiles.length} game files (${totalGameBytes.toLocaleString('en-US')} bytes), ` +
    `${shotFiles.length} screenshots, dossier.json written to ${join(outDir, 'dossier.json')}`,
  );
}
