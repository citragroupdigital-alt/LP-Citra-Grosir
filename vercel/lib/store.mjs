import {
  BlobError,
  BlobNotFoundError,
  BlobPreconditionFailedError,
  get as blobGet,
  list as blobList,
  put as blobPut,
} from '@vercel/blob';
import {
  CGS_LANDING_PATH,
  clientIp,
  formatReferenceCode,
  hmacHex,
  jakartaYear,
  jsonResponse,
  parseUtcIso,
  resolveAuthSalt,
  toUtcIso,
  verifySyncSecret,
} from './domain.mjs';

const MAX_CAS_RETRIES = 24;

/**
 * Private Vercel Blob store adapter exposing the same CAS/JSON interface as Netlify Blobs.
 */
export function defaultBlobStore(env = process.env) {
  const auth = {};
  if (env.BLOB_READ_WRITE_TOKEN) auth.token = env.BLOB_READ_WRITE_TOKEN;
  if (env.BLOB_STORE_ID) auth.storeId = env.BLOB_STORE_ID;

  return {
    async get(key) {
      const meta = await this.getWithMetadata(key);
      return meta ? meta.data : null;
    },
    async getWithMetadata(key) {
      try {
        const res = await blobGet(key, { access: 'private', useCache: false, ...auth });
        if (!res || res.statusCode !== 200 || !res.stream) {
          return null;
        }
        const data = await new Response(res.stream).json();
        return { data, etag: res.blob.etag };
      } catch (err) {
        if (err instanceof BlobNotFoundError) {
          return null;
        }
        throw err;
      }
    },
    async setJSON(key, value, opts = {}) {
      const putOpts = {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        allowOverwrite: !opts.onlyIfNew,
        ...auth,
      };
      if (opts.onlyIfMatch) {
        putOpts.allowOverwrite = true;
        putOpts.ifMatch = opts.onlyIfMatch;
      }
      try {
        const written = await blobPut(key, JSON.stringify(value), putOpts);
        return { modified: true, etag: written.etag };
      } catch (err) {
        if (
          err instanceof BlobPreconditionFailedError ||
          (opts.onlyIfNew && err instanceof BlobError && /already exists/i.test(err.message))
        ) {
          return { modified: false };
        }
        throw err;
      }
    },
    async list({ prefix }) {
      return {
        async *[Symbol.asyncIterator]() {
          let cursor;
          let hasMore = true;
          while (hasMore) {
            const page = await blobList({ prefix, cursor, limit: 1000, ...auth });
            yield {
              blobs: page.blobs.map((b) => ({ key: b.pathname })),
            };
            hasMore = Boolean(page.hasMore && page.cursor);
            cursor = page.cursor;
          }
        },
      };
    },
  };
}

function padChangeId(id) {
  return String(id).padStart(12, '0');
}

async function updateWithCas(store, key, defaultData, transform) {
  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
    const existing = await store.getWithMetadata(key, { type: 'json' });
    const current = existing ? existing.data : structuredClone(defaultData);
    const result = await transform(current, Boolean(existing));
    if (result.commit === false) {
      return result.value;
    }
    const opts = existing ? { onlyIfMatch: existing.etag } : { onlyIfNew: true };
    const write = await store.setJSON(key, result.nextData, opts);
    if (write.modified) {
      return result.value;
    }
  }
  const err = new Error('busy');
  err.code = 'busy';
  throw err;
}

export async function checkRateLimit(store, { scope, ip, limit, nowSec, salt }) {
  const minuteBucket = Math.floor(nowSec / 60);
  // shortcut: minute-bucket ratelimit blobs are lightweight and not pruned automatically; add scheduled purge if high traffic grows blob count
  const key = `ratelimit/${hmacHex(salt, `${scope}|${ip}|${minuteBucket}`)}`;
  return updateWithCas(
    store,
    key,
    { hits: 0, expires_at: nowSec + 120 },
    (current) => {
      const hits = Number(current.hits || 0) + 1;
      return {
        nextData: { hits, expires_at: nowSec + 120 },
        value: hits <= limit,
      };
    },
  );
}

/**
 * Store a WhatsApp CTA handoff event in Private Vercel Blob with atomic CG-GA sequence allocation,
 * request_id idempotency, and <=24h browser token reuse.
 */
export async function storeHandoff(store, input, { nowSec, salt }) {
  const nowUtc = toUtcIso(nowSec);
  const requestHash = hmacHex(salt, `${input.request_id}|${input.token}`);
  const requestKey = `req/${requestHash}`;

  const existingReq = await store.get(requestKey, { type: 'json' });
  if (existingReq) {
    return existingReq;
  }

  const tokenHash = input.token ? hmacHex(salt, input.token) : '';
  const tokenKey = tokenHash ? `tok/${tokenHash}` : '';
  let tokenRecord = null;
  let tokenEtag = null;
  if (tokenKey) {
    const meta = await store.getWithMetadata(tokenKey, { type: 'json' });
    if (meta && meta.data && Date.parse(meta.data.expires_at) > nowSec * 1000) {
      tokenRecord = meta.data;
    } else if (meta) {
      tokenEtag = meta.etag;
    }
  }

  const yearKey = String(jakartaYear(nowSec));
  const allocation = await updateWithCas(
    store,
    'state/allocator',
    { next_ref_id: 0, next_change_id: 0, years: {} },
    (state) => {
      const nextChangeId = Number(state.next_change_id || 0) + 1;
      const years = { ...(state.years || {}) };
      let referenceCode = tokenRecord ? tokenRecord.reference_code : '';
      let referenceId = tokenRecord ? tokenRecord.reference_id : 0;
      let nextRefId = Number(state.next_ref_id || 0);
      let isNewRef = false;

      if (!tokenRecord) {
        const nextSeq = Number(years[yearKey] || 0) + 1;
        referenceCode = formatReferenceCode(nowSec, nextSeq);
        years[yearKey] = nextSeq;
        nextRefId += 1;
        referenceId = nextRefId;
        isNewRef = true;
      }

      return {
        nextData: { next_ref_id: nextRefId, next_change_id: nextChangeId, years },
        value: { referenceCode, referenceId, changeId: nextChangeId, isNewRef },
      };
    },
  );

  const expiresAt = tokenRecord ? tokenRecord.expires_at : toUtcIso(nowSec + 86400);
  const refKey = `ref/${allocation.referenceCode}`;

  const eventClick = await updateWithCas(
    store,
    refKey,
    {
      reference_id: allocation.referenceId,
      reference_code: allocation.referenceCode,
      issued_at: nowUtc,
      expires_at: expiresAt,
      updated_at: nowUtc,
      events: [],
    },
    (refDoc) => {
      const events = Array.isArray(refDoc.events) ? refDoc.events.slice() : [];
      const previous = events.length ? events[events.length - 1] : null;

      let click = { ...input.click };
      const hasClick = Boolean(click.gclid || click.gbraid || click.wbraid);
      let clickObservedAt = null;
      if (hasClick) {
        const sameAsPrevious =
          previous &&
          previous.gclid === click.gclid &&
          previous.gbraid === click.gbraid &&
          previous.wbraid === click.wbraid;
        clickObservedAt = sameAsPrevious ? previous.click_observed_at : nowUtc;
      } else if (previous && input.consent.advertising) {
        click = {
          gclid: previous.gclid || '',
          gbraid: previous.gbraid || '',
          wbraid: previous.wbraid || '',
        };
        clickObservedAt = previous.click_observed_at || null;
      }

      events.push({
        change_id: allocation.changeId,
        handoff_at: nowUtc,
        click_observed_at: clickObservedAt,
        gclid: click.gclid,
        gbraid: click.gbraid,
        wbraid: click.wbraid,
        cta_context: input.cta_context,
        consent_state: input.consent,
      });

      return {
        nextData: {
          ...refDoc,
          reference_id: allocation.referenceId,
          reference_code: allocation.referenceCode,
          updated_at: nowUtc,
          events,
        },
        value: { click, clickObservedAt },
      };
    },
  );

  if (allocation.isNewRef && tokenKey) {
    const tokPayload = {
      reference_code: allocation.referenceCode,
      reference_id: allocation.referenceId,
      expires_at: expiresAt,
    };
    const opts = tokenEtag ? { onlyIfMatch: tokenEtag } : { onlyIfNew: true };
    await store.setJSON(tokenKey, tokPayload, opts);
  }

  await store.setJSON(
    `evt/${padChangeId(allocation.changeId)}`,
    {
      change_id: allocation.changeId,
      id: allocation.referenceId,
      reference_code: allocation.referenceCode,
      gclid: eventClick.click.gclid,
      gbraid: eventClick.click.gbraid,
      wbraid: eventClick.click.wbraid,
      created_at: eventClick.clickObservedAt || nowUtc,
      handoff_at: nowUtc,
      landing_page: CGS_LANDING_PATH,
      wa_context: input.cta_context,
    },
    { onlyIfNew: true },
  );

  const responseRecord = {
    reference_code: allocation.referenceCode,
    expires_at: expiresAt,
    change_id: allocation.changeId,
  };
  await store.setJSON(requestKey, responseRecord, { onlyIfNew: true });

  return responseRecord;
}

/**
 * List ascending handoff events after a monotonic cursor for Google Sheets batch sync.
 */
export async function listHandoffs(store, { afterChangeId, limit }) {
  // shortcut: scans all evt/ blob keys (fine up to ~10k-50k events/year); bucket keys by year/block if event count grows far beyond annual 9,999 cap
  const matching = [];
  for await (const page of await store.list({ prefix: 'evt/', paginate: true })) {
    for (const blob of page.blobs) {
      const changeId = Number(blob.key.slice('evt/'.length));
      if (Number.isSafeInteger(changeId) && changeId > afterChangeId) {
        matching.push({ key: blob.key, changeId });
      }
    }
  }
  matching.sort((a, b) => a.changeId - b.changeId);
  const hasMore = matching.length > limit;
  const slice = matching.slice(0, limit);
  const loaded = (await Promise.all(slice.map((item) => store.get(item.key, { type: 'json' }))))
    .filter(Boolean);
  const lastChangeId = loaded.length ? loaded[loaded.length - 1].change_id : afterChangeId;

  return {
    success: true,
    data: loaded,
    last_change_id: lastChangeId,
    has_more: hasMore,
  };
}

/**
 * Enforce Bearer CGS_SYNC_SECRET + private rate limit (120/min) for private API routes.
 */
export async function authorizePrivateRequest(request, { store, nowSec, env }) {
  if (!verifySyncSecret(request.headers.get('authorization'), env)) {
    return jsonResponse(401, { code: 'cgs_unauthorized', message: 'Tidak diizinkan.' });
  }
  try {
    const allowed = await checkRateLimit(store, {
      scope: 'private',
      ip: clientIp(request),
      limit: 120,
      nowSec,
      salt: resolveAuthSalt(env),
    });
    if (!allowed) {
      return jsonResponse(429, { code: 'cgs_rate', message: 'Coba lagi nanti.' });
    }
  } catch (_) {
    return jsonResponse(503, { code: 'cgs_unavailable', message: 'Layanan sementara tidak tersedia.' });
  }
  return null;
}

/**
 * Look up the latest eligible ad click observed on or before payment time for reconcile.
 */
export async function lookupReconcile(store, referenceCode, paidSec) {
  const refDoc = await store.get(`ref/${referenceCode}`, { type: 'json' });
  if (!refDoc) {
    return { status: 'not_found' };
  }
  const events = Array.isArray(refDoc.events) ? refDoc.events : [];
  let best = null;
  let bestClickSec = -1;
  for (const ev of events) {
    if (!ev || !ev.click_observed_at || !(ev.gclid || ev.gbraid || ev.wbraid)) {
      continue;
    }
    let handoffSec;
    let clickSec;
    try {
      handoffSec = parseUtcIso(ev.handoff_at);
      clickSec = parseUtcIso(ev.click_observed_at);
    } catch (_) {
      continue;
    }
    if (handoffSec > paidSec || clickSec > paidSec) {
      continue;
    }
    if (
      clickSec > bestClickSec ||
      (clickSec === bestClickSec && Number(ev.change_id || 0) > Number(best?.change_id || 0))
    ) {
      best = ev;
      bestClickSec = clickSec;
    }
  }
  if (!best) {
    return { status: 'no_eligible_click' };
  }
  return {
    status: 'matched',
    event_id: best.change_id,
    reference_id: refDoc.reference_id,
    gclid: best.gclid || '',
    gbraid: best.gbraid || '',
    wbraid: best.wbraid || '',
    click_observed_at: best.click_observed_at,
  };
}
