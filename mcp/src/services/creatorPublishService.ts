import fs from 'node:fs';
import path from 'node:path';
import {
  BINARY_ASSET_EXTENSIONS,
  walkGameFiles,
} from './gameScanner.js';
import { validateGameBundle } from './staticPreflight.js';
import {
  callCreatorApiJson,
  DEFAULT_WEB_ORIGIN,
  type CreatorApiAuthOptions,
} from './creatorApiClient.js';

export interface CreatorPublishOptions extends CreatorApiAuthOptions {
  gameDir: string;
  title?: string;
  genre?: string;
  description?: string;
  controls?: string;
  slug?: string;
  version?: string;
  thumbnailFile?: string;
  dryRun?: boolean;
  skipValidation?: boolean;
}

export interface CreatorPublishResult {
  dryRun: boolean;
  slug: string;
  version: string;
  title: string;
  engine: string;
  textFileCount: number;
  binaryAssetCount: number;
  totalBytes: number;
  playUrl: string;
  arcadeUrl: string;
  thumbnailUrl?: string;
  warnings: string[];
}

const COVER_CANDIDATES = [
  'thumbnail.jpg',
  'thumbnail.jpeg',
  'thumbnail.png',
  'thumbnail.webp',
  'cover.jpg',
  'cover.jpeg',
  'cover.png',
  'cover.webp',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'untitled-game';
}

function extractHtmlTitle(html: string): string {
  const m = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  return m ? m[1].trim() : '';
}

function readThumbnailAsDataUrl(absPath: string): string {
  const ext = path.extname(absPath).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : 'image/jpeg';
  const b64 = fs.readFileSync(absPath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

export async function publishCreatorGame(
  options: CreatorPublishOptions
): Promise<CreatorPublishResult> {
  const absDir = path.resolve(options.gameDir);
  const validation = validateGameBundle(absDir);

  if (!options.skipValidation && !validation.valid) {
    const summary = validation.errors.map((e) => `[${e.code}] ${e.message}`).join('; ');
    throw new Error(`Bundle validation failed: ${summary}`);
  }

  const indexHtmlPath = path.join(absDir, 'index.html');
  const htmlCode = fs.readFileSync(indexHtmlPath, 'utf8');
  const title = (options.title || extractHtmlTitle(htmlCode) || path.basename(absDir)).trim();
  const slug = slugify(options.slug || title);
  const version = (options.version || 'v1').replace(/[^a-zA-Z0-9_-]/g, '') || 'v1';

  const walked = walkGameFiles(absDir);
  const textFiles: Record<string, string> = {};
  const binaryAssets: Array<{ path: string; base64: string }> = [];

  for (const file of walked) {
    if (file.relPath === 'index.html' || file.relPath === 'manifest.json') continue;
    if (BINARY_ASSET_EXTENSIONS.has(file.ext)) {
      binaryAssets.push({
        path: file.relPath,
        base64: fs.readFileSync(file.absPath).toString('base64'),
      });
    } else {
      textFiles[file.relPath] = fs.readFileSync(file.absPath, 'utf8');
    }
  }

  let thumbnailDataUrl: string | undefined;
  if (options.thumbnailFile) {
    const thumbAbs = path.resolve(options.thumbnailFile);
    if (fs.existsSync(thumbAbs)) {
      thumbnailDataUrl = readThumbnailAsDataUrl(thumbAbs);
    }
  } else {
    for (const candidate of COVER_CANDIDATES) {
      const candidatePath = path.join(absDir, candidate);
      if (fs.existsSync(candidatePath)) {
        thumbnailDataUrl = readThumbnailAsDataUrl(candidatePath);
        break;
      }
    }
  }

  const warnings = validation.warnings.map((w) => `[${w.code}] ${w.message}`);
  const arcadeUrl = `${DEFAULT_WEB_ORIGIN.replace(/\/+$/, '')}/play/${slug}`;

  if (options.dryRun) {
    return {
      dryRun: true,
      slug,
      version,
      title,
      engine: validation.engineLabel,
      textFileCount: Object.keys(textFiles).length + 1,
      binaryAssetCount: binaryAssets.length,
      totalBytes: validation.totalBytes,
      playUrl: `(dry-run) https://storage.googleapis.com/joydeck-prod-games/games/${slug}/${version}/index.html`,
      arcadeUrl,
      warnings,
    };
  }

  const bundleRes = await callCreatorApiJson<{
    playUrl: string;
    thumbnailUrl?: string;
    storagePrefix: string;
    sourcePath: string;
  }>('/api/games/publish-bundle', {
    ...options,
    method: 'POST',
    requireAuth: true,
    timeoutMs: 120_000,
    body: {
      gameId: slug,
      version,
      htmlCode,
      files: textFiles,
      binaryAssets,
      thumbnailDataUrl,
    },
  });

  await callCreatorApiJson('/api/games', {
    ...options,
    method: 'POST',
    requireAuth: true,
    body: {
      id: slug,
      title,
      genre: options.genre || 'Arcade',
      description: options.description || `${title} — browser game published via joydeck-game-mcp.`,
      controls: options.controls || 'Keyboard / Mouse',
      externalPath: bundleRes.data.playUrl,
      sourcePath: bundleRes.data.sourcePath,
      thumbnailDataUrl: bundleRes.data.thumbnailUrl || '',
      buildMode: validation.engine.startsWith('threejs') ? '3d-threejs' : 'deep-2d',
    },
  });

  return {
    dryRun: false,
    slug,
    version,
    title,
    engine: validation.engineLabel,
    textFileCount: Object.keys(textFiles).length + 1,
    binaryAssetCount: binaryAssets.length,
    totalBytes: validation.totalBytes,
    playUrl: bundleRes.data.playUrl,
    arcadeUrl,
    thumbnailUrl: bundleRes.data.thumbnailUrl,
    warnings,
  };
}
