/*
 * Meridian School: floating WhatsApp + Call buttons, and the Niaa chatbot.
 * Same on every page, same placement as the previous website.
 *
 * To change the number, edit PHONE below (country code first, digits only).
 * The Niaa chatbot is the NoPaperForms bot the school already uses; it loads after the page
 * has finished, so it never slows down the first view.
 */
(function () {
  'use strict';

  var PHONE = '919160222940';                 // +91 91602 22940
  var WHATSAPP_TEXT = 'Hello there!';

  // Niaa chatbot (NoPaperForms): same bot as the previous website
  var NIAA_WIDGET = '80224608f3074fffaa35c7bdc1565adc';
  var NIAA_SCRIPT = 'https://chatbot.in4.nopaperforms.com/en-gb/backend/bots/niaachtbtscpt.js/6b8b4f653ae74fdf9febf7acb0d680cc/' + NIAA_WIDGET;

  if (window.__meridianFloatingContact) { return; }
  window.__meridianFloatingContact = true;

  function el(tag, attrs) {
    var e = document.createElement(tag);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    return e;
  }

  function button(cls, href, label, icon, opensNewTab) {
    var a = el('a', { 'class': 'fc-btn ' + cls, href: href, 'aria-label': label, title: label });
    if (opensNewTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    var img = el('img', { src: icon, alt: '', width: '53', height: '53', decoding: 'async' });
    a.appendChild(img);
    return a;
  }

  function addButtons() {
    var wa = 'https://api.whatsapp.com/send?phone=' + PHONE + '&text=' + encodeURIComponent(WHATSAPP_TEXT);
    document.body.appendChild(button('fc-whatsapp', wa, 'Chat with us on WhatsApp', iconUrl('floating-whatsapp.png'), true));
    document.body.appendChild(button('fc-call', 'tel:+' + PHONE, 'Call us', iconUrl('floating-call.png'), false));
  }

  // icons live in Images/ next to the pages; keep the same ?v= as this script so they refresh together
  function iconUrl(name) {
    var v = '';
    var s = document.querySelector('script[src*="floating-contact.js"]');
    if (s) { var m = /[?&]v=([^&]+)/.exec(s.getAttribute('src') || ''); if (m) { v = '?v=' + m[1]; } }
    return 'Images/' + name + v;
  }

  // hide the buttons while the mobile menu or a pop-up is open (both lock the page scroll)
  function watchOverlays() {
    var root = document.documentElement;
    function sync() {
      var locked = document.body.style.overflow === 'hidden';
      root.classList.toggle('fc-hidden', locked);
    }
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['style'] });
    sync();
  }

  function loadChatbot() {
    if (document.querySelector('.npf_chatbots')) { return; }
    var holder = el('div', { 'class': 'npf_chatbots', 'data-w': NIAA_WIDGET });
    holder.style.display = 'none';
    document.body.appendChild(holder);
    var s = el('script', { type: 'text/javascript' });
    s.async = true;
    s.src = NIAA_SCRIPT;
    document.body.appendChild(s);
  }

  function start() {
    addButtons();
    watchOverlays();
    // the chatbot is the heaviest part: start it once the page is idle
    var go = function () { window.setTimeout(loadChatbot, 800); };
    if (document.readyState === 'complete') { go(); } else { window.addEventListener('load', go); }
  }

  if (document.body) { start(); } else { document.addEventListener('DOMContentLoaded', start); }
})();
