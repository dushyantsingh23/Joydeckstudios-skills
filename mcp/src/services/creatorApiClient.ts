export const DEFAULT_AGENT_API_URL =
  process.env.JOYDECK_AGENT_API_URL || 'https://joydeck-game-agent-w2kptbrfvq-uc.a.run.app';

export const DEFAULT_WEB_ORIGIN =
  process.env.JOYDECK_WEB_ORIGIN || 'https://joydeckstudios.com';

export interface CreatorApiAuthOptions {
  agentApiUrl?: string;
  firebaseToken?: string;
  geminiApiKey?: string;
  elevenLabsApiKey?: string;
  timeoutMs?: number;
}

export interface CreatorApiResponse<T = unknown> {
  data: T;
  status: number;
  durationMs: number;
  authenticated: boolean;
}

export function resolveApiBaseUrl(override?: string): string {
  return (override || DEFAULT_AGENT_API_URL).replace(/\/+$/, '');
}

export function buildCreatorApiHeaders(
  options: CreatorApiAuthOptions = {},
  extraHeaders: Record<string, string> = {}
): { headers: Record<string, string>; authenticated: boolean; baseUrl: string } {
  const baseUrl = resolveApiBaseUrl(options.agentApiUrl);
  const firebaseToken = (
    options.firebaseToken ||
    process.env.JOYDECK_FIREBASE_TOKEN ||
    ''
  ).trim();

  const headers: Record<string, string> = {
    ...extraHeaders,
  };

  let authenticated = false;
  if (firebaseToken) {
    headers.Authorization = `Bearer ${firebaseToken}`;
    authenticated = true;
  }

  const geminiApiKey = (
    options.geminiApiKey ||
    process.env.JOYDECK_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    ''
  ).trim();
  if (geminiApiKey) {
    headers['x-gemini-api-key'] = geminiApiKey;
    headers['x-llm-api-key'] = geminiApiKey;
  }

  const elevenLabsApiKey = (
    options.elevenLabsApiKey ||
    process.env.JOYDECK_ELEVENLABS_API_KEY ||
    process.env.ELEVENLABS_API_KEY ||
    ''
  ).trim();
  if (elevenLabsApiKey) {
    headers['x-elevenlabs-api-key'] = elevenLabsApiKey;
  }

  return { headers, authenticated, baseUrl };
}

export async function callCreatorApiJson<T = unknown>(
  endpointPath: string,
  options: CreatorApiAuthOptions & {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    query?: Record<string, string | number | boolean | undefined | null>;
    body?: Record<string, unknown>;
    requireAuth?: boolean;
  } = {}
): Promise<CreatorApiResponse<T>> {
  const start = Date.now();
  const method = options.method || 'GET';
  const { headers, authenticated, baseUrl } = buildCreatorApiHeaders(
    options,
    options.body !== undefined ? { 'Content-Type': 'application/json' } : {}
  );

  if (options.requireAuth && !authenticated) {
    throw new Error(
      'Missing JOYDECK_FIREBASE_TOKEN. Sign in at https://joydeckstudios.com and set JOYDECK_FIREBASE_TOKEN in your MCP env to use creator cloud publishing.'
    );
  }

  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 60_000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url.toString(), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed: unknown = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }

    if (!res.ok) {
      const errMsg =
        typeof parsed === 'object' && parsed && 'error' in parsed
          ? String((parsed as { error?: unknown }).error)
          : text.slice(0, 300);
      throw new Error(`Joydeck API ${method} ${normalizedPath} failed (${res.status}): ${errMsg}`);
    }

    return {
      data: parsed as T,
      status: res.status,
      durationMs: Date.now() - start,
      authenticated,
    };
  } finally {
    clearTimeout(timer);
  }
}
