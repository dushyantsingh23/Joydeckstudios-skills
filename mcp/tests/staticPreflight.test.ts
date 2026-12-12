import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, afterEach } from 'vitest';
import { validateGameBundle } from '../src/services/staticPreflight.js';
import { scanGamesDirectory } from '../src/services/gameScanner.js';
import { publishCreatorGame } from '../src/services/creatorPublishService.js';

const tempDirs: string[] = [];

function makeTempGame(files: Record<string, string | Buffer>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'joydeck-mcp-test-'));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('validateGameBundle & scanGamesDirectory', () => {
  it('validates a clean Three.js + Rapier ES module bundle with binary .glb asset', async () => {
    const dir = makeTempGame({
      'index.html': `<!doctype html><html><head><title>Ocean Test</title></head><body>
        <div id="loading-screen">Loading</div>
        <script type="module" src="src/main.js"></script>
      </body></html>`,
      'src/main.js': `const engine = { THREE: true, RAPIER: true };\nasync function boot() { return engine; }\nboot();\n`,
      'assets/models/sub.glb': Buffer.from('glTF\x02\x00\x00\x00', 'binary'),
    });

    const report = validateGameBundle(dir);
    expect(report.valid).toBe(true);
    expect(report.engine).toBe('threejs-rapier');
    expect(report.usesEsModules).toBe(true);
    expect(report.binaryAssetCount).toBe(1);
    expect(report.checks.hasLoadingScreenForHeavyAssets).toBe(true);

    const scanned = scanGamesDirectory(dir);
    expect(scanned).toHaveLength(1);
    expect(scanned[0].hasBinaryAssets).toBe(true);

    const dryRun = await publishCreatorGame({ gameDir: dir, dryRun: true });
    expect(dryRun.dryRun).toBe(true);
    expect(dryRun.slug).toBe('ocean-test');
    expect(dryRun.textFileCount).toBe(2);
    expect(dryRun.binaryAssetCount).toBe(1);
  });

  it('catches localhost leaks, missing assets, and JS syntax errors', () => {
    const dir = makeTempGame({
      'index.html': `<!doctype html><html><body>
        <script src="http://localhost:3000/bad.js"></script>
        <script src="src/missing.js"></script>
        <script src="src/broken.js"></script>
      </body></html>`,
      'src/broken.js': `function oops( { return 1;`,
    });

    const report = validateGameBundle(dir);
    expect(report.valid).toBe(false);
    expect(report.checks.noLocalhostUrls).toBe(false);
    expect(report.checks.allReferencedFilesExist).toBe(false);
    expect(report.checks.jsSyntaxClean).toBe(false);
  });
});
