const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Canonical server-side Cloudflare Turnstile verification (fail-closed).
 * Requires success === true, matching expectedAction, and approved result.hostname.
 */
export async function verifyTurnstileToken({
  token,
  remoteip = '',
  expectedAction = 'wa_handoff',
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const secret = String(env.TURNSTILE_SECRET || '').trim();
  const isProd = env.VERCEL_ENV === 'production';
  const expectedHostnames = new Set(
    String(env.TURNSTILE_HOSTNAMES || '')
      .split(',')
      .map((h) => h.trim())
      .filter((h) => h && !(isProd && (h === 'localhost' || h === '127.0.0.1'))),
  );

  if (
    !secret ||
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > 2048 ||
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
    if (
      result?.success === true &&
      result.action === expectedAction &&
      expectedHostnames.has(result.hostname)
    ) {
      return { ok: true };
    }
    return { ok: false };
  } catch (_) {
    return { ok: false };
  }
}
