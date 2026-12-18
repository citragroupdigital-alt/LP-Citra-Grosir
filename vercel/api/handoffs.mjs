import { jsonResponse } from '../lib/domain.mjs';
import {
  authorizePrivateRequest,
  defaultBlobStore,
  listHandoffs,
} from '../lib/store.mjs';

function parseSyncParams(url) {
  const afterRaw = url.searchParams.get('after_change_id') ?? '0';
  const limitRaw = url.searchParams.get('limit') ?? '100';
  if (!/^\d{1,15}$/.test(afterRaw) || !/^\d+$/.test(limitRaw)) {
    return null;
  }
  const afterChangeId = Number(afterRaw);
  const limit = Number(limitRaw);
  if (!Number.isSafeInteger(afterChangeId) || limit < 1 || limit > 100) {
    return null;
  }
  return { afterChangeId, limit };
}

/**
 * Factory for GET /wp-json/citra-handoff/v1/handoffs handler (testable seam).
 */
export function createHandoffsHandler(deps = {}) {
  const getStore = deps.getStore || defaultBlobStore;
  const now = deps.now || (() => Math.floor(Date.now() / 1000));

  return async function handoffsHandler(request) {
    const env = deps.env || process.env;
    if (request.method !== 'GET') {
      return jsonResponse(405, { code: 'cgs_method', message: 'Metode tidak diizinkan.' });
    }

    let store;
    try {
      store = getStore(env);
    } catch (err) {
      console.error('[cgs:handoffs] store init failed:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Sinkronisasi perlu diperiksa admin.' });
    }

    const denied = await authorizePrivateRequest(request, { store, nowSec: now(), env });
    if (denied) {
      return denied;
    }

    const params = parseSyncParams(new URL(request.url));
    if (!params) {
      return jsonResponse(400, { code: 'cgs_invalid', message: 'Cursor atau limit tidak valid.' });
    }

    try {
      const payload = await listHandoffs(store, params);
      return jsonResponse(200, payload);
    } catch (err) {
      console.error('[cgs:handoffs] list failed:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Sinkronisasi perlu diperiksa admin.' });
    }
  };
}

export default {
  fetch: createHandoffsHandler(),
};
