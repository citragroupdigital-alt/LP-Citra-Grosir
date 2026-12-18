(() => {
  'use strict';

  document.addEventListener('click', async event => {
    const copyBtn = event.target.closest('[data-cgs-copy-secret]');
    if (copyBtn) {
      event.preventDefault();
      const codeEl = document.getElementById('cgs-once-secret');
      if (!codeEl) return;
      try {
        await navigator.clipboard.writeText(codeEl.textContent.trim());
        copyBtn.textContent = 'Tersalin!';
        setTimeout(() => { copyBtn.textContent = 'Salin Secret'; }, 2500);
      } catch (_) {
        copyBtn.textContent = 'Salin manual (Ctrl+C)';
      }
      return;
    }

    if (typeof wp === 'undefined' || !wp.media) return;

    const pick = event.target.closest('[data-cgs-media-pick]');
    if (pick) {
      event.preventDefault();
      const wrap = pick.closest('.cgs-media-field');
      const input = wrap.querySelector('input[type="number"]');
      const preview = wrap.querySelector('.cgs-media-preview');
      const frame = wp.media({
        title: 'Pilih Gambar Citra Grosir',
        library: { type: 'image' },
        multiple: false,
      });
      frame.on('select', () => {
        const attachment = frame.state().get('selection').first().toJSON();
        input.value = String(attachment.id || 0);
        const url = (attachment.sizes && attachment.sizes.thumbnail ? attachment.sizes.thumbnail.url : attachment.url) || '';
        preview.textContent = '';
        if (url) {
          const img = document.createElement('img');
          img.src = url;
          img.alt = attachment.alt || attachment.title || '';
          preview.appendChild(img);
        }
      });
      frame.open();
      return;
    }

    const clear = event.target.closest('[data-cgs-media-clear]');
    if (clear) {
      event.preventDefault();
      const wrap = clear.closest('.cgs-media-field');
      wrap.querySelector('input[type="number"]').value = '0';
      const preview = wrap.querySelector('.cgs-media-preview');
      preview.textContent = 'Kosong';
    }
  });
})();
