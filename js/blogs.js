/* Meridian School - renders scheduled blogs (from blogs-feed.php) into the Campus Life page #blogGrid
 * - keeps bold text, lists and tables from the blog documents
 * - turns the "Internal Link" notes into real links (other blogs, branch pages, admissions)
 * - uses each blog's Meta Title / Meta Description / URL Slug while it is open
 */
(function () {
    'use strict';
    var grid = document.getElementById('blogGrid');
    if (!grid) return;

    var ADMISSIONS = 'https://admissions.meridianschool.in/';
    var BRANCH = {
        'banjara hills': '/ib-cbse-cambridge-school-banjara-hills',
        'madhapur': '/ib-cbse-cambridge-school-madhapur',
        'kukatpally': '/cbse-school-kukatpally-hyderabad',
        'uppal': 'https://www.meridianschooluppal.in/',
        'kompally': 'https://meridiankompally.com/',
        'warangal': 'https://www.meridianschoolwarangal.in/'
    };
    // link-note names that point at one of our own blogs (value = blog slug)
    var BLOG_ALIAS = {
        'activity-based learning page': 'activity-based-learning-hyderabad',
        'activity-based learning blog': 'activity-based-learning-hyderabad',
        'existing activity-based learning page': 'activity-based-learning-hyderabad',
        'holistic education page': 'holistic-education-hyderabad',
        'holistic education blog': 'holistic-education-hyderabad',
        'ai in school education blog': 'ai-in-school-education-hyderabad',
        'best schools in hyderabad page': 'best-schools-in-hyderabad-parent-guide',
        'best schools in hyderabad blog': 'best-schools-in-hyderabad-parent-guide',
        'cbse schools in hyderabad page': 'cbse-schools-in-hyderabad-parent-guide',
        'in-year admissions blog': 'in-year-admissions-hyderabad',
        'sports fest blog': 'sports-fest-in-meridian-schools',
        'resilience and emotional intelligence blog': 'resilience-emotional-intelligence-school-education',
        'school assessment reports blog': 'understand-school-assessment-reports-hyderabad'
    };

    function norm(s) { return String(s || '').toLowerCase().replace(/[\u2019']/g, "'").replace(/\s+/g, ' ').trim(); }

    /* Where does a link note point? returns {blog:slug} | {href:url} | null */
    function resolveTarget(target, anchor, bySlug, byTitle) {
        var t = norm(target).replace(/^published blog:\s*/, '');
        if (BLOG_ALIAS[t] && bySlug[BLOG_ALIAS[t]]) return { blog: BLOG_ALIAS[t] };
        if (BLOG_ALIAS[t]) return null; // our blog, but not published yet
        if (byTitle[t]) return { blog: byTitle[t] };
        if (/^((main website |meridian schools? )?home page|central meridian homepage)$/.test(t)) return { href: '/' };
        if (t === 'about us page') return { href: '/about-meridian-schools-hyderabad' };
        if (/^(existing )?central admissions page$/.test(t)) return { href: ADMISSIONS };
        if (/^(existing cbse curriculum page|central meridian curriculum main page)$/.test(t)) return { href: '/cbse-ib-cambridge-schools-curriculum' };
        if (/\bib\b/.test(t)) return null;
        var campus = null;
        Object.keys(BRANCH).forEach(function (k) { if (t.indexOf(k) !== -1) campus = k; });
        if (campus) {
            if (/admission/.test(t)) return { href: ADMISSIONS };
            if (/branch (blog)/.test(t)) return null;
            return { href: BRANCH[campus] };
        }
        // note names a blog by another route: try the link's own wording as a blog title
        var a = norm(anchor);
        if (byTitle[a]) return { blog: byTitle[a] };
        return null;
    }

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }

    function buildCard(p) {
        var a = el('article', 'blog-post bg-white rounded-2xl md:rounded-3xl overflow-hidden shadow-sm hover:shadow-xl border border-slate-100 group transition-all duration-500 flex flex-col transform hover:-translate-y-1');
        a.setAttribute('data-category', p.category);
        a.setAttribute('data-slug', p.slug);
        a.setAttribute('data-published', '1');
        a.setAttribute('data-meta-title', p.meta_title || '');
        a.setAttribute('data-meta-desc', p.meta_description || '');

        var top = el('div', 'relative h-48 md:h-60 overflow-hidden shrink-0');
        var img = el('img', 'blog-img w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700');
        img.src = p.image + '?v=2.0';
        img.alt = p.alt || p.title;
        img.loading = 'lazy';
        top.appendChild(img);
        top.appendChild(el('div', 'blog-category absolute top-4 left-4 bg-white/95 backdrop-blur px-3 py-1 rounded text-xs md:text-xs font-bold text-[#c42329] uppercase tracking-wider shadow-sm', p.category));
        a.appendChild(top);

        var body = el('div', 'p-6 md:p-8 flex flex-col flex-grow');
        body.appendChild(el('span', 'blog-meta text-xs md:text-xs text-slate-400 font-bold mb-3 tracking-widest uppercase', p.date + ' \u2022 ' + p.campus));
        body.appendChild(el('h3', 'blog-title text-lg md:text-xl font-bold text-slate-900 mb-3 md:mb-4 group-hover:text-[#c42329] transition-colors leading-tight', p.title));
        body.appendChild(el('p', 'text-slate-500 text-sm md:text-base mb-6 line-clamp-3 font-light', p.excerpt));

        var full = el('div', 'blog-full-content hidden');
        full.innerHTML = p.html;
        body.appendChild(full);

        var btn = el('button', 'mt-auto text-left text-[#0f172a] font-bold text-xs md:text-sm flex items-center gap-2 group-hover:text-[#c42329] transition-colors uppercase tracking-wider');
        btn.type = 'button';
        btn.appendChild(document.createTextNode('Read Story '));
        btn.appendChild(el('span', 'transform group-hover:translate-x-1 transition-transform', '\u2192'));
        btn.addEventListener('click', function () { window.openBlogModal(btn); });
        body.appendChild(btn);

        a.appendChild(body);
        return a;
    }

    /* Turn the link notes into real links, or drop them when the target does not exist (yet) */
    function resolveLinks(posts) {
        var bySlug = {}, byTitle = {};
        posts.forEach(function (p) { bySlug[p.slug] = p; byTitle[norm(p.title)] = p.slug; });
        Array.prototype.forEach.call(grid.querySelectorAll('.blog-full-content a.blog-link'), function (a) {
            var res = resolveTarget(a.getAttribute('data-link'), a.getAttribute('data-anchor'), bySlug, byTitle);
            var related = a.parentNode && a.parentNode.classList && a.parentNode.classList.contains('blog-related') ? a.parentNode : null;
            if (!res) {
                if (related) { related.remove(); }
                else { while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a); a.remove(); }
                return;
            }
            if (res.blog) {
                a.setAttribute('href', '/school-campus-life-activities-hyderabad?blog=' + res.blog);
                a.setAttribute('data-blog', res.blog);
            } else {
                a.setAttribute('href', res.href);
                a.setAttribute('target', '_blank');
                a.setAttribute('rel', 'noopener noreferrer');
            }
            a.removeAttribute('data-link');
            a.removeAttribute('data-anchor');
        });
    }

    /* Blog-to-blog links open that blog's pop-up (the page stays put) */
    document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('#modalBody a[data-blog]') : null;
        if (!a) return;
        var card = grid.querySelector('[data-slug="' + a.getAttribute('data-blog') + '"]');
        if (!card) return;
        e.preventDefault();
        var btn = card.querySelector('button');
        if (btn) btn.click();
        var scroller = document.querySelector('#blogModalContent .overflow-y-auto');
        if (scroller) scroller.scrollTop = 0;
    });

    /* While a blog is open: its Meta Title / Meta Description / URL (?blog=slug) are used */
    var origTitle = document.title, descTag = document.querySelector('meta[name="description"]'), origDesc = descTag ? descTag.getAttribute('content') : '', origUrl = location.pathname + location.search;
    var inlineOpen = window.openBlogModal, inlineClose = window.closeBlogModal;
    if (typeof inlineOpen === 'function') {
        window.openBlogModal = function (button) {
            inlineOpen(button);
            var art = button.closest('article');
            if (art && art.getAttribute('data-slug')) {
                if (art.getAttribute('data-meta-title')) document.title = art.getAttribute('data-meta-title');
                if (descTag && art.getAttribute('data-meta-desc')) descTag.setAttribute('content', art.getAttribute('data-meta-desc'));
                try { history.replaceState(null, '', origUrl.split('?')[0] + '?blog=' + art.getAttribute('data-slug') + '#blogs'); } catch (err) {}
            }
        };
    }
    if (typeof inlineClose === 'function') {
        window.closeBlogModal = function () {
            inlineClose();
            document.title = origTitle;
            if (descTag) descTag.setAttribute('content', origDesc);
            try { history.replaceState(null, '', origUrl.split('?')[0] + '#blogs'); } catch (err) {}
        };
    }

    function render(posts) {
        if (!posts.length) return; // nothing published yet: keep existing cards
        Array.prototype.slice.call(grid.querySelectorAll('.blog-post')).forEach(function (n) { n.remove(); });
        var frag = document.createDocumentFragment();
        posts.forEach(function (p) { frag.appendChild(buildCard(p)); });
        grid.appendChild(frag);
        resolveLinks(posts);
        document.dispatchEvent(new CustomEvent('blogs:updated'));

        var want = new URLSearchParams(location.search).get('blog');
        if (want) {
            var card = grid.querySelector('[data-slug="' + want.replace(/[^a-z0-9-]/gi, '') + '"]');
            if (card) {
                card.style.display = 'flex';
                var b = card.querySelector('button');
                if (b) b.click();
            }
        }
    }

    fetch('/blogs-feed.php', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : { posts: [] }; })
        .then(function (d) { render(d.posts || []); })
        .catch(function () { /* keep existing cards */ });
})();