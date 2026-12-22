import crypto from 'node:crypto';
import { TURNSTILE_MAX_TOKEN_LEN } from './turnstile.mjs';

export const CGS_WA_PHONE = '6281232342785';
export const CGS_LANDING_PATH = '/supplier-pakaian-dalam/';
export const CGS_ALLOWED_CTA_CONTEXTS = Object.freeze([
  'header',
  'hero',
  'category',
  'faq',
  'sticky',
  'final_cta',
  'footer',
]);
export const CGS_UTM_KEYS = Object.freeze([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]);
export const CGS_CONSENT_DECISIONS = Object.freeze(['undecided', 'accepted', 'rejected']);

function emptyUtm() {
  return Object.fromEntries(CGS_UTM_KEYS.map((k) => [k, '']));
}

function validateUtm(input) {
  const out = emptyUtm();
  if (input === undefined) return out;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('invalid_utm');
  }
  for (const k of Object.keys(input)) {
    if (!CGS_UTM_KEYS.includes(k)) {
      throw new TypeError('invalid_utm');
    }
    const raw = input[k] === undefined ? '' : input[k];
    if (typeof raw !== 'string' || raw.length > 128 || /[\u0000-\u001f\u007f]/.test(raw)) {
      throw new TypeError('invalid_utm');
    }
    out[k] = raw.replace(/\s+/g, ' ').trim();
  }
  return out;
}

export const CGS_DEFAULT_MESSAGE =
  'Halo CS Citra Grosir, saya ingin meminta katalog dan informasi harga supplier pakaian dalam serta kaos kaki untuk kebutuhan toko/reseller saya.\n\n{reference}\n\nTerima kasih.';

export const CGS_NO_STORE_HEADERS = Object.freeze({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
});

const jakartaYearFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
});

/** Return the 4-digit calendar year in Asia/Jakarta (WIB) for a Unix timestamp in seconds. */
export function jakartaYear(timestampSec) {
  return Number(jakartaYearFormatter.format(new Date(timestampSec * 1000)));
}

/** Generate CG-GA{YY}{NNNN} reference code in Asia/Jakarta (0001..9999/year). */
export function formatReferenceCode(timestampSec, sequence) {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 9999) {
    const err = new Error('capacity');
    err.code = 'capacity';
    throw err;
  }
  const yy = String(jakartaYear(timestampSec)).slice(-2);
  return `CG-GA${yy}${String(sequence).padStart(4, '0')}`;
}

/** Validate CG-GA{YY}{0001..9999} format. */
export function parseReferenceCode(value) {
  return typeof value === 'string' && /^CG-GA\d{2}(?!0000)\d{4}$/.test(value);
}

export function toUtcIso(timestampSec) {
  return new Date(timestampSec * 1000).toISOString().replace('.000Z', 'Z');
}

export function parseUtcIso(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) {
    throw new TypeError('invalid_time');
  }
  const ms = Date.parse(value);
  if (Number.isNaN(ms) || new Date(ms).toISOString().replace('.000Z', 'Z') !== value) {
    throw new TypeError('invalid_time');
  }
  return Math.floor(ms / 1000);
}

export function effectiveConsentMode(env = process.env) {
  const mode = String(env.CGS_CONSENT_MODE || 'standalone').trim();
  return mode === 'standalone' || mode === 'external' ? mode : 'disabled';
}

export function policyVersion(env = process.env) {
  return String(env.CGS_POLICY_VERSION || 'draft-1').trim() || 'draft-1';
}

/**
 * Validate and normalize POST /handoff JSON payload.
 * Extends legacy includes/domain.php rules with Vercel 2-tier consent.decision and utm capture.
 */
export function validateHandoffPayload(body, env = process.env) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new TypeError('invalid_body');
  }
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > 8192) {
    throw new TypeError('invalid_body');
  }
  const allowedKeys = new Set(['request_id', 'token', 'cta_context', 'landing_path', 'consent', 'click', 'utm', 'turnstile_token']);
  for (const key of Object.keys(body)) {
    if (!allowedKeys.has(key)) {
      throw new TypeError('unknown_fields');
    }
  }

  const ctaContext = body.cta_context ?? '';
  if (
    !CGS_ALLOWED_CTA_CONTEXTS.includes(ctaContext) ||
    body.landing_path !== CGS_LANDING_PATH ||
    typeof body.request_id !== 'string' ||
    !/^[a-f0-9-]{36,64}$/.test(body.request_id)
  ) {
    throw new TypeError('invalid_context');
  }

  const expectedPolicy = policyVersion(env);
  const consent = body.consent;
  if (!consent || typeof consent !== 'object' || Array.isArray(consent) || consent.version !== expectedPolicy) {
    throw new TypeError('invalid_consent');
  }

  const rawDecision = consent.decision;
  if (rawDecision !== undefined && !CGS_CONSENT_DECISIONS.includes(rawDecision)) {
    throw new TypeError('invalid_consent');
  }

  const consentActive = effectiveConsentMode(env) !== 'disabled';
  const explicitRejected = rawDecision === 'rejected';
  const isUndecided = consentActive && rawDecision === 'undecided';
  const storage = consentActive && !explicitRejected && !isUndecided && consent.storage === true;
  const advertising = consentActive && !explicitRejected && !isUndecided && consent.advertising === true;
  const allowActiveUrlAttr = consentActive && (advertising || isUndecided);
  const decision = !consentActive || explicitRejected
    ? 'rejected'
    : (isUndecided ? 'undecided' : (advertising ? 'accepted' : 'rejected'));

  const token = body.token ?? '';
  if (typeof token !== 'string' || (token !== '' && !/^[a-f0-9]{64}$/.test(token))) {
    throw new TypeError('invalid_token');
  }

  const parsedUtm = allowActiveUrlAttr ? validateUtm(body.utm) : emptyUtm();
  const click = { gclid: '', gbraid: '', wbraid: '' };
  if (allowActiveUrlAttr) {
    const input = body.click ?? {};
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new TypeError('invalid_click');
    }
    for (const k of Object.keys(input)) {
      if (!Object.hasOwn(click, k)) {
        throw new TypeError('invalid_click');
      }
      const val = input[k] ?? '';
      if (typeof val !== 'string' || val.length > 512 || (val !== '' && !/^[A-Za-z0-9_-]+$/.test(val))) {
        throw new TypeError('invalid_click');
      }
      click[k] = val;
    }
  }
  const utm = parsedUtm;

  const turnstileToken = body.turnstile_token === undefined ? '' : body.turnstile_token;
  if (typeof turnstileToken !== 'string' || turnstileToken.length > TURNSTILE_MAX_TOKEN_LEN) {
    throw new TypeError('invalid_turnstile_token');
  }

  return {
    request_id: body.request_id,
    token: storage ? token : '',
    cta_context: ctaContext,
    click,
    utm,
    turnstile_token: turnstileToken,
    consent: {
      storage,
      advertising,
      decision,
      version: expectedPolicy,
    },
  };
}

/** Build official Citra Grosir WhatsApp URL with or without CG-GA reference code. */
export function buildWaUrl(code = '', template = CGS_DEFAULT_MESSAGE) {
  let msg = String(template || CGS_DEFAULT_MESSAGE);
  if (code) {
    msg = msg.replace('{reference}', `Kode Referensi: ${code}`);
  } else {
    msg = msg
      .replace(/(\r?\n){1,2}[ \t]*\{reference\}[ \t]*(?=\r?\n|$)/, '\n')
      .replace('{reference}', '')
      .replace(/(\r?\n){3,}/g, '\n\n');
  }
  return `https://wa.me/${CGS_WA_PHONE}?text=${encodeURIComponent(msg.trim())}`;
}

export function hmacHex(salt, value) {
  return crypto.createHmac('sha256', salt).update(String(value)).digest('hex');
}

export function clientIp(request, env = process.env) {
  if (String(env.CGS_TRUST_CLOUDFLARE_IP || '').trim() === 'true') {
    const cfIp = (request.headers.get('cf-connecting-ip') || '').trim();
    if (cfIp) return cfIp;
  }
  const realIp = (request.headers.get('x-real-ip') || '').trim();
  if (realIp) return realIp;
  const xff = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return xff || 'unknown';
}

export function requestOrigin(request) {
  const proto = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '').split(',')[0].trim();
  if (proto && host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export function resolveAuthSalt(env = process.env) {
  return String(env.CGS_AUTH_SALT || env.CGS_SYNC_SECRET || '');
}

/** Timing-safe Bearer secret check against CGS_SYNC_SECRET (min 32 chars). */
export function verifySyncSecret(authHeader, env = process.env) {
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice(7);
  const secret = String(env.CGS_SYNC_SECRET || '');
  if (token.length < 32 || token.length > 256 || secret.length < 32 || secret.length > 256) {
    return false;
  }
  const tokenDigest = crypto.createHash('sha256').update(token, 'utf8').digest();
  const secretDigest = crypto.createHash('sha256').update(secret, 'utf8').digest();
  return crypto.timingSafeEqual(tokenDigest, secretDigest);
}

export function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: CGS_NO_STORE_HEADERS,
  });
}
