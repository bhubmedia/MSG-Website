/*
 * "Admissions Open 2027-28" attention grabber for the home page.
 *  1. A fixed announcement bar across the very top of the page (always visible, with an Apply Now button).
 *  2. A pop-up card a few seconds after the page loads (once per browser session).
 *  3. A pulsing glow on the main "Admissions" button in the hero section.
 * To change the year/text, edit the CONFIG block below.
 */
(function () {
  'use strict';

  var CONFIG = {
    year: '2027-28',
    link: 'https://admissions.meridianschool.in/',
    popupDelayMs: 2500,
    storageKey: 'meridianAdmissionPopupSeen'
  };

  var css = '' +
    '@keyframes ap-pulse{0%{box-shadow:0 0 0 0 rgba(196,35,41,.65)}70%{box-shadow:0 0 0 16px rgba(196,35,41,0)}100%{box-shadow:0 0 0 0 rgba(196,35,41,0)}}' +
    '@keyframes ap-blink{0%,100%{opacity:1}50%{opacity:.2}}' +
    '@keyframes ap-pop{0%{opacity:0;transform:translateY(18px) scale(.96)}100%{opacity:1;transform:none}}' +
    '@keyframes ap-marquee{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}' +
    '@keyframes ap-bg{0%{background-position:0% 50%}100%{background-position:200% 50%}}' +
    '@keyframes ap-ping{0%{box-shadow:0 0 0 0 rgba(74,222,128,.7)}70%{box-shadow:0 0 0 9px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}' +
    '@keyframes ap-shine{0%{left:-60%}55%,100%{left:130%}}' +
    '@keyframes ap-wiggle{0%,86%,100%{transform:none}89%{transform:rotate(-2deg) scale(1.04)}92%{transform:rotate(2deg) scale(1.04)}95%{transform:rotate(-1deg) scale(1.04)}}' +
    '@keyframes ap-fall{0%{transform:translate3d(0,-20px,0) rotate(0);opacity:1}100%{transform:translate3d(var(--dx),105vh,0) rotate(720deg);opacity:.9}}' +
    '@keyframes ap-glowtxt{0%,100%{text-shadow:0 0 10px rgba(255,200,80,.5)}50%{text-shadow:0 0 28px rgba(255,200,80,1)}}' +
    /* top banner */
    ':root{--ap-h:40px}' +
    '.ap-bar{position:fixed;top:0;left:0;right:0;height:var(--ap-h);z-index:55;display:flex;align-items:center;justify-content:center;gap:14px;overflow:hidden;text-decoration:none;color:#fff;background:linear-gradient(90deg,#0f172a 0%,#7f1218 45%,#c42329 100%);box-shadow:0 4px 14px rgba(15,23,42,.35);font:700 13px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;padding:0 12px}' +
    '.ap-bar::before{content:"";position:absolute;top:0;left:-40%;width:30%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.22),transparent);transform:skewX(-20deg);animation:ap-shine 4s infinite}' +
    '.ap-live2{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}' +
    '.ap-live2 i{width:9px;height:9px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 0 rgba(74,222,128,.7);animation:ap-ping 1.6s infinite}' +
    '.ap-yr{color:#ffd66b}' +
    '.ap-sep{opacity:.5}' +
    '.ap-btn2{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#c42329;padding:7px 14px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.1em;white-space:nowrap;transition:background .2s,color .2s}' +
    '.ap-bar:hover .ap-btn2{background:#ffd66b;color:#0f172a}' +    'html.ap-on header.fixed{top:var(--ap-h)!important}' +
    'html.ap-on.ap-off .ap-bar{display:none}' +
    'html.ap-on.ap-off header.fixed{top:0!important}' +
    /* hero button */
    '.ap-glow{animation:ap-pulse 1.8s infinite}' +
    /* pop-up */
    '.ap-overlay{position:fixed;inset:0;z-index:1000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.8);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}' +
    '.ap-overlay.ap-open{display:flex}' +
    '.ap-card{position:relative;width:100%;max-width:460px;background:#fff;border-radius:20px;overflow:hidden;text-align:center;box-shadow:0 30px 70px rgba(0,0,0,.45);animation:ap-pop .45s ease-out both;font-family:Inter,system-ui,sans-serif}' +
    '.ap-top{background:linear-gradient(135deg,#c42329,#ee7d31);color:#fff;padding:26px 24px 22px}' +
    '.ap-tag{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.18);padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}' +
    '.ap-tag i{width:8px;height:8px;border-radius:50%;background:#fff;animation:ap-blink 1s infinite}' +
    '.ap-top h2{margin:14px 0 0;font-size:30px;line-height:1.15;font-weight:800}' +
    '.ap-body{padding:24px 26px 28px}' +
    '.ap-body p{margin:0 0 22px;color:#475569;font-size:15px;line-height:1.6}' +
    '.ap-cta{display:block;background:#c42329;color:#fff;text-decoration:none;font-weight:700;font-size:15px;letter-spacing:.08em;text-transform:uppercase;padding:15px 20px;border-radius:10px;animation:ap-pulse 1.8s infinite;transition:background .2s}' +
    '.ap-cta:hover{background:#0f172a}' +
    '.ap-later{margin-top:14px;background:none;border:0;color:#64748b;font:600 13px Inter,system-ui,sans-serif;cursor:pointer;text-decoration:underline;text-underline-offset:3px}' +
    '.ap-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(15,23,42,.35);color:#fff;font-size:22px;line-height:1;cursor:pointer}' +
    '.ap-x:hover{background:rgba(15,23,42,.7)}' +
    '@media (max-width:640px){:root{--ap-h:36px}.ap-bar{font-size:11px;gap:8px;letter-spacing:.06em}.ap-sep,.ap-hide-sm{display:none}.ap-btn2{padding:6px 10px}.ap-top h2{font-size:26px}}' +
    '@media (prefers-reduced-motion:reduce){.ap-bar,.ap-bar::before,.ap-live2 i,.ap-glow,.ap-cta,.ap-cta::after,.ap-tag i,.ap-cta,.ap-card{animation:none!important}}';

  var overlay, lastFocus;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function closePopup() {
    if (!overlay) return;
    overlay.classList.remove('ap-open');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function openPopup() {
    if (document.body.style.overflow === 'hidden') return; // mobile menu or other pop-up already open
    lastFocus = document.activeElement;
    overlay.classList.add('ap-open');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.ap-cta').focus();
    try { sessionStorage.setItem(CONFIG.storageKey, '1'); } catch (e) {}
  }

  function buildPopup() {
    overlay = el('div', 'ap-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Admissions open ' + CONFIG.year);
    overlay.innerHTML =
      '<div class="ap-card">' +
        '<button type="button" class="ap-x" aria-label="Close">&times;</button>' +
        '<div class="ap-top"><span class="ap-tag"><i></i>Now Open</span><h2>Admissions Open<br>' + CONFIG.year + '</h2></div>' +
        '<div class="ap-body">' +
          '<p>Secure your child&rsquo;s seat at Meridian School for the ' + CONFIG.year + ' academic year. Fill in the admission form online &mdash; it only takes a few minutes.</p>' +
          '<a class="ap-cta" href="' + CONFIG.link + '" target="_blank" rel="noopener noreferrer">Apply Now</a>' +
          '<button type="button" class="ap-later">Maybe later</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.querySelector('.ap-x').addEventListener('click', closePopup);
    overlay.querySelector('.ap-later').addEventListener('click', closePopup);
    overlay.querySelector('.ap-cta').addEventListener('click', function () { setTimeout(closePopup, 150); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closePopup(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('ap-open')) closePopup();
    });
  }

  function buildBar() {
    var a = el('a', 'ap-bar', '<span class="ap-live2"><i></i>Admissions Open <span class="ap-yr">' + CONFIG.year + '</span></span><span class="ap-sep ap-hide-sm">&#8226;</span><span class="ap-hide-sm">Limited seats</span><span class="ap-btn2">Apply Now &rarr;</span>');    a.href = CONFIG.link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'Admissions open ' + CONFIG.year + ' - apply online');
    document.body.appendChild(a);
    var root = document.documentElement;
    root.classList.add('ap-on');
    // hide the banner while the mobile menu or a pop-up locks page scroll
    function sync() { root.classList.toggle('ap-off', document.body.style.overflow === 'hidden'); }
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['style'] });
    sync();
  }

  function glowHeroButton() {
    var b = document.querySelector('section a[href^="https://admissions.meridianschool.in"]');
    if (b) b.classList.add('ap-glow');
  }

  function start() {
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    buildPopup();
    buildBar();
    glowHeroButton();
    var seen = false;
    try { seen = sessionStorage.getItem(CONFIG.storageKey) === '1'; } catch (e) {}
    if (!seen) { window.setTimeout(openPopup, CONFIG.popupDelayMs); }
  }

  if (document.body) { start(); } else { document.addEventListener('DOMContentLoaded', start); }
})();