import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildCreatorApiHeaders, resolveApiBaseUrl } from '../src/services/creatorApiClient.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('buildCreatorApiHeaders & resolveApiBaseUrl', () => {
  it('prefers JOYDECK_API_TOKEN, supports JOYDECK_FIREBASE_TOKEN fallback, and NEVER forwards BYOK headers', () => {
    vi.stubEnv('JOYDECK_API_TOKEN', 'jd_0123456789abcdef01234567.secret_value');
    vi.stubEnv('JOYDECK_FIREBASE_TOKEN', 'legacy-firebase-jwt');
    vi.stubEnv('GEMINI_API_KEY', 'should-never-be-sent');
    vi.stubEnv('ELEVENLABS_API_KEY', 'should-never-be-sent');

    const { headers, authenticated } = buildCreatorApiHeaders();

    expect(authenticated).toBe(true);
    expect(headers.Authorization).toBe('Bearer jd_0123456789abcdef01234567.secret_value');
    expect(headers['x-gemini-api-key']).toBeUndefined();
    expect(headers['x-llm-api-key']).toBeUndefined();
    expect(headers['x-elevenlabs-api-key']).toBeUndefined();
    expect(headers['X-Joydeck-Service-Token']).toBeUndefined();
  });

  it('falls back to JOYDECK_FIREBASE_TOKEN when JOYDECK_API_TOKEN is unset', () => {
    vi.stubEnv('JOYDECK_API_TOKEN', '');
    vi.stubEnv('JOYDECK_FIREBASE_TOKEN', 'legacy-firebase-jwt');

    const { headers, authenticated } = buildCreatorApiHeaders();
    expect(authenticated).toBe(true);
    expect(headers.Authorization).toBe('Bearer legacy-firebase-jwt');
  });

  it('reports unauthenticated cleanly when no token is provided', () => {
    vi.stubEnv('JOYDECK_API_TOKEN', '');
    vi.stubEnv('JOYDECK_FIREBASE_TOKEN', '');

    const { headers, authenticated } = buildCreatorApiHeaders({});
    expect(authenticated).toBe(false);
    expect(headers.Authorization).toBeUndefined();
  });

  it('normalizes trailing slashes and /api suffix on JOYDECK_API_URL', () => {
    expect(resolveApiBaseUrl('https://joydeckstudios.com/api/')).toBe('https://joydeckstudios.com');
    expect(resolveApiBaseUrl('https://joydeckstudios.com/api')).toBe('https://joydeckstudios.com');
    expect(resolveApiBaseUrl('http://127.0.0.1:8080/')).toBe('http://127.0.0.1:8080');
  });
});
