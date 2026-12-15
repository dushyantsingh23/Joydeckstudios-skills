import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { callCreatorApiJson } from './creatorApiClient.js';

export const thumbnailSchema = {
  title: z.string().trim().min(1).describe('Game title for context only.'),
  description: z
    .string()
    .trim()
    .min(1)
    .describe('One recognizable moment of play, including the subject and action.'),
  genre: z.string().optional(),
  visualStyle: z
    .string()
    .optional()
    .describe('Game palette, materials, light and mood within the Arcade sculpted style.'),
  remixNote: z.string().trim().max(260).optional().describe('What changed in the remix.'),
  referenceImageFile: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('Local PNG, JPEG or WebP to send to Joydeck. Required for edits.'),
  referenceMode: z
    .enum(['screenshot', 'concept', 'cover'])
    .optional()
    .describe(
      'Use screenshot or concept for generation, cover for edits. Defaults to cover with a tweak and screenshot otherwise.'
    ),
  tweakInstruction: z
    .string()
    .trim()
    .min(1)
    .max(260)
    .optional()
    .describe('Change to the selected cover. Omit for a fresh composition.'),
  saveOutputPath: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('New local path for the generated JPEG.'),
};

type ThumbnailInput = z.infer<z.ZodObject<typeof thumbnailSchema>>;

async function readReference(file: string) {
  const info = await stat(file);
  if (!info.isFile() || !info.size || info.size > 10 * 1024 * 1024) {
    throw new Error('Select a nonempty reference image up to 10 MiB.');
  }
  const bytes = await readFile(file);
  const header = bytes.subarray(0, 12);
  let mime: string;
  if (header.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    mime = 'image/png';
  } else if (header.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) {
    mime = 'image/jpeg';
  } else if (header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8) === 'WEBP') {
    mime = 'image/webp';
  } else {
    throw new Error('Select a PNG, JPEG or WebP reference image.');
  }
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

export async function generateGameThumbnail(input: ThumbnailInput) {
  const {
    referenceImageFile,
    referenceMode,
    tweakInstruction,
    saveOutputPath,
    visualStyle,
    ...game
  } = input;
  if (tweakInstruction && (!referenceImageFile || (referenceMode && referenceMode !== 'cover'))) {
    throw new Error(
      'An edit requires the selected cover file. Omit the tweak for a fresh composition.'
    );
  }
  if (referenceMode && !referenceImageFile) {
    throw new Error('Provide the reference image file for this mode.');
  }

  const referenceImageDataUrl = referenceImageFile
    ? await readReference(referenceImageFile)
    : undefined;
  const savedPath = saveOutputPath && path.resolve(saveOutputPath);
  if (savedPath) {
    // Fail before spending credits. Exclusive creation below also protects against races.
    const existing = await stat(savedPath).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== 'ENOENT') throw err;
    });
    if (existing) throw new Error('Choose a new output path to preserve the existing file.');
    await mkdir(path.dirname(savedPath), { recursive: true });
  }

  const { data } = await callCreatorApiJson<{ thumbnailUrl?: string; thumbnailDataUrl?: string }>(
    '/api/agent/thumbnail',
    {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 90_000,
      body: {
        ...game,
        artStyle: visualStyle,
        tweakInstruction,
        referenceImageDataUrl,
        referenceMode: referenceImageFile
          ? (referenceMode ?? (tweakInstruction ? 'cover' : 'screenshot'))
          : undefined,
      },
    }
  );

  if (!data.thumbnailUrl && !data.thumbnailDataUrl) throw new Error('Joydeck returned no cover.');
  if (savedPath) {
    const source = data.thumbnailDataUrl || data.thumbnailUrl!;
    const prefix = 'data:image/jpeg;base64,';
    let bytes: Buffer;
    if (source.startsWith(prefix)) {
      bytes = Buffer.from(source.slice(prefix.length), 'base64');
    } else {
      const response = await fetch(source);
      if (!response.ok) throw new Error(`Cover download failed (${response.status}).`);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    if (bytes.length < 4 || bytes.readUIntBE(0, 3) !== 0xffd8ff) {
      throw new Error('Joydeck returned an invalid JPEG.');
    }
    await writeFile(savedPath, bytes, { flag: 'wx' });
  }
  return { ...data, savedPath };
}
