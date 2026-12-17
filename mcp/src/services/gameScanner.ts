import fs from 'node:fs';
import path from 'node:path';

export type GameEngineId = 'threejs-rapier' | 'threejs' | 'phaser4' | 'canvas-2d' | 'unknown';

export interface WalkedFile {
  relPath: string;
  absPath: string;
  size: number;
  ext: string;
}

export interface LocalGameSummary {
  name: string;
  dir: string;
  engine: GameEngineId;
  engineLabel: string;
  fileCount: number;
  totalBytes: number;
  hasIndexHtml: boolean;
  hasBinaryAssets: boolean;
}

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.DS_Store',
  'dist',
  '.vite',
  'qa-screenshots',
  'test-results',
]);

const IGNORED_FILES = new Set([
  '.joydeck-release.json',
  '.DS_Store',
]);

export const BINARY_ASSET_EXTENSIONS = new Set([
  '.glb',
  '.gltf',
  '.bin',
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.wasm',
  '.woff2',
  '.ttf',
  '.otf',
  '.ktx2',
  '.hdr',
]);

export function walkGameFiles(gameDir: string): WalkedFile[] {
  const results: WalkedFile[] = [];
  const root = path.resolve(gameDir);

  function visit(currentDir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (IGNORED_FILES.has(entry.name)) continue;
      if (entry.name.startsWith('.') && entry.name !== '.well-known') continue;
      if (IGNORED_DIRS.has(entry.name)) continue;

      const absPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        visit(absPath);
      } else if (entry.isFile()) {
        const stat = fs.statSync(absPath);
        const relPath = path.relative(root, absPath).split(path.sep).join('/');
        results.push({
          relPath,
          absPath,
          size: stat.size,
          ext: path.extname(entry.name).toLowerCase(),
        });
      }
    }
  }

  visit(root);
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

export function detectEngineFromSource(combinedText: string): {
  engine: GameEngineId;
  engineLabel: string;
} {
  const hasThree = /\bTHREE\b|three(?:\.module)?(?:\.min)?\.js|from\s+['"]three['"]/i.test(
    combinedText
  );
  const hasRapier = /\bRAPIER\b|rapier3d/i.test(combinedText);
  const hasPhaser = /\bPhaser\b|phaser(?:\.min)?\.js/i.test(combinedText);

  if (hasThree && hasRapier) {
    return { engine: 'threejs-rapier', engineLabel: 'Three.js + Rapier (3D)' };
  }
  if (hasThree) {
    return { engine: 'threejs', engineLabel: 'Three.js (3D)' };
  }
  if (hasPhaser) {
    return { engine: 'phaser4', engineLabel: 'Phaser 4 (2D)' };
  }
  if (/getContext\(\s*['"]2d['"]\s*\)|<canvas\b/i.test(combinedText)) {
    return { engine: 'canvas-2d', engineLabel: 'HTML5 Canvas (2D)' };
  }
  return { engine: 'unknown', engineLabel: 'HTML5 Browser Game' };
}

export function inspectGameDir(gameDir: string): LocalGameSummary {
  const absDir = path.resolve(gameDir);
  const files = walkGameFiles(absDir);
  const hasIndexHtml = files.some((f) => f.relPath === 'index.html');
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const hasBinaryAssets = files.some((f) => BINARY_ASSET_EXTENSIONS.has(f.ext));

  let sampleText = '';
  for (const f of files) {
    if (f.relPath === 'index.html' || f.ext === '.js' || f.ext === '.mjs') {
      if (sampleText.length > 80_000) break;
      try {
        sampleText += '\n' + fs.readFileSync(f.absPath, 'utf8').slice(0, 20_000);
      } catch {
        // ignore unreadable files
      }
    }
  }

  const { engine, engineLabel } = detectEngineFromSource(sampleText);

  return {
    name: path.basename(absDir),
    dir: absDir,
    engine,
    engineLabel,
    fileCount: files.length,
    totalBytes,
    hasIndexHtml,
    hasBinaryAssets,
  };
}

export function scanGamesDirectory(rootDir: string): LocalGameSummary[] {
  const absRoot = path.resolve(rootDir);
  if (!fs.existsSync(absRoot)) {
    return [];
  }

  // If rootDir itself is a game directory containing index.html, return it directly.
  if (fs.existsSync(path.join(absRoot, 'index.html'))) {
    return [inspectGameDir(absRoot)];
  }

  const games: LocalGameSummary[] = [];
  const entries = fs.readdirSync(absRoot, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const subDir = path.join(absRoot, entry.name);
    if (fs.existsSync(path.join(subDir, 'index.html'))) {
      games.push(inspectGameDir(subDir));
    }
  }

  games.sort((a, b) => a.name.localeCompare(b.name));
  return games;
}
