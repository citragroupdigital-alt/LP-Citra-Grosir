/* Citra Grosir Landing Page Script — Zero third-party tags.
 * External CMP integrates via window.CitraConsent.set({ advertising, analytics }).
 */
(() => {
  'use strict';

  const cfgEl = document.getElementById('cgs-config');
  let cfg = window.CGS;
  if (!cfg && cfgEl) {
    try { cfg = JSON.parse(cfgEl.textContent); } catch (_) { cfg = null; }
  }
  const root = document.querySelector('.cgs-root');
  if (!cfg || !root) return;

  const banner = root.querySelector('[data-cgs-banner]');
  const consentDialog = root.querySelector('[data-cgs-consent-dialog]');
  const proofDialog = root.querySelector('[data-cgs-proof-dialog]');
  const statusEl = root.querySelector('[data-cgs-status]');

  const DAY = 86400000;
  const CLICK_KEYS = ['gclid', 'gbraid', 'wbraid'];
  const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  let consent = {
    storage: false,
    advertising: false,
    analytics: false,
    decision: cfg.consentMode === 'standalone' ? 'undecided' : 'rejected',
    version: cfg.policyVersion,
  };
  let memoryToken = null;
  let pending = false;
  let toastTimer = null;

  function readUrlAttribution() {
    const params = new URLSearchParams(location.search);
    const click = {};
    for (const key of CLICK_KEYS) {
      const value = params.get(key);
      if (value && /^[A-Za-z0-9_-]{1,512}$/.test(value)) click[key] = value;
    }
    const utm = {};
    for (const key of UTM_KEYS) {
      const raw = params.get(key);
      if (!raw) continue;
      const clean = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
      if (clean && clean.length <= 128) utm[key] = clean;
    }
    return { click, utm };
  }

  // Keep active-visit URL params in RAM only (zero localStorage writes prior to consent; skipped when disabled).
  const initialUrlAttr = cfg.consentMode === 'disabled' ? { click: {}, utm: {} } : readUrlAttribution();

  function sameShallowObj(a, b) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every(k => Object.hasOwn(b, k) && a[k] === b[k]);
  }

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function remove(key) {
    try { localStorage.removeItem(key); } catch (_) {}
  }
  function randomHex(bytes) {
    return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), n => n.toString(16).padStart(2, '0')).join('');
  }

  function showStatus(message, autoClear = true) {
    if (!statusEl) return;
    clearTimeout(toastTimer);
    statusEl.textContent = message;
    statusEl.hidden = !message;
    if (message && autoClear) {
      toastTimer = setTimeout(() => {
        statusEl.hidden = true;
        statusEl.textContent = '';
      }, 4500);
    }
  }

  function syncOverlays() {
    const bannerVisible = Boolean(banner && !banner.hidden);
    root.classList.toggle('cgs-has-banner', bannerVisible);
  }

  function applyConsent(value, persist, explicitDecision) {
    const safeVal = value || {};
    const decision = explicitDecision === 'accepted' || explicitDecision === 'rejected'
      ? explicitDecision
      : (safeVal.advertising === true ? 'accepted' : 'rejected');
    const advertising = decision === 'accepted' && safeVal.advertising === true;
    consent = {
      storage: advertising,
      advertising,
      analytics: safeVal.analytics === true,
      decision,
      version: cfg.policyVersion,
    };
    if (!consent.advertising) {
      remove('cgs-click');
      remove('cgs-token');
      memoryToken = null;
    }
    if (persist) {
      write('cgs-consent', { ...consent, expires: Date.now() + 180 * DAY });
    }
    if (banner) banner.hidden = true;
    if (consentDialog && consentDialog.open) consentDialog.close();
    syncOverlays();
    window.dispatchEvent(new CustomEvent('cgs:consent', { detail: { ...consent } }));
    if (consent.advertising) captureAttribution();
  }

  function captureAttribution() {
    if (cfg.consentMode === 'disabled' || consent.decision === 'rejected') {
      return { click: {}, utm: {} };
    }
    if (consent.decision === 'undecided') {
      return {
        click: { ...initialUrlAttr.click },
        utm: { ...initialUrlAttr.utm },
      };
    }
    const hasNewClick = Object.keys(initialUrlAttr.click).length > 0;
    const hasNewUtm = Object.keys(initialUrlAttr.utm).length > 0;
    const old = read('cgs-click');
    const oldValid = Boolean(old && old.expires > Date.now());
    const oldClick = oldValid && old.click ? old.click : {};
    const oldUtm = oldValid && old.utm ? old.utm : {};

    if (hasNewClick) {
      const sameClick = oldValid && sameShallowObj(oldClick, initialUrlAttr.click);
      if (!sameClick) {
        write('cgs-click', {
          click: { ...initialUrlAttr.click },
          utm: { ...initialUrlAttr.utm },
          expires: Date.now() + 90 * DAY,
        });
      } else if (hasNewUtm && !sameShallowObj(oldUtm, initialUrlAttr.utm)) {
        // Never extend existing browser click ID expiry beyond initial 90-day capture.
        write('cgs-click', {
          click: { ...oldClick },
          utm: { ...initialUrlAttr.utm },
          expires: old.expires,
        });
      }
    } else if (hasNewUtm) {
      if (!oldValid) {
        write('cgs-click', {
          click: {},
          utm: { ...initialUrlAttr.utm },
          expires: Date.now() + 90 * DAY,
        });
      } else if (!sameShallowObj(oldUtm, initialUrlAttr.utm)) {
        // Preserve any valid stored click ID and its original 90-day expiry on UTM-only visits.
        write('cgs-click', {
          click: { ...oldClick },
          utm: { ...initialUrlAttr.utm },
          expires: old.expires,
        });
      }
    }

    const saved = read('cgs-click');
    if (saved && saved.expires > Date.now() && (saved.click || saved.utm)) {
      return { click: saved.click || {}, utm: saved.utm || {} };
    }
    remove('cgs-click');
    return hasNewClick || hasNewUtm
      ? { click: { ...initialUrlAttr.click }, utm: { ...initialUrlAttr.utm } }
      : { click: {}, utm: {} };
  }

  function getBrowserToken() {
    if (!consent.storage) return '';
    let record = memoryToken || read('cgs-token');
    if (!record || record.expires <= Date.now() || !/^[a-f0-9]{64}$/.test(record.value)) {
      record = { value: randomHex(32), expires: Date.now() + DAY };
    }
    memoryToken = record;
    write('cgs-token', record);
    return record.value;
  }

  function openChoices() {
    if (cfg.consentMode === 'external') {
      window.dispatchEvent(new CustomEvent('cgs:open-consent'));
      showStatus('Permintaan membuka pengaturan privasi telah diteruskan ke pengelola cookie situs.');
    } else if (cfg.consentMode === 'standalone' && consentDialog) {
      const advInput = consentDialog.querySelector('[name="cgs-advertising"]');
      const anaInput = consentDialog.querySelector('[name="cgs-analytics"]');
      if (advInput) advInput.checked = consent.advertising;
      if (anaInput) anaInput.checked = consent.analytics;
      consentDialog.showModal();
      syncOverlays();
    } else {
      showStatus('Tracking opsional belum diaktifkan.');
    }
  }

  window.CitraConsent = Object.freeze({
    set(value) {
      if (cfg.consentMode === 'external') {
        const next = value || {};
        applyConsent(next, false, next.advertising === true ? 'accepted' : 'rejected');
      }
    },
    get() {
      return { ...consent };
    },
  });

  // Initialize consent mode
  if (cfg.consentMode === 'standalone') {
    const saved = read('cgs-consent');
    const savedValidDecision = saved && (saved.decision === 'accepted' || saved.decision === 'rejected');
    if (saved && saved.version === cfg.policyVersion && saved.expires > Date.now() && (savedValidDecision || saved.decision === undefined)) {
      const resolvedDecision = savedValidDecision ? saved.decision : (saved.advertising === true ? 'accepted' : 'rejected');
      applyConsent({ ...saved, advertising: resolvedDecision === 'accepted' && saved.advertising === true }, false, resolvedDecision);
    } else {
      remove('cgs-consent');
      remove('cgs-click');
      remove('cgs-token');
      if (banner) banner.hidden = false;
    }
  } else if (cfg.consentMode === 'disabled') {
    remove('cgs-click');
    remove('cgs-token');
  }
  syncOverlays();

  // Wire Consent Banner & Privacy Dialog
  root.querySelectorAll('[data-cgs-settings],[data-cgs-choices]').forEach(el => {
    el.addEventListener('click', openChoices);
  });
  const rejectBtn = root.querySelector('[data-cgs-reject]');
  const acceptBtn = root.querySelector('[data-cgs-accept]');
  const saveBtn = root.querySelector('[data-cgs-save]');
  if (rejectBtn) rejectBtn.addEventListener('click', () => applyConsent({}, true, 'rejected'));
  if (acceptBtn) acceptBtn.addEventListener('click', () => applyConsent({ advertising: true, analytics: true }, true, 'accepted'));
  if (saveBtn && consentDialog) {
    saveBtn.addEventListener('click', () => {
      const advertising = Boolean(consentDialog.querySelector('[name="cgs-advertising"]')?.checked);
      const analytics = Boolean(consentDialog.querySelector('[name="cgs-analytics"]')?.checked);
      applyConsent({ advertising, analytics }, true, advertising ? 'accepted' : 'rejected');
    });
  }

  function bindDialog(dialogEl, closeSelectors) {
    if (!dialogEl) return;
    closeSelectors.forEach(sel => {
      dialogEl.querySelectorAll(sel).forEach(btn => btn.addEventListener('click', () => dialogEl.close()));
    });
    dialogEl.addEventListener('close', () => {
      dialogEl.returnValue = '';
      syncOverlays();
    });
    // Progressive light-dismiss fallback ONLY where native closedby="any" is unsupported
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = e => {
        const r = dialogEl.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialogEl.addEventListener('pointerdown', e => { pressedOutside = isOutside(e); });
      dialogEl.addEventListener('pointerup', e => {
        if (pressedOutside && isOutside(e)) dialogEl.close();
        pressedOutside = false;
      });
    }
  }

  bindDialog(consentDialog, ['[data-cgs-consent-close]', '[data-cgs-consent-close-secondary]']);
  bindDialog(proofDialog, ['[data-cgs-proof-close]', '[data-cgs-proof-close-secondary]']);

  // Wire S08B Bukti Transaksi Lightbox
  if (proofDialog) {
    const titleEl = proofDialog.querySelector('#cgs-proof-dialog-title');
    const imgEl = proofDialog.querySelector('[data-cgs-proof-img]');
    const dateEl = proofDialog.querySelector('[data-cgs-proof-date]');
    const prodEl = proofDialog.querySelector('[data-cgs-proof-products]');

    root.querySelectorAll('[data-cgs-proof-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.proofSrc || '';
        const title = btn.dataset.proofTitle || 'Detail Bukti Transaksi Grosir';
        const date = btn.dataset.proofDate || '';
        const products = btn.dataset.proofProducts || '';
        if (titleEl) titleEl.textContent = title;
        if (dateEl) dateEl.textContent = date;
        if (prodEl) prodEl.textContent = products;

        if (imgEl) {
          if (src) {
            imgEl.src = src;
            imgEl.alt = title + ' — ' + products;
            imgEl.hidden = false;
          } else {
            imgEl.hidden = true;
            imgEl.removeAttribute('src');
          }
        }
        proofDialog.showModal();
        syncOverlays();
      });
    });

    root.querySelectorAll('.cgs-proof-preview').forEach(preview => {
      preview.addEventListener('click', () => {
        const trigger = preview.closest('.cgs-proof-card')?.querySelector('[data-cgs-proof-open]');
        if (trigger) trigger.click();
      });
    });
  }

  // Optional Cloudflare Turnstile explicit widget (only loaded when TURNSTILE_SITEKEY is configured)
  let turnstileWidgetId;
  let turnstileToken = '';
  let resolveTurnstile = null;
  let turnstilePromise = null;

  function resetTurnstileWaiter() {
    turnstileToken = '';
    turnstilePromise = new Promise(resolve => {
      resolveTurnstile = resolve;
    });
  }

  function resetTurnstileWidget({ replacePromise = true } = {}) {
    if (replacePromise) resetTurnstileWaiter();
    else turnstileToken = '';
    if (turnstileWidgetId !== undefined && window.turnstile?.reset) {
      window.turnstile.reset(turnstileWidgetId);
    }
  }

  function finishTurnstileWaiter(tok) {
    turnstileToken = tok || '';
    if (resolveTurnstile) {
      const done = resolveTurnstile;
      resolveTurnstile = null;
      done(turnstileToken);
    }
  }

  if (cfg.turnstileSitekey) {
    resetTurnstileWaiter();
    const holder = document.createElement('div');
    holder.className = 'cgs-turnstile';
    holder.setAttribute('data-cgs-turnstile', '');
    root.appendChild(holder);
    window.cgsTurnstileReady = () => {
      if (!window.turnstile || turnstileWidgetId !== undefined) return;
      turnstileWidgetId = window.turnstile.render(holder, {
        sitekey: cfg.turnstileSitekey,
        action: 'wa_handoff',
        appearance: 'interaction-only',
        callback: tok => finishTurnstileWaiter(tok),
        'error-callback': () => finishTurnstileWaiter(''),
        // Keep any in-flight waiter alive so an auto-refreshed token resolves it instead of hanging
        'expired-callback': () => resetTurnstileWidget({ replacePromise: !resolveTurnstile }),
      });
    };
    const tsScript = document.createElement('script');
    tsScript.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=cgsTurnstileReady&render=explicit';
    tsScript.async = true;
    tsScript.defer = true;
    tsScript.onerror = () => finishTurnstileWaiter('');
    document.head.appendChild(tsScript);
  }

  // WhatsApp Handoff CTA Interceptor with Graceful Fallback
  root.querySelectorAll('[data-cgs-cta]').forEach(link => {
    link.addEventListener('click', async event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!cfg.fallback) return;
      event.preventDefault();
      if (pending) return;
      pending = true;
      link.setAttribute('aria-busy', 'true');
      let url = cfg.fallback;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        let tsToken = turnstileToken;
        if (cfg.turnstileSitekey && !tsToken && turnstilePromise) {
          tsToken = await Promise.race([
            turnstilePromise,
            new Promise((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('turnstile_timeout')), { once: true })),
          ]);
        }
        if (cfg.turnstileSitekey && !tsToken) {
          throw new Error('turnstile_unavailable');
        }
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.nonce) headers['X-WP-Nonce'] = cfg.nonce;
        const attr = captureAttribution();
        const payload = {
          request_id: randomHex(24),
          token: getBrowserToken(),
          cta_context: link.dataset.cgsCta,
          landing_path: cfg.landingPath || '/supplier-pakaian-dalam/',
          consent,
          click: attr.click,
          utm: attr.utm,
        };
        if (cfg.turnstileSitekey) payload.turnstile_token = tsToken || '';
        const response = await fetch(cfg.endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
          headers,
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error('handoff_failed');
        const result = await response.json();
        const candidate = new URL(result.wa_url);
        const fallback = new URL(cfg.fallback);
        if (candidate.origin !== 'https://wa.me' ||
            candidate.pathname !== fallback.pathname ||
            !/^CG-GA\d{2}(?!0000)\d{4}$/.test(result.reference_code)) {
          throw new Error('invalid_response');
        }
        url = candidate.href;
        const expires = Date.parse(result.expires_at);
        if (memoryToken && consent.storage && expires > Date.now() && expires <= Date.now() + DAY + 10000) {
          memoryToken.expires = expires;
          write('cgs-token', memoryToken);
        }
      } catch (_) {
        showStatus('Membuka WhatsApp CS tanpa kode referensi.', false);
      } finally {
        clearTimeout(timeout);
        if (cfg.turnstileSitekey) {
          resetTurnstileWidget({ replacePromise: true });
        }
        link.removeAttribute('aria-busy');
        pending = false;
      }
      window.location.assign(url);
    });
  });

  // Scroll-Snap Carousels for Tablet & Mobile (<= 1023px)
  const carouselMq = window.matchMedia('(max-width: 1023px)');
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const supportsScrollEnd = 'onscrollend' in window;

  function initCarousel(carousel) {
    const track = carousel.querySelector('[data-cgs-carousel-track]');
    const controls = carousel.querySelector('[data-cgs-carousel-controls]');
    const prevBtn = carousel.querySelector('[data-cgs-carousel-prev]');
    const nextBtn = carousel.querySelector('[data-cgs-carousel-next]');
    const markersNav = carousel.querySelector('[data-cgs-carousel-markers]');
    const liveStatus = carousel.querySelector('[data-cgs-carousel-status]');
    const slides = track ? Array.from(track.querySelectorAll('[data-cgs-carousel-slide]')) : [];
    const total = slides.length;

    let active = false;
    let activeIdx = -1;
    let settledIdx = -1;
    let pendingTarget = null;
    let pendingDest = 0;
    let rafId = 0;
    let settleTimer = null;
    let markers = [];

    function clampOffset(slide) {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const raw = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
      return Math.min(max, Math.max(0, raw));
    }

    function nearestSlide() {
      const center = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let minDist = Infinity;
      for (let i = 0; i < total; i += 1) {
        const sCenter = slides[i].offsetLeft + slides[i].offsetWidth / 2;
        const d = Math.abs(sCenter - center);
        if (d < minDist) {
          minDist = d;
          best = i;
        }
      }
      return best;
    }

    function updateMarkers(idx) {
      if (idx === activeIdx) return;
      activeIdx = idx;
      for (let i = 0; i < markers.length; i += 1) {
        if (i === idx) markers[i].setAttribute('aria-current', 'true');
        else markers[i].removeAttribute('aria-current');
      }
    }

    function applySettled(idx, announce) {
      if (!active || !slides[idx]) return;
      updateMarkers(idx);
      if (announce && idx !== settledIdx && liveStatus) {
        liveStatus.textContent = 'Slide ' + (idx + 1) + ' dari ' + total;
      }
      settledIdx = idx;
    }

    function onSettle() {
      if (!active) return;
      if (pendingTarget !== null && Math.abs(track.scrollLeft - pendingDest) > 12) return;
      pendingTarget = null;
      applySettled(nearestSlide(), true);
    }

    function goToSlide(idx) {
      if (!active || !total) return;
      const targetIdx = ((idx % total) + total) % total;
      const slide = slides[targetIdx];
      if (!slide) return;
      const dest = clampOffset(slide);
      pendingTarget = targetIdx;
      pendingDest = dest;
      updateMarkers(targetIdx);
      if (Math.abs(dest - track.scrollLeft) <= 1) {
        pendingTarget = null;
        applySettled(targetIdx, true);
        return;
      }
      track.scrollTo({ left: dest, behavior: reduceMq.matches ? 'auto' : 'smooth' });
      if (!supportsScrollEnd) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(onSettle, 160);
      }
    }

    function onScroll() {
      if (!active) return;
      if (pendingTarget === null && !rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (active && pendingTarget === null) updateMarkers(nearestSlide());
        });
      }
      if (!supportsScrollEnd) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(onSettle, 120);
      }
    }

    function cancelPending() {
      pendingTarget = null;
    }

    function buildMarkers() {
      if (markers.length || !markersNav) return;
      slides.forEach((slide, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cgs-carousel-dot';
        btn.setAttribute('aria-label', slide.dataset.markerName || ('Pilih slide ' + (idx + 1)));
        btn.addEventListener('click', () => goToSlide(idx));
        markersNav.appendChild(btn);
        markers.push(btn);
      });
    }

    function enableCarousel() {
      if (active || !track || total < 2) return;
      active = true;
      buildMarkers();
      carousel.setAttribute('role', 'region');
      carousel.setAttribute('aria-roledescription', 'carousel');
      carousel.setAttribute('aria-label', carousel.dataset.carouselLabel || 'Galeri');
      track.setAttribute('tabindex', '0');
      track.setAttribute('role', 'group');
      track.setAttribute('aria-label', carousel.dataset.trackLabel || 'Daftar slide');
      slides.forEach(slide => {
        if (slide.tagName !== 'ARTICLE') slide.setAttribute('role', 'group');
        slide.setAttribute('aria-roledescription', 'slide');
        if (slide.dataset.slideLabel) slide.setAttribute('aria-label', slide.dataset.slideLabel);
      });
      if (controls) controls.hidden = false;
      if (markersNav) markersNav.hidden = false;
      activeIdx = -1;
      settledIdx = 0;
      pendingTarget = null;
      track.scrollTo({ left: clampOffset(slides[0]), behavior: 'instant' });
      updateMarkers(0);
      if (liveStatus) liveStatus.textContent = '';
    }

    function disableCarousel() {
      if (!active) return;
      active = false;
      pendingTarget = null;
      cancelAnimationFrame(rafId);
      clearTimeout(settleTimer);
      rafId = 0;
      carousel.removeAttribute('role');
      carousel.removeAttribute('aria-roledescription');
      carousel.removeAttribute('aria-label');
      track.removeAttribute('tabindex');
      track.removeAttribute('role');
      track.removeAttribute('aria-label');
      slides.forEach(slide => {
        slide.removeAttribute('role');
        slide.removeAttribute('aria-roledescription');
        slide.removeAttribute('aria-label');
      });
      if (controls) controls.hidden = true;
      if (markersNav) markersNav.hidden = true;
      if (liveStatus) liveStatus.textContent = '';
    }

    function syncCarouselMode() {
      if (carouselMq.matches) enableCarousel();
      else disableCarousel();
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const base = pendingTarget !== null ? pendingTarget : nearestSlide();
        goToSlide(base - 1);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const base = pendingTarget !== null ? pendingTarget : nearestSlide();
        goToSlide(base + 1);
      });
    }
    if (track) {
      track.addEventListener('scroll', onScroll, { passive: true });
      if (supportsScrollEnd) track.addEventListener('scrollend', onSettle);
      track.addEventListener('pointerdown', cancelPending, { passive: true });
      track.addEventListener('touchstart', cancelPending, { passive: true });
      track.addEventListener('wheel', cancelPending, { passive: true });
    }
    carouselMq.addEventListener('change', syncCarouselMode);
    syncCarouselMode();
  }

  root.querySelectorAll('[data-cgs-carousel]').forEach(initCarousel);

  // Native lazy-load shimmer cleanup (below-the-fold only; Hero LCP stays eager)
  function initLazyImages() {
    root.querySelectorAll('img.cgs-photo[loading="lazy"]').forEach(img => {
      if (img.complete && img.naturalWidth > 0) return;
      const frame = img.closest('.cgs-product-media, .cgs-about-media, .cgs-proof-preview');
      if (!frame) return;
      frame.classList.add('cgs-media-loading');
      const clear = () => frame.classList.remove('cgs-media-loading');
      img.addEventListener('load', clear, { once: true });
      img.addEventListener('error', clear, { once: true });
    });
  }

  initLazyImages();
})();
