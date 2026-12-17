import crypto from 'node:crypto';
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

export const RELEASE_LINK_FILENAME = '.joydeck-release.json';

export interface LocalReleaseLink {
  gameId: string;
  slug: string;
  arcadeUrl: string;
  playUrl: string;
  liveReleaseNumber: number;
  baseRelease?: number;
  receipt?: string;
  series?: string | null;
  lastPulledAt?: string;
  lastPublishedAt?: string;
}

export interface CreatorPublishOptions extends CreatorApiAuthOptions {
  gameDir: string;
  title?: string;
  genre?: string;
  description?: string;
  controls?: string;
  slug?: string;
  notes?: string;
  hidden?: boolean;
  thumbnailFile?: string;
  requestId?: string;
  dryRun?: boolean;
  skipValidation?: boolean;
}

export interface CreatorPublishResult {
  dryRun: boolean;
  gameId: string;
  slug: string;
  title: string;
  engine: string;
  liveReleaseNumber: number;
  textFileCount: number;
  binaryAssetCount: number;
  totalBytes: number;
  playUrl: string;
  arcadeUrl: string;
  thumbnailUrl?: string;
  releaseLinkFile?: string;
  warnings: string[];
}

export interface CreatorPullOptions extends CreatorApiAuthOptions {
  gameDir: string;
  gameId?: string;
  writeFiles?: boolean;
}

export interface CreatorPullResult {
  gameId: string;
  baseRelease: number;
  receiptSaved: boolean;
  releaseLinkFile: string;
  remoteFileCount: number;
  remoteBinaryAssetCount: number;
  writtenFiles: number;
  drift: {
    unchanged: string[];
    modifiedLocally: string[];
    onlyLocal: string[];
    onlyRemote: string[];
  };
}

export interface CreatorUpdateOptions extends CreatorApiAuthOptions {
  gameDir: string;
  gameId?: string;
  baseRelease?: number;
  receipt?: string;
  notes?: string;
  title?: string;
  genre?: string;
  description?: string;
  controls?: string;
  slug?: string;
  hidden?: boolean;
  startNewLeaderboard?: boolean;
  thumbnailFile?: string;
  requestId?: string;
  dryRun?: boolean;
  skipValidation?: boolean;
}

export interface CreatorUpdateResult {
  dryRun: boolean;
  gameId: string;
  slug: string;
  liveReleaseNumber: number;
  startNewLeaderboard: boolean;
  textFileCount: number;
  binaryAssetCount: number;
  totalBytes: number;
  playUrl: string;
  arcadeUrl: string;
  thumbnailUrl?: string;
  releaseLinkFile: string;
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
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'untitled-game'
  );
}

function sha256(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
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

export function readReleaseLink(gameDir: string): LocalReleaseLink | null {
  const linkPath = path.join(path.resolve(gameDir), RELEASE_LINK_FILENAME);
  if (!fs.existsSync(linkPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(linkPath, 'utf8')) as LocalReleaseLink;
  } catch {
    return null;
  }
}

export function writeReleaseLink(gameDir: string, link: LocalReleaseLink): string {
  const linkPath = path.join(path.resolve(gameDir), RELEASE_LINK_FILENAME);
  fs.writeFileSync(linkPath, JSON.stringify(link, null, 2) + '\n', 'utf8');
  return linkPath;
}

function collectBundlePayload(
  absDir: string,
  options: { thumbnailFile?: string; skipValidation?: boolean }
) {
  const validation = validateGameBundle(absDir);
  if (!options.skipValidation && !validation.valid) {
    const summary = validation.errors.map((e) => `[${e.code}] ${e.message}`).join('; ');
    throw new Error(`Bundle validation failed: ${summary}`);
  }

  const indexHtmlPath = path.join(absDir, 'index.html');
  const htmlCode = fs.readFileSync(indexHtmlPath, 'utf8');
  const walked = walkGameFiles(absDir);
  const textFiles: Record<string, string> = {};
  const binaryAssets: Array<{ path: string; base64: string }> = [];

  for (const file of walked) {
    if (
      file.relPath === 'index.html' ||
      file.relPath === 'manifest.json' ||
      file.relPath === RELEASE_LINK_FILENAME
    ) {
      continue;
    }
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
    if (!fs.existsSync(thumbAbs)) {
      throw new Error(`Thumbnail file not found: ${thumbAbs}`);
    }
    thumbnailDataUrl = readThumbnailAsDataUrl(thumbAbs);
  } else {
    for (const candidate of COVER_CANDIDATES) {
      const candidatePath = path.join(absDir, candidate);
      if (fs.existsSync(candidatePath)) {
        thumbnailDataUrl = readThumbnailAsDataUrl(candidatePath);
        break;
      }
    }
  }

  return {
    validation,
    htmlCode,
    textFiles,
    binaryAssets,
    thumbnailDataUrl,
    warnings: validation.warnings.map((w) => `[${w.code}] ${w.message}`),
  };
}

interface GameApiResponse {
  ok?: boolean;
  id?: string;
  releaseNumber?: number;
  game?: {
    id?: string;
    slug?: string;
    externalPath?: string;
    thumbnailDataUrl?: string;
    liveReleaseNumber?: number;
  };
}

export async function publishCreatorGame(
  options: CreatorPublishOptions
): Promise<CreatorPublishResult> {
  const absDir = path.resolve(options.gameDir);
  const { validation, htmlCode, textFiles, binaryAssets, thumbnailDataUrl, warnings } =
    collectBundlePayload(absDir, options);

  const title = (options.title || extractHtmlTitle(htmlCode) || path.basename(absDir)).trim();
  const slug = slugify(options.slug || title);
  const webOrigin = DEFAULT_WEB_ORIGIN.replace(/\/+$/, '');
  const arcadeUrl = `${webOrigin}/play/${slug}`;

  if (options.dryRun) {
    return {
      dryRun: true,
      gameId: slug,
      slug,
      title,
      engine: validation.engineLabel,
      liveReleaseNumber: 1,
      textFileCount: Object.keys(textFiles).length + 1,
      binaryAssetCount: binaryAssets.length,
      totalBytes: validation.totalBytes,
      playUrl: `(dry-run) ${arcadeUrl}`,
      arcadeUrl,
      warnings,
    };
  }

  const requestId = options.requestId || `mcp-pub-${crypto.randomUUID()}`;
  const res = await callCreatorApiJson<GameApiResponse>('/api/games', {
    ...options,
    method: 'POST',
    requireAuth: true,
    timeoutMs: 120_000,
    body: {
      title,
      genre: options.genre || 'Arcade',
      description:
        options.description || `${title} — browser game published via joydeck-game-mcp.`,
      controls: options.controls || 'Keyboard / Mouse',
      ...(options.slug ? { slug } : {}),
      ...(options.notes ? { notes: options.notes } : {}),
      ...(typeof options.hidden === 'boolean' ? { hidden: options.hidden } : {}),
      htmlCode,
      files: textFiles,
      binaryAssets,
      ...(thumbnailDataUrl ? { thumbnailDataUrl } : {}),
      buildMode: validation.engine.startsWith('threejs') ? '3d-threejs' : 'deep-2d',
      requestId,
    },
  });

  const game = res.data.game || {};
  const gameId = String(game.id || res.data.id || slug);
  const finalSlug = String(game.slug || gameId);
  const finalArcadeUrl = `${webOrigin}/play/${finalSlug}`;
  const playUrl = String(game.externalPath || finalArcadeUrl);
  const liveReleaseNumber = Number(game.liveReleaseNumber || res.data.releaseNumber || 1);

  const releaseLinkFile = writeReleaseLink(absDir, {
    gameId,
    slug: finalSlug,
    arcadeUrl: finalArcadeUrl,
    playUrl,
    liveReleaseNumber,
    lastPublishedAt: new Date().toISOString(),
  });

  return {
    dryRun: false,
    gameId,
    slug: finalSlug,
    title,
    engine: validation.engineLabel,
    liveReleaseNumber,
    textFileCount: Object.keys(textFiles).length + 1,
    binaryAssetCount: binaryAssets.length,
    totalBytes: validation.totalBytes,
    playUrl,
    arcadeUrl: finalArcadeUrl,
    thumbnailUrl: game.thumbnailDataUrl || undefined,
    releaseLinkFile,
    warnings,
  };
}

interface PullApiResponse {
  gameId: string;
  baseRelease: number;
  receipt: string;
  series?: string | null;
  files?: Record<string, string>;
  binaryAssets?: Array<{ path: string; base64: string }>;
  fileHashes?: Record<string, string>;
}

export async function pullCreatorGame(options: CreatorPullOptions): Promise<CreatorPullResult> {
  const absDir = path.resolve(options.gameDir);
  const existingLink = readReleaseLink(absDir);
  const gameId = (options.gameId || existingLink?.gameId || '').trim();
  if (!gameId) {
    throw new Error(
      `Missing gameId. Pass gameId explicitly or publish the game first to create ${RELEASE_LINK_FILENAME}.`
    );
  }

  const res = await callCreatorApiJson<PullApiResponse>(
    `/api/games/${encodeURIComponent(gameId)}/releases/pull`,
    {
      ...options,
      method: 'POST',
      requireAuth: true,
      timeoutMs: 90_000,
      body: {},
    }
  );

  const pulled = res.data;
  const remoteFiles = pulled.files || {};
  const remoteBinaries = pulled.binaryAssets || [];
  const remoteHashes: Record<string, string> = { ...(pulled.fileHashes || {}) };

  if (Object.keys(remoteHashes).length === 0) {
    for (const [rel, content] of Object.entries(remoteFiles)) {
      remoteHashes[rel] = sha256(content);
    }
    for (const bin of remoteBinaries) {
      remoteHashes[bin.path] = sha256(Buffer.from(bin.base64, 'base64'));
    }
  }

  // Compute local hashes before optionally writing files
  const localHashes: Record<string, string> = {};
  if (fs.existsSync(absDir)) {
    for (const f of walkGameFiles(absDir)) {
      if (f.relPath === RELEASE_LINK_FILENAME || f.relPath === 'manifest.json') continue;
      localHashes[f.relPath] = sha256(fs.readFileSync(f.absPath));
    }
  }

  const unchanged: string[] = [];
  const modifiedLocally: string[] = [];
  const onlyLocal: string[] = [];
  const onlyRemote: string[] = [];

  for (const [rel, rHash] of Object.entries(remoteHashes)) {
    if (!(rel in localHashes)) {
      onlyRemote.push(rel);
    } else if (localHashes[rel] === rHash) {
      unchanged.push(rel);
    } else {
      modifiedLocally.push(rel);
    }
  }
  for (const rel of Object.keys(localHashes)) {
    if (!(rel in remoteHashes)) {
      onlyLocal.push(rel);
    }
  }

  let writtenFiles = 0;
  if (options.writeFiles) {
    fs.mkdirSync(absDir, { recursive: true });
    for (const [rel, content] of Object.entries(remoteFiles)) {
      const target = path.resolve(absDir, rel);
      if (!target.startsWith(absDir)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, 'utf8');
      writtenFiles++;
    }
    for (const bin of remoteBinaries) {
      const target = path.resolve(absDir, bin.path);
      if (!target.startsWith(absDir)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, Buffer.from(bin.base64, 'base64'));
      writtenFiles++;
    }
  } else {
    fs.mkdirSync(absDir, { recursive: true });
  }

  const webOrigin = DEFAULT_WEB_ORIGIN.replace(/\/+$/, '');
  const slug = existingLink?.slug || gameId;
  const releaseLinkFile = writeReleaseLink(absDir, {
    gameId: pulled.gameId || gameId,
    slug,
    arcadeUrl: existingLink?.arcadeUrl || `${webOrigin}/play/${slug}`,
    playUrl: existingLink?.playUrl || `${webOrigin}/play/${slug}`,
    liveReleaseNumber: pulled.baseRelease,
    baseRelease: pulled.baseRelease,
    receipt: pulled.receipt,
    series: pulled.series ?? existingLink?.series ?? null,
    lastPulledAt: new Date().toISOString(),
    lastPublishedAt: existingLink?.lastPublishedAt,
  });

  return {
    gameId: pulled.gameId || gameId,
    baseRelease: pulled.baseRelease,
    receiptSaved: Boolean(pulled.receipt),
    releaseLinkFile,
    remoteFileCount: Object.keys(remoteFiles).length,
    remoteBinaryAssetCount: remoteBinaries.length,
    writtenFiles,
    drift: {
      unchanged: unchanged.sort(),
      modifiedLocally: modifiedLocally.sort(),
      onlyLocal: onlyLocal.sort(),
      onlyRemote: onlyRemote.sort(),
    },
  };
}

export async function updateCreatorGame(
  options: CreatorUpdateOptions
): Promise<CreatorUpdateResult> {
  const absDir = path.resolve(options.gameDir);
  const existingLink = readReleaseLink(absDir);
  const gameId = (options.gameId || existingLink?.gameId || '').trim();
  const baseRelease = options.baseRelease ?? existingLink?.baseRelease;
  const receipt = (options.receipt || existingLink?.receipt || '').trim();

  if (!gameId) {
    throw new Error(
      `Missing gameId. Pass gameId explicitly or run pull_game first to link this directory via ${RELEASE_LINK_FILENAME}.`
    );
  }
  if (!receipt || !Number.isSafeInteger(baseRelease)) {
    throw new Error(
      `Missing pull receipt or baseRelease for "${gameId}". Run pull_game first so Joydeck can verify you are updating from the latest live release.`
    );
  }

  const { validation, htmlCode, textFiles, binaryAssets, thumbnailDataUrl, warnings } =
    collectBundlePayload(absDir, options);

  const webOrigin = DEFAULT_WEB_ORIGIN.replace(/\/+$/, '');
  const slug = options.slug ? slugify(options.slug) : existingLink?.slug || gameId;
  const arcadeUrl = `${webOrigin}/play/${slug}`;
  const startNewLeaderboard = Boolean(options.startNewLeaderboard);
  const linkPath = path.join(absDir, RELEASE_LINK_FILENAME);

  if (options.dryRun) {
    return {
      dryRun: true,
      gameId,
      slug,
      liveReleaseNumber: Number(baseRelease) + 1,
      startNewLeaderboard,
      textFileCount: Object.keys(textFiles).length + 1,
      binaryAssetCount: binaryAssets.length,
      totalBytes: validation.totalBytes,
      playUrl: existingLink?.playUrl || `(dry-run) ${arcadeUrl}`,
      arcadeUrl,
      releaseLinkFile: linkPath,
      warnings,
    };
  }

  const endpoint = startNewLeaderboard
    ? `/api/games/${encodeURIComponent(gameId)}/new-competition`
    : `/api/games/${encodeURIComponent(gameId)}`;

  const requestId = options.requestId || `mcp-upd-${crypto.randomUUID()}`;
  const res = await callCreatorApiJson<GameApiResponse>(endpoint, {
    ...options,
    method: 'PATCH',
    requireAuth: true,
    timeoutMs: 120_000,
    body: {
      baseRelease,
      receipt,
      ...(options.notes !== undefined ? { notes: options.notes } : {}),
      ...(options.title ? { title: options.title } : {}),
      ...(options.genre ? { genre: options.genre } : {}),
      ...(options.description ? { description: options.description } : {}),
      ...(options.controls ? { controls: options.controls } : {}),
      ...(options.slug ? { slug } : {}),
      ...(typeof options.hidden === 'boolean' ? { hidden: options.hidden } : {}),
      htmlCode,
      files: textFiles,
      binaryAssets,
      ...(thumbnailDataUrl ? { thumbnailDataUrl } : {}),
      buildMode: validation.engine.startsWith('threejs') ? '3d-threejs' : 'deep-2d',
      requestId,
    },
  });

  const game = res.data.game || {};
  const finalSlug = String(game.slug || slug);
  const finalArcadeUrl = `${webOrigin}/play/${finalSlug}`;
  const playUrl = String(game.externalPath || existingLink?.playUrl || finalArcadeUrl);
  const liveReleaseNumber = Number(
    game.liveReleaseNumber || res.data.releaseNumber || Number(baseRelease) + 1
  );

  // Clear consumed single-use receipt and record updated release number.
  const releaseLinkFile = writeReleaseLink(absDir, {
    gameId,
    slug: finalSlug,
    arcadeUrl: finalArcadeUrl,
    playUrl,
    liveReleaseNumber,
    series: existingLink?.series ?? null,
    lastPulledAt: existingLink?.lastPulledAt,
    lastPublishedAt: new Date().toISOString(),
  });

  return {
    dryRun: false,
    gameId,
    slug: finalSlug,
    liveReleaseNumber,
    startNewLeaderboard,
    textFileCount: Object.keys(textFiles).length + 1,
    binaryAssetCount: binaryAssets.length,
    totalBytes: validation.totalBytes,
    playUrl,
    arcadeUrl: finalArcadeUrl,
    thumbnailUrl: game.thumbnailDataUrl || undefined,
    releaseLinkFile,
    warnings,
  };
}
