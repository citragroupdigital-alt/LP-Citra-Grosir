import {
  buildWaUrl,
  clientIp,
  jsonResponse,
  requestOrigin,
  resolveAuthSalt,
  validateHandoffPayload,
} from '../lib/domain.mjs';
import {
  defaultBlobStore,
  storeHandoff,
} from '../lib/store.mjs';

const SYMBOL_FOR_REQ_CONTEXT = Symbol.for('@vercel/request-context');

function resolveWaitUntil(explicitWaitUntil) {
  if (typeof explicitWaitUntil === 'function') return explicitWaitUntil;
  const ctxWaitUntil = globalThis[SYMBOL_FOR_REQ_CONTEXT]?.get?.()?.waitUntil;
  return typeof ctxWaitUntil === 'function' ? ctxWaitUntil : null;
}

/**
 * Factory for POST /wp-json/citra-handoff/v1/handoff handler (testable seam).
 */
export function createHandoffHandler(deps = {}) {
  const getStore = deps.getStore || defaultBlobStore;
  const now = deps.now || (() => Math.floor(Date.now() / 1000));

  return async function handoffHandler(request) {
    const env = deps.env || process.env;
    if (request.method !== 'POST') {
      return jsonResponse(405, { code: 'cgs_method', message: 'Metode tidak diizinkan.' });
    }

    const expectedOrigin = requestOrigin(request);
    const origin = request.headers.get('origin') || '';
    const contentType = request.headers.get('content-type') || '';
    const rawBody = await request.text();

    if (
      origin !== expectedOrigin ||
      !contentType.toLowerCase().startsWith('application/json') ||
      Buffer.byteLength(rawBody, 'utf8') > 8192
    ) {
      return jsonResponse(403, { code: 'cgs_request', message: 'Request tidak valid.' });
    }

    const salt = resolveAuthSalt(env);
    if (salt.length < 16) {
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Gunakan WhatsApp tanpa kode.' });
    }

    let parsedBody;
    try {
      parsedBody = JSON.parse(rawBody || '{}');
    } catch (_) {
      return jsonResponse(400, { code: 'cgs_invalid', message: 'Data handoff tidak valid.' });
    }

    let validated;
    try {
      validated = validateHandoffPayload(parsedBody, env);
    } catch (_) {
      return jsonResponse(400, { code: 'cgs_invalid', message: 'Data handoff tidak valid.' });
    }

    const nowSec = now();
    const waitUntilFn = resolveWaitUntil(deps.waitUntil);
    const defer = waitUntilFn
      ? (promise) => {
          waitUntilFn(
            promise.catch((err) => {
              console.error('[cgs:handoff:bg] persist failed:', err?.code || err?.name || 'error');
            }),
          );
          return Promise.resolve();
        }
      : undefined;

    try {
      const store = getStore(env);
      const record = await storeHandoff(store, validated, {
        nowSec,
        salt,
        ip: clientIp(request),
        publicLimit: 30,
        defer,
      });
      return jsonResponse(200, {
        reference_code: record.reference_code,
        expires_at: record.expires_at,
        wa_url: buildWaUrl(record.reference_code, env.CGS_WA_MESSAGE),
      });
    } catch (err) {
      if (err?.code === 'rate_limited') {
        return jsonResponse(429, { code: 'cgs_rate', message: 'Coba lagi nanti.' });
      }
      console.error('[cgs:handoff] storage unavailable:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Gunakan WhatsApp tanpa kode.' });
    }
  };
}

export default {
  fetch: createHandoffHandler(),
};
