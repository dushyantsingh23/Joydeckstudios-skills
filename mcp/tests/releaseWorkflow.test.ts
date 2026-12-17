import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { walkGameFiles } from '../src/services/gameScanner.js';
import {
  publishCreatorGame,
  pullCreatorGame,
  readReleaseLink,
  RELEASE_LINK_FILENAME,
  updateCreatorGame,
} from '../src/services/creatorPublishService.js';

const tempDirs: string[] = [];

function makeTempGame(files: Record<string, string | Buffer>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'joydeck-release-test-'));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
  return dir;
}

describe('publish_game -> pull_game -> update_game release workflow', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('JOYDECK_API_TOKEN', 'jd_0123456789abcdef01234567.test_secret_value_1234567890');
    vi.stubEnv('GEMINI_API_KEY', 'must-not-leak-to-headers');
    vi.stubGlobal('fetch', fetchMock.mockReset());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it('publishes via POST /api/games, pulls receipt via /releases/pull, and updates via PATCH /api/games/:id', async () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const dir = makeTempGame({
      'index.html': `<!doctype html><html><head><title>Orbit Runner</title></head><body><script src="src/main.js"></script></body></html>`,
      'src/main.js': `console.log("v1");\n`,
      'assets/icon.png': pngBytes,
    });

    // 1. Live publish via POST /api/games
    fetchMock.mockResolvedValueOnce(
      Response.json({
        ok: true,
        id: 'orbit-runner',
        releaseNumber: 1,
        game: {
          id: 'orbit-runner',
          slug: 'orbit-runner',
          externalPath: 'https://storage.googleapis.com/joydeck/games/orbit-runner/v1/index.html',
          liveReleaseNumber: 1,
        },
      })
    );

    const pub = await publishCreatorGame({
      gameDir: dir,
      title: 'Orbit Runner',
      genre: 'Arcade',
      hidden: true,
      notes: 'Initial release',
    });

    expect(pub.dryRun).toBe(false);
    expect(pub.gameId).toBe('orbit-runner');
    expect(pub.liveReleaseNumber).toBe(1);
    expect(pub.binaryAssetCount).toBe(1);
    expect(pub.releaseLinkFile).toBe(path.join(dir, RELEASE_LINK_FILENAME));

    const [pubUrl, pubInit] = fetchMock.mock.calls[0];
    expect(new URL(String(pubUrl)).pathname).toBe('/api/games');
    expect(pubInit?.method).toBe('POST');
    const pubHeaders = pubInit?.headers as Record<string, string>;
    expect(pubHeaders.Authorization).toContain('Bearer jd_');
    expect(pubHeaders['x-gemini-api-key']).toBeUndefined();
    const pubBody = JSON.parse(String(pubInit?.body));
    expect(pubBody.hidden).toBe(true);
    expect(pubBody.notes).toBe('Initial release');
    expect(pubBody.binaryAssets).toEqual([
      { path: 'assets/icon.png', base64: pngBytes.toString('base64') },
    ]);

    // .joydeck-release.json must never be included in walked upload files
    expect(walkGameFiles(dir).some((f) => f.relPath === RELEASE_LINK_FILENAME)).toBe(false);

    // 2. Trying update_game BEFORE pull_game fails clearly
    await expect(updateCreatorGame({ gameDir: dir, notes: 'Too early' })).rejects.toThrow(
      /Run pull_game first/
    );

    // 3. Pull latest release & receipt
    fetchMock.mockResolvedValueOnce(
      Response.json({
        gameId: 'orbit-runner',
        baseRelease: 1,
        receipt: 'rcpt-uuid-1234',
        series: 'series-1',
        files: {
          'index.html': `<!doctype html><html><head><title>Orbit Runner</title></head><body><script src="src/main.js"></script></body></html>`,
          'src/main.js': `console.log("v1");\n`,
        },
        binaryAssets: [{ path: 'assets/icon.png', base64: pngBytes.toString('base64') }],
      })
    );

    // Edit local file before pulling to verify drift detection
    fs.writeFileSync(path.join(dir, 'src/main.js'), `console.log("v2");\n`);

    const pulled = await pullCreatorGame({ gameDir: dir });
    expect(pulled.gameId).toBe('orbit-runner');
    expect(pulled.baseRelease).toBe(1);
    expect(pulled.receiptSaved).toBe(true);
    expect(pulled.drift.modifiedLocally).toEqual(['src/main.js']);
    expect(pulled.drift.unchanged).toEqual(['assets/icon.png', 'index.html']);

    const savedLink = readReleaseLink(dir);
    expect(savedLink?.receipt).toBe('rcpt-uuid-1234');
    expect(savedLink?.baseRelease).toBe(1);

    // 4. Update live release via PATCH /api/games/orbit-runner
    fetchMock.mockResolvedValueOnce(
      Response.json({
        ok: true,
        id: 'orbit-runner',
        releaseNumber: 2,
        game: {
          id: 'orbit-runner',
          slug: 'orbit-runner',
          externalPath: 'https://storage.googleapis.com/joydeck/games/orbit-runner/v2/index.html',
          liveReleaseNumber: 2,
        },
      })
    );

    const updated = await updateCreatorGame({
      gameDir: dir,
      notes: 'Add turbo boost',
    });

    expect(updated.dryRun).toBe(false);
    expect(updated.liveReleaseNumber).toBe(2);
    expect(updated.startNewLeaderboard).toBe(false);
    const [updUrl, updInit] = fetchMock.mock.calls[2];
    expect(new URL(String(updUrl)).pathname).toBe('/api/games/orbit-runner');
    expect(updInit?.method).toBe('PATCH');
    const updBody = JSON.parse(String(updInit?.body));
    expect(updBody.baseRelease).toBe(1);
    expect(updBody.receipt).toBe('rcpt-uuid-1234');
    expect(updBody.notes).toBe('Add turbo boost');

    // Consumed single-use receipt must be cleared after update
    const linkAfter = readReleaseLink(dir);
    expect(linkAfter?.liveReleaseNumber).toBe(2);
    expect(linkAfter?.receipt).toBeUndefined();
  });

  it('routes startNewLeaderboard updates to /new-competition', async () => {
    const dir = makeTempGame({
      'index.html': `<!doctype html><html><body><canvas></canvas></body></html>`,
    });

    fetchMock.mockResolvedValueOnce(
      Response.json({
        ok: true,
        id: 'season-game',
        releaseNumber: 3,
        game: { id: 'season-game', slug: 'season-game', liveReleaseNumber: 3 },
      })
    );

    const res = await updateCreatorGame({
      gameDir: dir,
      gameId: 'season-game',
      baseRelease: 2,
      receipt: 'rcpt-season',
      notes: 'Season 2 reset',
      startNewLeaderboard: true,
    });

    expect(res.startNewLeaderboard).toBe(true);
    expect(res.liveReleaseNumber).toBe(3);
    expect(new URL(String(fetchMock.mock.calls[0][0])).pathname).toBe(
      '/api/games/season-game/new-competition'
    );
  });
});
