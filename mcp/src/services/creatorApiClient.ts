export const DEFAULT_AGENT_API_URL =
  process.env.JOYDECK_API_URL ||
  process.env.JOYDECK_AGENT_API_URL ||
  'https://joydeck-game-agent-w2kptbrfvq-uc.a.run.app';

export const DEFAULT_WEB_ORIGIN =
  process.env.JOYDECK_WEB_ORIGIN || 'https://joydeckstudios.com';

export interface CreatorApiAuthOptions {
  agentApiUrl?: string;
  apiToken?: string;
  /** @deprecated Prefer `apiToken` / `JOYDECK_API_TOKEN` (`jd_...`). Kept for backward compatibility. */
  firebaseToken?: string;
  timeoutMs?: number;
}

export interface CreatorApiResponse<T = unknown> {
  data: T;
  status: number;
  durationMs: number;
  authenticated: boolean;
}

export function resolveApiBaseUrl(override?: string): string {
  const raw = (
    override ||
    process.env.JOYDECK_API_URL ||
    process.env.JOYDECK_AGENT_API_URL ||
    DEFAULT_AGENT_API_URL
  )
    .trim()
    .replace(/\/+$/, '');
  // Allow users to configure either https://joydeckstudios.com or https://joydeckstudios.com/api
  return raw.replace(/\/api$/i, '');
}

export function buildCreatorApiHeaders(
  options: CreatorApiAuthOptions = {},
  extraHeaders: Record<string, string> = {}
): { headers: Record<string, string>; authenticated: boolean; baseUrl: string } {
  const baseUrl = resolveApiBaseUrl(options.agentApiUrl);
  const token = (
    options.apiToken ||
    options.firebaseToken ||
    process.env.JOYDECK_API_TOKEN ||
    process.env.JOYDECK_FIREBASE_TOKEN ||
    ''
  ).trim();

  const headers: Record<string, string> = {
    ...extraHeaders,
  };

  let authenticated = false;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    authenticated = true;
  }

  // Note: Joydeck uses managed credits and actively rejects BYOK headers (400 HOSTED_ONLY).
  // Never forward x-gemini-api-key, x-llm-api-key, or x-elevenlabs-api-key.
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
      'Missing JOYDECK_API_TOKEN. Open https://joydeckstudios.com -> Credits -> Developer Tokens to create a scoped jd_... token (with "publish" and/or "ai" scopes) and set JOYDECK_API_TOKEN in your MCP config.'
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
      const errObj = typeof parsed === 'object' && parsed ? (parsed as Record<string, unknown>) : {};
      const errCode = typeof errObj.errorCode === 'string'
        ? errObj.errorCode
        : typeof errObj.code === 'string'
          ? errObj.code
          : '';
      const errMsg =
        typeof errObj.error === 'string'
          ? errObj.error
          : typeof errObj.message === 'string'
            ? errObj.message
            : text.slice(0, 300);

      let hint = '';
      if (res.status === 401 || res.status === 403) {
        hint =
          ' Check that JOYDECK_API_TOKEN is a valid, unrevoked jd_... token with the required scope ("publish" or "ai") from https://joydeckstudios.com -> Credits -> Developer Tokens.';
      } else if (errCode === 'STALE_RELEASE' || res.status === 409) {
        hint = ' Run game_pull first to fetch the latest live release and a fresh receipt before retrying game_update.';
      }
      const codePrefix = errCode ? `[${errCode}] ` : '';
      throw new Error(
        `Joydeck API ${method} ${normalizedPath} failed (${res.status}): ${codePrefix}${errMsg}${hint}`
      );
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
