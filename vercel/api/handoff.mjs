import {
  buildWaUrl,
  clientIp,
  jsonResponse,
  requestOrigin,
  resolveAuthSalt,
  validateHandoffPayload,
} from '../lib/domain.mjs';
import {
  checkRateLimit,
  defaultBlobStore,
  storeHandoff,
} from '../lib/store.mjs';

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
    try {
      const store = getStore(env);
      const allowed = await checkRateLimit(store, {
        scope: 'public',
        ip: clientIp(request),
        limit: 30,
        nowSec,
        salt,
      });
      if (!allowed) {
        return jsonResponse(429, { code: 'cgs_rate', message: 'Coba lagi nanti.' });
      }
      const record = await storeHandoff(store, validated, { nowSec, salt });
      return jsonResponse(200, {
        reference_code: record.reference_code,
        expires_at: record.expires_at,
        wa_url: buildWaUrl(record.reference_code, env.CGS_WA_MESSAGE),
      });
    } catch (err) {
      console.error('[cgs:handoff] storage unavailable:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Gunakan WhatsApp tanpa kode.' });
    }
  };
}

export default {
  fetch: createHandoffHandler(),
};
