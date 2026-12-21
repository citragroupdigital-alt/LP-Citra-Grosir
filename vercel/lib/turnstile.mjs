const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const LOOPBACK_HOSTS = new Set(['localhost', 'localhost.', '127.0.0.1', '::1', '[::1]']);

export const TURNSTILE_ACTION = 'wa_handoff';
export const TURNSTILE_MAX_TOKEN_LEN = 2048;

/**
 * Canonical server-side Cloudflare Turnstile verification (fail-closed).
 * Requires success === true, matching expectedAction, and approved result.hostname.
 */
export async function verifyTurnstileToken({
  token,
  remoteip = '',
  expectedAction = TURNSTILE_ACTION,
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const secret = String(env.TURNSTILE_SECRET || '').trim();
  const isProd = env.VERCEL_ENV === 'production';
  const expectedHostnames = new Set(
    String(env.TURNSTILE_HOSTNAMES || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter((h) => h && !(isProd && LOOPBACK_HOSTS.has(h))),
  );

  if (
    !secret ||
    typeof token !== 'string' ||
    token.trim().length === 0 ||
    token.length > TURNSTILE_MAX_TOKEN_LEN ||
    expectedHostnames.size === 0
  ) {
    return { ok: false };
  }

  try {
    const res = await fetchImpl(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret,
        response: token,
        ...(remoteip && remoteip !== 'unknown' ? { remoteip } : {}),
      }),
    });
    if (!res.ok) {
      return { ok: false };
    }
    const result = await res.json();
    const returnedHost = typeof result?.hostname === 'string' ? result.hostname.trim().toLowerCase() : '';
    if (
      result?.success === true &&
      result.action === expectedAction &&
      expectedHostnames.has(returnedHost)
    ) {
      return { ok: true };
    }
    return { ok: false };
  } catch (_) {
    return { ok: false };
  }
}
