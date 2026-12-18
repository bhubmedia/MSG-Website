/*
 * Virtual tour video pop-up.
 * Any element with data-tour-video="path/to/video" opens a full-screen pop-up
 * and the video starts playing automatically. Close with the X button, the
 * Esc key, or a click outside the video.
 */
(function () {
  'use strict';

  var css = '' +
    '.vt-overlay{position:fixed;inset:0;z-index:1000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.92);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
    '.vt-overlay.vt-open{display:flex}' +
    '.vt-box{position:relative;width:100%;max-width:1100px}' +
    '.vt-title{color:#fff;font:600 14px/1.4 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;margin:0 48px 10px 2px}' +
    '.vt-frame{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:14px;overflow:hidden;box-shadow:0 25px 60px rgba(0,0,0,.5)}' +
    '.vt-frame video{width:100%;height:100%;display:block;background:#000;object-fit:contain}' +
    '.vt-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:500 14px Inter,system-ui,sans-serif;pointer-events:none;transition:opacity .3s}' +
    '.vt-loading.vt-hide{opacity:0}' +
    '.vt-close{position:absolute;top:-4px;right:0;width:40px;height:40px;border:0;border-radius:50%;background:#c42329;color:#fff;font-size:22px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
    '.vt-close:hover{background:#a31d22}' +
    '.vt-close:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '@media (max-width:640px){.vt-overlay{padding:8px}.vt-frame{border-radius:10px}}';

  var overlay, video, loading, titleEl, closeBtn, lastFocus, built = false;

  function build() {
    if (built) return;
    built = true;
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    overlay = document.createElement('div');
    overlay.className = 'vt-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Virtual tour video');
    overlay.innerHTML =
      '<div class="vt-box">' +
        '<p class="vt-title"></p>' +
        '<button type="button" class="vt-close" aria-label="Close video">&times;</button>' +
        '<div class="vt-frame">' +
          '<video controls playsinline preload="none"></video>' +
          '<div class="vt-loading">Loading video&hellip;</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    video = overlay.querySelector('video');
    loading = overlay.querySelector('.vt-loading');
    titleEl = overlay.querySelector('.vt-title');
    closeBtn = overlay.querySelector('.vt-close');

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    video.addEventListener('playing', function () { loading.classList.add('vt-hide'); });
    video.addEventListener('waiting', function () { loading.classList.remove('vt-hide'); });
    video.addEventListener('error', function () { loading.textContent = 'Sorry, the video could not be played. Please try again later.'; loading.classList.remove('vt-hide'); });
    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('vt-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }
    });
  }

  function open(src, title) {
    build();
    lastFocus = document.activeElement;
    titleEl.textContent = title || 'Virtual Tour';
    loading.textContent = 'Loading video…';
    loading.classList.remove('vt-hide');
    video.src = src;
    video.preload = 'auto';
    overlay.classList.add('vt-open');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
    var p = video.play();
    if (p && p.catch) {
      // Some browsers refuse sound-on autoplay; fall back to muted so it still starts.
      p.catch(function () { video.muted = true; video.play().catch(function () {}); });
    }
  }

  function close() {
    if (!overlay) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.muted = false;
    overlay.classList.remove('vt-open');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-tour-video]') : null;
    if (!el) return;
    e.preventDefault();
    open(el.getAttribute('data-tour-video'), el.getAttribute('data-tour-title'));
  });
})();
