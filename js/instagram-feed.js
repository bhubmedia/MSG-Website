/*
 * Meridian School: latest Instagram posts
 * ----------------------------------------
 * Shows the 4 newest posts (photos and videos) in the "Follow us on social media" section of each
 * campus page. New posts appear automatically because the page reads your feed every time it loads.
 *
 * SET UP: the feeds below point at instagram-feed.php on this website, which fetches the posts from
 * Instagram on the server. Paste each campus's access token into ig-data/config.php to switch it on.
 * Until a token is added (or if Instagram is down), the page keeps its fixed photos.
 *
 * Accepted feed formats (any one):
 *   - Behold style:            { "posts": [ { "permalink", "mediaType", "mediaUrl", "thumbnailUrl", "caption" } ] }
 *   - Instagram Graph API:     { "data":  [ { "permalink", "media_type", "media_url", "thumbnail_url", "caption" } ] }
 *   - A plain array of posts using either set of field names.
 * The feed URL must be HTTPS and must allow requests from the school website (CORS).
 *
 * Never put an Instagram access token in this file. Keep it in the service that produces the feed.
 */
(function () {
  'use strict';

  // Served by instagram-feed.php on the same website (tokens are kept on the server in ig-data/config.php).
  var FEEDS = {
    banjara: 'instagram-feed.php?campus=banjara',
    madhapur: 'instagram-feed.php?campus=madhapur',
    kukatpally: 'instagram-feed.php?campus=kukatpally'
  };

  var MAX_POSTS = 4;
  var TIMEOUT_MS = 7000;

  // Optional override from the page: window.MERIDIAN_INSTAGRAM_FEEDS = { banjara: '...' }
  if (window.MERIDIAN_INSTAGRAM_FEEDS) {
    for (var k in window.MERIDIAN_INSTAGRAM_FEEDS) { FEEDS[k] = window.MERIDIAN_INSTAGRAM_FEEDS[k]; }
  }

  function isHttps(u) { return typeof u === 'string' && /^https:\/\//i.test(u); }
  // A feed may be an https URL or a file on this same website, e.g. 'instagram-feed.php?campus=banjara'
  function isFeedUrl(u) { return isHttps(u) || (typeof u === 'string' && /^[A-Za-z0-9_\-\/.]+\.(php|json)(\?[A-Za-z0-9=&_\-]*)?$/.test(u)); }

  function pick(obj, names) {
    for (var i = 0; i < names.length; i++) {
      var v = obj[names[i]];
      if (v) { return v; }
    }
    return '';
  }

  function normalise(raw) {
    var list = Array.isArray(raw) ? raw : (raw && (raw.posts || raw.data || raw.items)) || [];
    var out = [];
    for (var i = 0; i < list.length && out.length < MAX_POSTS; i++) {
      var p = list[i] || {};
      var type = String(pick(p, ['mediaType', 'media_type', 'type'])).toUpperCase();
      var isVideo = type === 'VIDEO' || type === 'REEL';
      var sizes = p.sizes && (p.sizes.medium || p.sizes.large || p.sizes.small);
      var thumb = pick(p, ['thumbnailUrl', 'thumbnail_url']) || (sizes && sizes.mediaUrl) || '';
      var media = pick(p, ['mediaUrl', 'media_url']);
      var image = thumb || (isVideo ? '' : media);
      var link = pick(p, ['permalink', 'link', 'url']);
      if (!isHttps(link)) { continue; }
      out.push({
        link: link,
        image: isHttps(image) ? image : '',
        video: isVideo,
        caption: String(pick(p, ['caption', 'text']) || '').replace(/\s+/g, ' ').slice(0, 110)
      });
    }
    return out;
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(path, cls, fill) {
    var s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', cls);
    s.setAttribute('aria-hidden', 'true');
    if (fill) { s.setAttribute('fill', 'currentColor'); } else { s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); }
    var p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', path);
    s.appendChild(p);
    return s;
  }

  var PLAY = 'M8 5v14l11-7z';
  var IG = 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z';

  function tile(post, campusLabel) {
    var a = document.createElement('a');
    a.href = post.link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'relative aspect-square overflow-hidden group block bg-slate-200 rounded-md md:rounded-xl';
    a.setAttribute('data-ig-post', '');
    a.setAttribute('aria-label', (post.video ? 'Watch this video on Instagram' : 'View this post on Instagram') + (post.caption ? ': ' + post.caption : ''));

    if (post.image) {
      var img = document.createElement('img');
      img.src = post.image;
      img.alt = post.caption || ('Latest Instagram post from Meridian School ' + campusLabel);
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700';
      a.appendChild(img);
    } else {
      a.className += ' bg-gradient-to-br from-[#c42329] to-[#8a151a]';
    }

    if (post.video) {
      var badge = document.createElement('span');
      badge.className = 'absolute top-2 right-2 md:top-3 md:right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center';
      badge.appendChild(svg(PLAY, 'w-4 h-4', true));
      a.appendChild(badge);
    }

    var overlay = document.createElement('div');
    overlay.className = 'absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center';
    overlay.appendChild(svg(IG, 'w-8 h-8 md:w-10 md:h-10 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300', true));
    a.appendChild(overlay);
    return a;
  }

  function load(root) {
    var key = root.getAttribute('data-campus');
    var url = FEEDS[key];
    if (!isFeedUrl(url)) { return; }                     // not configured: keep the fixed photos

    var label = key.charAt(0).toUpperCase() + key.slice(1);
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;

    fetch(url, { cache: 'no-cache', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) { throw new Error('feed ' + r.status); } return r.json(); })
      .then(function (json) {
        var posts = normalise(json);
        if (!posts.length) { return; }
        var fallback = root.querySelectorAll('[data-ig-fallback]');
        // newest first; the same number of fixed tiles is removed so the grid always keeps 4 tiles
        for (var i = posts.length - 1; i >= 0; i--) { root.insertBefore(tile(posts[i], label), root.firstChild); }
        for (var j = 0; j < Math.min(posts.length, fallback.length); j++) { root.removeChild(fallback[fallback.length - 1 - j]); }
      })
      .catch(function () { /* feed unavailable: the fixed photos stay */ })
      .then(function () { if (timer) { clearTimeout(timer); } });
  }

  function init() {
    var roots = document.querySelectorAll('#ig-feed[data-campus]');
    for (var i = 0; i < roots.length; i++) { load(roots[i]); }
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
