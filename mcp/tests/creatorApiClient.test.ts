import { describe, expect, it } from 'vitest';
import { buildCreatorApiHeaders } from '../src/services/creatorApiClient.js';

describe('buildCreatorApiHeaders', () => {
  it('attaches Bearer Firebase token and BYOK headers without any gcloud dependency', () => {
    const { headers, authenticated } = buildCreatorApiHeaders({
      firebaseToken: 'test-firebase-jwt',
      geminiApiKey: 'test-gemini-key',
      elevenLabsApiKey: 'test-eleven-key',
    });

    expect(authenticated).toBe(true);
    expect(headers.Authorization).toBe('Bearer test-firebase-jwt');
    expect(headers['x-gemini-api-key']).toBe('test-gemini-key');
    expect(headers['x-llm-api-key']).toBe('test-gemini-key');
    expect(headers['x-elevenlabs-api-key']).toBe('test-eleven-key');
    expect(headers['X-Joydeck-Service-Token']).toBeUndefined();
  });

  it('reports unauthenticated cleanly when no token is provided', () => {
    const prev = process.env.JOYDECK_FIREBASE_TOKEN;
    delete process.env.JOYDECK_FIREBASE_TOKEN;
    try {
      const { headers, authenticated } = buildCreatorApiHeaders({});
      expect(authenticated).toBe(false);
      expect(headers.Authorization).toBeUndefined();
    } finally {
      if (prev !== undefined) process.env.JOYDECK_FIREBASE_TOKEN = prev;
    }
  });
});
