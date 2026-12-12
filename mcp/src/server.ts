import fs from 'node:fs';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { scanGamesDirectory } from './services/gameScanner.js';
import { validateGameBundle } from './services/staticPreflight.js';
import { runLocalGameQa } from './services/localQaRunner.js';
import { callCreatorApiJson } from './services/creatorApiClient.js';
import { publishCreatorGame } from './services/creatorPublishService.js';

function jsonText(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

export function createJoydeckGameMcpServer(): McpServer {
  const server = new McpServer({
    name: 'joydeck-game-mcp',
    version: '1.0.0',
  });

  // 1. Offline: list_local_games
  server.tool(
    'list_local_games',
    'Scan a local directory for HTML5/Phaser/Three.js games, detect engines, count files, and measure bundle sizes (works completely offline).',
    {
      dir: z
        .string()
        .optional()
        .describe('Directory to scan (defaults to ./games if present, else current working directory).'),
    },
    async ({ dir }) => {
      const target =
        dir ||
        (fs.existsSync(path.resolve(process.cwd(), 'games'))
          ? path.resolve(process.cwd(), 'games')
          : process.cwd());
      const games = scanGamesDirectory(target);
      return jsonText({ scannedDir: path.resolve(target), count: games.length, games });
    }
  );

  // 2. Offline: validate_game_bundle
  server.tool(
    'validate_game_bundle',
    'Run static preflight checks on a local browser game directory: verifies index.html, relative asset paths, JS/ESM syntax, localhost leaks, and loading-screen readiness (works offline).',
    {
      dir: z.string().describe('Path to the local game directory containing index.html.'),
    },
    async ({ dir }) => {
      const report = validateGameBundle(dir);
      return jsonText(report);
    }
  );

  // 3. Offline: run_game_qa
  server.tool(
    'run_game_qa',
    'Serve a local browser game over an ephemeral HTTP server and run headless Playwright QA in screenshot, smoke, or dual desktop+mobile (web-mobile) mode.',
    {
      dir: z.string().describe('Path to the local game directory.'),
      mode: z
        .enum(['screenshot', 'smoke', 'web-mobile'])
        .optional()
        .default('smoke')
        .describe('QA mode: screenshot (960x540), smoke (desktop input), or web-mobile (1280x720 + 390x844).'),
      peacefulMode: z
        .boolean()
        .optional()
        .default(false)
        .describe('Set true for zen/exploration games without combat or Game Over screens.'),
      saveScreenshotPath: z
        .string()
        .optional()
        .describe('Optional file path to save the captured desktop JPEG screenshot.'),
      timeoutMs: z.number().optional().describe('Navigation timeout in milliseconds (default 25000).'),
    },
    async ({ dir, mode, peacefulMode, saveScreenshotPath, timeoutMs }) => {
      const result = await runLocalGameQa({
        gameDir: dir,
        mode,
        peacefulMode,
        saveScreenshotPath,
        timeoutMs,
      });
      const { screenshotBase64, ...summary } = result;
      const content: Array<
        { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
      > = [{ type: 'text', text: JSON.stringify(summary, null, 2) }];
      if (screenshotBase64) {
        content.push({ type: 'image', data: screenshotBase64, mimeType: 'image/jpeg' });
      }
      return { content };
    }
  );

  // 4. Cloud: search_assets
  server.tool(
    'search_assets',
    'Search the Joydeck Reusable Asset Library for 3D .glb rigs, 2D sprites, textures, and audio assets.',
    {
      query: z.string().optional().describe('Search keywords.'),
      engine: z.enum(['3d-threejs', 'deep-2d', 'all']).optional(),
      kind: z.string().optional().describe('Asset kind filter (e.g. rig-3d, sprite-2d, texture, audio).'),
      indexOnly: z.boolean().optional().describe('Return compact facet counts only.'),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ query, engine, kind, indexOnly, limit }) => {
      const endpoint = indexOnly ? '/api/assets/index' : '/api/assets';
      const res = await callCreatorApiJson(endpoint, {
        query: { q: query, engine, kind, limit },
      });
      return jsonText(res.data);
    }
  );

  // 5. Cloud: get_asset_detail
  server.tool(
    'get_asset_detail',
    'Fetch full metadata, payload URLs, and child assets for an item in the Joydeck Reusable Asset Library.',
    {
      assetId: z.string().min(1).describe('Asset ID from search_assets.'),
    },
    async ({ assetId }) => {
      const res = await callCreatorApiJson(`/api/assets/${encodeURIComponent(assetId)}`);
      return jsonText(res.data);
    }
  );

  // 6. Cloud + BYOK: generate_game_thumbnail
  server.tool(
    'generate_game_thumbnail',
    'Generate or tweak a 1280x720 game cover thumbnail via Joydeck Cloud (requires JOYDECK_FIREBASE_TOKEN and GEMINI_API_KEY).',
    {
      title: z.string().describe('Game title.'),
      description: z.string().describe('Visual description of the cover art.'),
      genre: z.string().optional(),
      visualStyle: z.string().optional(),
      tweakInstruction: z.string().optional().describe('Optional edit instruction to refine an existing cover.'),
      saveOutputPath: z.string().optional().describe('Optional local file path to save the generated JPEG.'),
    },
    async ({ title, description, genre, visualStyle, tweakInstruction, saveOutputPath }) => {
      const res = await callCreatorApiJson<{ thumbnailUrl?: string; thumbnailDataUrl?: string }>(
        '/api/agent/thumbnail',
        {
          method: 'POST',
          requireAuth: true,
          timeoutMs: 90_000,
          body: { title, description, genre, visualStyle, tweakInstruction },
        }
      );

      let savedPath: string | undefined;
      if (saveOutputPath && res.data.thumbnailUrl) {
        const imgRes = await fetch(res.data.thumbnailUrl);
        if (imgRes.ok) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          savedPath = path.resolve(saveOutputPath);
          fs.mkdirSync(path.dirname(savedPath), { recursive: true });
          fs.writeFileSync(savedPath, buf);
        }
      }

      return jsonText({ ...res.data, savedPath });
    }
  );

  // 7. Cloud + BYOK: generate_game_audio
  server.tool(
    'generate_game_audio',
    'Generate a Lyria 3.5 / ElevenLabs / DSP game music track or SFX cue and optionally save it into your local game folder.',
    {
      kind: z.enum(['music', 'sfx']).describe('Generate a music loop or sound effect.'),
      id: z.string().describe('Track or cue identifier (e.g. gameplay, boss, jump, sonar).'),
      prompt: z.string().describe('Concrete instrumentation / sonic description.'),
      genre: z.string().optional(),
      durationSec: z.number().optional().default(30),
      mode: z.enum(['classic', 'pro']).optional().default('pro'),
      saveOutputPath: z.string().optional().describe('Optional local file path (e.g. assets/audio/theme.mp3).'),
    },
    async ({ kind, id, prompt, genre, durationSec, mode, saveOutputPath }) => {
      const res = await callCreatorApiJson<{ url?: string; audioUrl?: string; dataUrl?: string }>(
        '/api/audio/regenerate',
        {
          method: 'POST',
          requireAuth: true,
          timeoutMs: 120_000,
          body: { kind, id, prompt, genre, durationSec, mode },
        }
      );

      let savedPath: string | undefined;
      const downloadUrl = res.data.audioUrl || res.data.url;
      if (saveOutputPath && downloadUrl) {
        const audioRes = await fetch(downloadUrl);
        if (audioRes.ok) {
          const buf = Buffer.from(await audioRes.arrayBuffer());
          savedPath = path.resolve(saveOutputPath);
          fs.mkdirSync(path.dirname(savedPath), { recursive: true });
          fs.writeFileSync(savedPath, buf);
        }
      }

      return jsonText({ ...res.data, savedPath });
    }
  );

  // 8. Cloud: publish_game
  server.tool(
    'publish_game',
    'Validate and publish a local game directory (HTML, JS, CSS, plus .glb/.mp3/.png/.webp/.wasm binary assets) to Joydeck Arcade using JOYDECK_FIREBASE_TOKEN.',
    {
      dir: z.string().describe('Path to the local game directory containing index.html.'),
      title: z.string().optional().describe('Catalog display title.'),
      genre: z.string().optional().describe('Game genre (e.g. Platformer, Arcade, Sandbox, Racing).'),
      description: z.string().optional().describe('Short 1-2 sentence description.'),
      controls: z.string().optional().describe('Controls hint shown in the player.'),
      slug: z.string().optional().describe('URL-safe slug for /play/<slug>.'),
      version: z.string().optional().default('v1').describe('Immutable bundle version (e.g. v1, v2).'),
      thumbnailFile: z.string().optional().describe('Optional local cover image path (.jpg/.png/.webp).'),
      dryRun: z
        .boolean()
        .optional()
        .default(false)
        .describe('Validate and preview upload counts without publishing.'),
      skipValidation: z.boolean().optional().default(false),
    },
    async (args) => {
      const result = await publishCreatorGame({
        gameDir: args.dir,
        title: args.title,
        genre: args.genre,
        description: args.description,
        controls: args.controls,
        slug: args.slug,
        version: args.version,
        thumbnailFile: args.thumbnailFile,
        dryRun: args.dryRun,
        skipValidation: args.skipValidation,
      });
      return jsonText(result);
    }
  );

  return server;
}
