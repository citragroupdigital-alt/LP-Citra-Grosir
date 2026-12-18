import {
  jsonResponse,
  parseReferenceCode,
  parseUtcIso,
} from '../lib/domain.mjs';
import {
  authorizePrivateRequest,
  defaultBlobStore,
  lookupReconcile,
} from '../lib/store.mjs';

function validateReconcileBatch(rawBody, parsedBody, nowSec) {
  if (Buffer.byteLength(rawBody, 'utf8') > 32768) {
    return null;
  }
  if (
    !parsedBody ||
    typeof parsedBody !== 'object' ||
    Array.isArray(parsedBody) ||
    !Array.isArray(parsedBody.purchases) ||
    parsedBody.purchases.length > 100
  ) {
    return null;
  }

  const items = [];
  for (const purchase of parsedBody.purchases) {
    if (
      !purchase ||
      typeof purchase !== 'object' ||
      Array.isArray(purchase) ||
      !parseReferenceCode(purchase.reference_code) ||
      !Number.isSafeInteger(purchase.key) ||
      purchase.key < 2
    ) {
      return null;
    }
    let paidSec;
    try {
      paidSec = parseUtcIso(purchase.paid_at);
    } catch (_) {
      return null;
    }
    if (paidSec > nowSec) {
      return null;
    }
    items.push({
      key: purchase.key,
      referenceCode: purchase.reference_code,
      paidSec,
    });
  }
  return items;
}

/**
 * Factory for POST /wp-json/citra-handoff/v1/reconcile handler (testable seam).
 */
export function createReconcileHandler(deps = {}) {
  const getStore = deps.getStore || defaultBlobStore;
  const now = deps.now || (() => Math.floor(Date.now() / 1000));

  return async function reconcileHandler(request) {
    const env = deps.env || process.env;
    if (request.method !== 'POST') {
      return jsonResponse(405, { code: 'cgs_method', message: 'Metode tidak diizinkan.' });
    }

    const nowSec = now();
    let store;
    try {
      store = getStore(env);
    } catch (err) {
      console.error('[cgs:reconcile] store init failed:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Rekonsiliasi belum berhasil.' });
    }

    const denied = await authorizePrivateRequest(request, { store, nowSec, env });
    if (denied) {
      return denied;
    }

    const rawBody = await request.text();
    let parsedBody;
    try {
      parsedBody = JSON.parse(rawBody || '{}');
    } catch (_) {
      return jsonResponse(400, { code: 'cgs_invalid', message: 'Batch rekonsiliasi tidak valid.' });
    }

    const validated = validateReconcileBatch(rawBody, parsedBody, nowSec);
    if (!validated) {
      return jsonResponse(400, { code: 'cgs_invalid', message: 'Batch rekonsiliasi atau data pembayaran tidak valid.' });
    }

    try {
      const data = await Promise.all(
        validated.map(async (item) => ({
          key: item.key,
          ...(await lookupReconcile(store, item.referenceCode, item.paidSec)),
        })),
      );
      return jsonResponse(200, { success: true, data });
    } catch (err) {
      console.error('[cgs:reconcile] lookup failed:', err?.code || err?.name || 'error');
      return jsonResponse(503, { code: 'cgs_unavailable', message: 'Rekonsiliasi belum berhasil.' });
    }
  };
}

export default {
  fetch: createReconcileHandler(),
};
