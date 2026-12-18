/* Citra Grosir Landing Page Script — Zero third-party tags.
 * External CMP integrates via window.CitraConsent.set({ advertising, analytics }).
 */
(() => {
  'use strict';

  const cfg = window.CGS;
  const root = document.querySelector('.cgs-root');
  if (!cfg || !root) return;
  root.classList.add('cgs-js');

  const banner = root.querySelector('[data-cgs-banner]');
  const consentDialog = root.querySelector('[data-cgs-consent-dialog]');
  const proofDialog = root.querySelector('[data-cgs-proof-dialog]');
  const statusEl = root.querySelector('[data-cgs-status]');
  const stickyBar = root.querySelector('[data-cgs-sticky]');
  const heroCtaWrap = root.querySelector('[data-cgs-hero-cta]');
  const endGuards = Array.from(root.querySelectorAll('[data-cgs-end-guard]'));

  const DAY = 86400000;
  let consent = { storage: false, advertising: false, analytics: false, version: cfg.policyVersion };
  let memoryToken = null;
  let pending = false;
  let toastTimer = null;
  let heroPassed = false;
  const visibleGuards = new Set();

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

  function anyDialogOpen() {
    return Boolean((consentDialog && consentDialog.open) || (proofDialog && proofDialog.open));
  }

  function syncOverlays() {
    const bannerVisible = Boolean(banner && !banner.hidden);
    root.classList.toggle('cgs-has-banner', bannerVisible);
    if (!stickyBar) return;
    const show = heroPassed && visibleGuards.size === 0 && !bannerVisible && !anyDialogOpen();
    stickyBar.hidden = !show;
    root.classList.toggle('cgs-has-sticky', show);
  }

  function applyConsent(value, persist) {
    consent = {
      storage: value.advertising === true,
      advertising: value.advertising === true,
      analytics: value.analytics === true,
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
    captureClick();
  }

  function captureClick() {
    if (!consent.advertising) return {};
    const params = new URLSearchParams(location.search);
    const current = {};
    for (const key of ['gclid', 'gbraid', 'wbraid']) {
      const value = params.get(key);
      if (value && /^[A-Za-z0-9_-]{1,512}$/.test(value)) current[key] = value;
    }
    if (Object.keys(current).length) {
      const old = read('cgs-click');
      // Never extend existing browser click ID expiry beyond initial 90-day capture.
      if (!old || old.expires <= Date.now() || JSON.stringify(old.click) !== JSON.stringify(current)) {
        write('cgs-click', { click: current, expires: Date.now() + 90 * DAY });
      }
    }
    const saved = read('cgs-click');
    if (saved && saved.expires > Date.now() && saved.click) return saved.click;
    remove('cgs-click');
    return Object.keys(current).length ? current : {};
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
      if (cfg.consentMode === 'external') applyConsent(value || {}, false);
    },
    get() {
      return { ...consent };
    },
  });

  // Initialize consent mode
  if (cfg.consentMode === 'standalone') {
    const saved = read('cgs-consent');
    if (saved && saved.version === cfg.policyVersion && saved.expires > Date.now()) {
      applyConsent(saved, false);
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
  if (rejectBtn) rejectBtn.addEventListener('click', () => applyConsent({}, true));
  if (acceptBtn) acceptBtn.addEventListener('click', () => applyConsent({ advertising: true, analytics: true }, true));
  if (saveBtn && consentDialog) {
    saveBtn.addEventListener('click', () => applyConsent({
      advertising: Boolean(consentDialog.querySelector('[name="cgs-advertising"]')?.checked),
      analytics: Boolean(consentDialog.querySelector('[name="cgs-analytics"]')?.checked),
    }, true));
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
    const mockEl = proofDialog.querySelector('[data-cgs-proof-mock]');
    const dateEl = proofDialog.querySelector('[data-cgs-proof-date]');
    const prodEl = proofDialog.querySelector('[data-cgs-proof-products]');

    root.querySelectorAll('[data-cgs-proof-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.cgs-proof-card');
        const src = btn.dataset.proofSrc || '';
        const title = btn.dataset.proofTitle || 'Detail Bukti Transaksi Grosir';
        const date = btn.dataset.proofDate || '';
        const products = btn.dataset.proofProducts || '';
        if (titleEl) titleEl.textContent = title;
        if (dateEl) dateEl.textContent = date;
        if (prodEl) prodEl.textContent = products;

        if (src && imgEl && mockEl) {
          imgEl.src = src;
          imgEl.alt = title + ' — ' + products;
          imgEl.hidden = false;
          mockEl.hidden = true;
          mockEl.replaceChildren();
        } else if (imgEl && mockEl) {
          imgEl.hidden = true;
          imgEl.removeAttribute('src');
          mockEl.replaceChildren();
          const cardSvg = card ? card.querySelector('svg') : null;
          if (cardSvg) mockEl.appendChild(cardSvg.cloneNode(true));
          mockEl.hidden = false;
        }
        proofDialog.showModal();
        syncOverlays();
      });
    });
  }

  // IntersectionObserver for Sticky Mobile CTA (zero window scroll listeners)
  if ('IntersectionObserver' in window && stickyBar && heroCtaWrap) {
    heroPassed = heroCtaWrap.getBoundingClientRect().bottom <= 0;
    syncOverlays();
    const heroObserver = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      const passed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      if (passed !== heroPassed) {
        heroPassed = passed;
        syncOverlays();
      }
    }, { threshold: 0 });
    heroObserver.observe(heroCtaWrap);

    if (endGuards.length) {
      const endObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) visibleGuards.add(entry.target);
          else visibleGuards.delete(entry.target);
        });
        syncOverlays();
      }, { threshold: 0 });
      endGuards.forEach(el => endObserver.observe(el));
    }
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
      const timeout = setTimeout(() => controller.abort(), 2500);
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.nonce) headers['X-WP-Nonce'] = cfg.nonce;
        const response = await fetch(cfg.endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
          headers,
          body: JSON.stringify({
            request_id: randomHex(24),
            token: getBrowserToken(),
            cta_context: link.dataset.cgsCta,
            landing_path: cfg.landingPath || '/supplier-pakaian-dalam/',
            consent,
            click: captureClick(),
          }),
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
        slide.setAttribute('role', 'group');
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
    if (typeof carouselMq.addEventListener === 'function') {
      carouselMq.addEventListener('change', syncCarouselMode);
    } else if (typeof carouselMq.addListener === 'function') {
      carouselMq.addListener(syncCarouselMode);
    }
    syncCarouselMode();
  }

  root.querySelectorAll('[data-cgs-carousel]').forEach(initCarousel);

  // Progressive Lazy-Load Reveal & Deferred Image Observer (below-the-fold only; Hero LCP stays eager)
  function initLazyImages() {
    const lazyImgs = Array.from(root.querySelectorAll('img.cgs-photo[loading="lazy"], img[data-src]'));
    if (!lazyImgs.length) return;

    const markLoaded = img => {
      img.dataset.cgsLoaded = 'true';
      const frame = img.closest('.cgs-product-media, .cgs-about-media, .cgs-proof-preview');
      if (frame) frame.classList.remove('cgs-media-loading');
    };

    const hydrate = img => {
      if (img.dataset.srcset) {
        img.srcset = img.dataset.srcset;
        img.removeAttribute('data-srcset');
      }
      if (img.dataset.src) {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
      }
      if (img.complete && img.naturalWidth > 0) {
        markLoaded(img);
      }
    };

    const deferred = [];
    lazyImgs.forEach(img => {
      if (img.complete && img.naturalWidth > 0 && !img.dataset.src) {
        markLoaded(img);
        return;
      }
      const frame = img.closest('.cgs-product-media, .cgs-about-media, .cgs-proof-preview');
      if (frame) frame.classList.add('cgs-media-loading');

      const onDone = () => {
        if (typeof img.decode === 'function' && img.naturalWidth > 0) {
          img.decode().catch(() => {}).finally(() => markLoaded(img));
        } else {
          markLoaded(img);
        }
      };
      img.addEventListener('load', onDone, { once: true });
      img.addEventListener('error', () => markLoaded(img), { once: true });

      if (img.dataset.src || img.dataset.srcset) deferred.push(img);
    });

    if (!deferred.length) return;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          hydrate(entry.target);
        });
      }, { rootMargin: '250px 0px' });
      deferred.forEach(img => io.observe(img));
    } else {
      deferred.forEach(hydrate);
    }
  }

  initLazyImages();
})();
