import crypto from 'node:crypto';

/**
 * In-memory mock of Netlify Blobs Store (strong consistency, ETag CAS, and prefix listing)
 * matching @netlify/blobs Store interface for deterministic concurrency & integration tests.
 */
export class MemoryBlobStore {
  constructor() {
    this.entries = new Map();
    this.beforeWriteHook = null;
  }

  _etag(raw) {
    return `"${crypto.createHash('sha1').update(raw).digest('hex')}"`;
  }

  async getWithMetadata(key, opts = {}) {
    const item = this.entries.get(key);
    if (!item) return null;
    if (opts.etag && opts.etag === item.etag) {
      return { etag: item.etag, metadata: { ...item.metadata }, data: null };
    }
    const data = opts.type === 'json' ? JSON.parse(item.raw) : item.raw;
    return { etag: item.etag, metadata: { ...item.metadata }, data };
  }

  async get(key, opts = {}) {
    const item = this.entries.get(key);
    if (!item) return null;
    return opts.type === 'json' ? JSON.parse(item.raw) : item.raw;
  }

  async set(key, value, opts = {}) {
    if (typeof this.beforeWriteHook === 'function') {
      await this.beforeWriteHook(key, opts);
    }
    const existing = this.entries.get(key);
    if (opts.onlyIfNew && existing) {
      return { modified: false };
    }
    if (opts.onlyIfMatch !== undefined) {
      if (!existing || existing.etag !== opts.onlyIfMatch) {
        return { modified: false };
      }
    }
    const raw = typeof value === 'string' ? value : JSON.stringify(value);
    const etag = this._etag(raw);
    this.entries.set(key, {
      raw,
      etag,
      metadata: opts.metadata ? { ...opts.metadata } : {},
    });
    return { modified: true, etag };
  }

  async setJSON(key, value, opts = {}) {
    return this.set(key, JSON.stringify(value), opts);
  }

  async delete(key) {
    this.entries.delete(key);
  }

  async list(opts = {}) {
    const prefix = opts.prefix || '';
    const blobs = [...this.entries.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => ({ key, etag: item.etag }));

    if (opts.paginate) {
      return (async function* () {
        yield { blobs, directories: [] };
      })();
    }
    return { blobs, directories: [] };
  }
}
