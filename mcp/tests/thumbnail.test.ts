import { mkdtemp, readFile, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createJoydeckGameMcpServer } from '../src/server.js';

// Tiny local swatches exercise file transport. Visual quality is checked separately.
const jpg =
  '/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwC4ABUb/9k=';
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWP4f+D0/wOnGSAUAEf2CimesdmQAAAAAElFTkSuQmCC';
const webp = 'UklGRjIAAABXRUJQVlA4ICYAAABwAQCdASoCAAIAAUAmJZgCdAFAAAD++SplpEIP/4IL+IL+IK/gAA==';
const game = { title: 'Pelagos', description: 'A submarine passes a jellyfish.' };
const tweakInstruction = 'Make only the jellyfish pink.';
const result = {
  thumbnailDataUrl: 'data:image/jpeg;base64,' + jpg,
  thumbnailUrl: 'https://example.invalid/thumb-si1-x62-012345abcd.jpg',
  quality: { position: 62, warnings: ['Check portrait crop'] },
};

describe('game-thumbnail offline MCP evals', () => {
  let folder: string;
  let client: Client;
  let server: ReturnType<typeof createJoydeckGameMcpServer>;
  const request = vi.fn<typeof fetch>();
  const run = (args: Record<string, unknown>) =>
    client.callTool({
      name: 'generate_game_thumbnail',
      arguments: { ...game, ...args },
    });
  const payload = (call = 0) => JSON.parse(String(request.mock.calls[call][1]?.body));

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'joydeck-covers-'));
    vi.stubEnv('JOYDECK_FIREBASE_TOKEN', 'test-token');
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      request.mockReset().mockImplementation(async () => Response.json(result))
    );
    const [a, b] = InMemoryTransport.createLinkedPair();
    server = createJoydeckGameMcpServer();
    client = new Client({ name: 'offline-eval', version: '1' });
    await server.connect(a);
    await client.connect(b);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await client.close();
    await server.close();
    await rm(folder, { recursive: true, force: true });
  });

  it('sends game art direction and remix context to the thumbnail endpoint only', async () => {
    const remixNote = 'The reef is now frozen.';
    const visualStyle = 'Cold blue glass against dark water';
    const response = await run({ visualStyle, remixNote, genre: 'Arcade' });
    expect(response.isError).toBeFalsy();
    expect(request).toHaveBeenCalledTimes(1);
    expect(new URL(String(request.mock.calls[0][0])).pathname).toBe('/api/agent/thumbnail');
    expect(payload()).toEqual({ ...game, genre: 'Arcade', artStyle: visualStyle, remixNote });
    expect(JSON.parse((response.content as { text: string }[])[0].text).quality).toEqual(
      result.quality
    );
  });

  it.each([
    [undefined, 'screenshot', 'png', png],
    ['concept', 'concept', 'webp', webp],
    ['cover', 'cover', 'jpeg', jpg],
  ])(
    'uses %s for fresh composition without turning it into an edit',
    async (referenceMode, expected, mime, base64) => {
      const referenceImageFile = join(folder, 'input.' + mime);
      await writeFile(referenceImageFile, Buffer.from(base64!, 'base64'));
      expect((await run({ referenceMode, referenceImageFile })).isError).toBeFalsy();
      expect(payload()).toEqual({
        ...game,
        referenceMode: expected,
        referenceImageDataUrl: `data:image/${mime};base64,${base64}`,
      });
    }
  );

  it('edits the selected cover and then the selected result without sending paths or overwriting history', async () => {
    const old = join(folder, 'history.png');
    const saveOutputPath = join(folder, 'drafts', 'pink.jpg');
    await writeFile(old, Buffer.from(png, 'base64'));
    const first = await run({
      referenceImageFile: old,
      referenceMode: 'cover',
      tweakInstruction,
      saveOutputPath,
    });
    expect(first.isError).toBeFalsy();
    expect(payload()).toEqual({
      ...game,
      referenceMode: 'cover',
      tweakInstruction,
      referenceImageDataUrl: 'data:image/png;base64,' + png,
    });
    expect(await readFile(saveOutputPath, 'base64')).toBe(jpg);
    expect(await readFile(old, 'base64')).toBe(png);
    const change = 'Soften the reflection.';
    expect(
      (await run({ referenceImageFile: saveOutputPath, tweakInstruction: change })).isError
    ).toBeFalsy();
    expect(payload(1)).toEqual({
      ...game,
      referenceMode: 'cover',
      tweakInstruction: change,
      referenceImageDataUrl: result.thumbnailDataUrl,
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each(['missing', 'empty', 'disguised', 'oversized', 'directory'])(
    'blocks a %s edit file before any request',
    async (kind) => {
      const file = join(folder, 'history.jpg');
      if (kind === 'empty') await writeFile(file, '');
      if (kind === 'disguised') await writeFile(file, '<svg></svg>');
      if (kind === 'oversized') {
        await writeFile(file, Buffer.from(jpg, 'base64'));
        await truncate(file, 10 * 1024 * 1024 + 1);
      }
      expect(
        (await run({ tweakInstruction, referenceImageFile: kind === 'directory' ? folder : file }))
          .isError
      ).toBe(true);
      expect(request).not.toHaveBeenCalled();
    }
  );

  it('blocks ambiguous edit inputs and occupied output paths before dispatch', async () => {
    const file = join(folder, 'cover.jpg');
    await writeFile(file, Buffer.from(jpg, 'base64'));
    for (const args of [
      { tweakInstruction },
      { referenceMode: 'cover' },
      { tweakInstruction: '  ', referenceImageFile: file },
      { tweakInstruction, referenceMode: 'screenshot', referenceImageFile: file },
      { tweakInstruction, referenceImageFile: file, saveOutputPath: file },
    ])
      expect((await run(args)).isError).toBe(true);
    expect(request).not.toHaveBeenCalled();
    expect(await readFile(file, 'base64')).toBe(jpg);
  });

  it('supports a URL-only response without sending credentials to the image host', async () => {
    const saveOutputPath = join(folder, 'download.jpg');
    request
      .mockResolvedValueOnce(Response.json({ thumbnailUrl: result.thumbnailUrl }))
      .mockResolvedValueOnce(new Response(Buffer.from(jpg, 'base64')));
    expect((await run({ saveOutputPath })).isError).toBeFalsy();
    expect(request).toHaveBeenNthCalledWith(2, result.thumbnailUrl);
    expect(await readFile(saveOutputPath, 'base64')).toBe(jpg);
  });

  it.each([{}, { thumbnailDataUrl: 'data:image/jpeg;base64,YmFk' }])(
    'preserves the output directory on a bad result (%j)',
    async (data) => {
      const saveOutputPath = join(folder, 'bad.jpg');
      request.mockResolvedValueOnce(Response.json(data));
      expect((await run({ saveOutputPath })).isError).toBe(true);
      expect(request).toHaveBeenCalledTimes(1);
      await expect(readFile(saveOutputPath)).rejects.toMatchObject({ code: 'ENOENT' });
    }
  );

  it('does not dispatch without authentication', async () => {
    vi.stubEnv('JOYDECK_FIREBASE_TOKEN', '');
    expect((await run({})).isError).toBe(true);
    expect(request).not.toHaveBeenCalled();
  });

  it.each([400, 402, 429])('never retries a failed edit (%i) as a redraw', async (status) => {
    const file = join(folder, 'old.png');
    await writeFile(file, Buffer.from(png, 'base64'));
    request.mockResolvedValueOnce(Response.json({ error: 'Edit rejected' }, { status }));
    expect((await run({ referenceImageFile: file, tweakInstruction })).isError).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(await readFile(file, 'base64')).toBe(png);
  });
});
