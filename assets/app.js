'use strict';
// Kodigo IDE website. No frameworks, no trackers. The only network request is to the public GitHub API
// for the latest release. Modules below are independent and each fails quietly.
(function () {
	var REPO = 'artace23/kodigo-ide-releases';
	var root = document.documentElement;
	var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
	var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
	root.classList.remove('no-js');
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// ---- Language: Filipino by default, English on request; remembered in this browser only ----
	function stored() { try { return localStorage.getItem('kodigo-lang'); } catch (e) { return null; } }
	function remember(l) { try { localStorage.setItem('kodigo-lang', l); } catch (e) { /* private mode */ } }
	function setLang(l, save) {
		l = l === 'en' ? 'en' : 'fil';
		root.setAttribute('lang', l);
		if (save) { remember(l); }
		var t = root.getAttribute('data-title-' + l);
		if (t) { document.title = t; }
		var d = $('meta[name="description"]');
		var dt = root.getAttribute('data-desc-' + l);
		if (d && dt) { d.setAttribute('content', dt); }
		$$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === l)); });
		root.dispatchEvent(new CustomEvent('kodigo-lang', { detail: l }));
	}
	setLang(stored() || 'fil', false);
	$$('.lang button').forEach(function (b) {
		b.addEventListener('click', function () { setLang(b.getAttribute('data-lang'), true); });
	});

	// ---- Navigation: scrolled state and the mobile menu ----
	var nav = $('.nav');
	if (nav) {
		var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 8); };
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		var mb = $('.menu-btn');
		if (mb) {
			var close = function () { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
			mb.addEventListener('click', function () {
				var open = nav.classList.toggle('open');
				mb.setAttribute('aria-expanded', String(open));
			});
			$$('.links a', nav).forEach(function (a) { a.addEventListener('click', close); });
			document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); } });
		}
	}

	// ---- Subtle fade-in as sections enter the viewport (skipped when reduced motion is requested) ----
	var reveals = $$('.reveal');
	if (reveals.length) {
		if (reduceMotion || !('IntersectionObserver' in window)) {
			reveals.forEach(function (el) { el.classList.add('in'); });
		} else {
			var io = new IntersectionObserver(function (entries) {
				entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
			}, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
			reveals.forEach(function (el) { io.observe(el); });
		}
	}

	// ---- Hero walkthrough: five short chapters recorded from the real app, shown as tabs. ----
	// ---- One chapter plays at a time, in the active language, and the next starts when it ends. ----
	// ---- It plays only while visible, stays still (poster only) for reduced motion or Data Saver until ----
	// ---- a chapter is chosen, and can be paused. ----
	var stage = $('#player');
	if (stage) {
		var video = $('.chapter-video', stage);
		var tabs = $$('.chapter', stage);
		var toggle = $('.video-toggle', stage);
		var saveData = !!(navigator.connection && navigator.connection.saveData);
		var small = window.innerWidth <= 800 || saveData;
		var userPaused = reduceMotion || saveData;
		var inView = false, idx = 0, loaded = -1, loadedLang = '';
		var lang = function () { return root.getAttribute('lang') === 'en' ? 'en' : 'fil'; };
		var fileFor = function (i) { return 'assets/video/ch' + (i + 1) + '-' + lang() + (small ? '-sm' : '') + '.mp4'; };
		var posterFor = function (i) { return 'assets/video/ch' + (i + 1) + '-poster-' + lang() + '.webp'; };
		var setBar = function (i, f) { var b = $('.ch-bar b', tabs[i]); if (b) { b.style.width = (Math.max(0, Math.min(1, f)) * 100) + '%'; } };
		var label = function () {
			var en = lang() === 'en';
			if (toggle) {
				toggle.setAttribute('aria-pressed', String(userPaused));
				toggle.setAttribute('aria-label', userPaused ? (en ? 'Play animation' : 'I-play ang animation') : (en ? 'Pause animation' : 'I-pause ang animation'));
			}
			video.setAttribute('aria-label', tabs[idx].getAttribute('data-label-' + lang()) || '');
			video.setAttribute('aria-labelledby', tabs[idx].id);
		};
		var select = function (i) {
			idx = i;
			tabs.forEach(function (t, n) { var on = n === i; t.setAttribute('aria-selected', String(on)); t.setAttribute('tabindex', on ? '0' : '-1'); if (!on) { setBar(n, 0); } });
			label();
			// on phones the tab strip scrolls sideways: keep the active chapter in view without moving the page
			var strip = tabs[i].parentElement;
			if (strip.scrollWidth > strip.clientWidth + 2) { strip.scrollTo({ left: Math.max(0, tabs[i].offsetLeft - 12), behavior: reduceMotion ? 'auto' : 'smooth' }); }
		};
		var warm = function (i) {   // let the browser fetch the next chapter quietly
			if (small && !saveData) { /* phones still prefetch the light file */ }
			if (saveData || i < 0 || i >= tabs.length) { return; }
			var l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'video'; l.href = fileFor(i); document.head.appendChild(l);
		};
		var play = function () { var p = video.play(); if (p && p.catch) { p.catch(function () { /* autoplay blocked: the poster stays */ }); } };
		var show = function (i, andPlay) {
			select(i);
			if (loaded !== i || loadedLang !== lang()) { video.poster = posterFor(i); video.src = fileFor(i); loaded = i; loadedLang = lang(); video.load(); }
			else if (andPlay) { video.currentTime = 0; }
			setBar(i, 0);
			if (andPlay) { play(); }
		};
		var sync = function () {
			if (inView && !userPaused && !document.hidden) { if (loaded < 0) { show(idx, true); } else { play(); } }
			else if (loaded >= 0) { video.pause(); }
		};
		video.addEventListener('timeupdate', function () { if (video.duration) { setBar(idx, video.currentTime / video.duration); } });
		video.addEventListener('playing', function () { warm((idx + 1) % tabs.length); });
		video.addEventListener('ended', function () { setBar(idx, 1); if (!userPaused) { show((idx + 1) % tabs.length, true); } });
		tabs.forEach(function (t, n) {
			t.addEventListener('click', function () { userPaused = false; label(); show(n, true); });
			t.addEventListener('keydown', function (e) {
				var k = e.key, to = k === 'ArrowRight' ? (n + 1) % tabs.length : k === 'ArrowLeft' ? (n + tabs.length - 1) % tabs.length : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : -1;
				if (to < 0) { return; }
				e.preventDefault(); tabs[to].focus(); userPaused = false; label(); show(to, true);
			});
		});
		if (toggle) { toggle.addEventListener('click', function () { userPaused = !userPaused; label(); sync(); }); }
		if ('IntersectionObserver' in window) {
			new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; sync(); }, { threshold: 0.25 }).observe($('.video-frame', stage));
		} else { inView = true; }
		document.addEventListener('visibilitychange', sync);
		root.addEventListener('kodigo-lang', function () { video.poster = posterFor(idx); label(); if (loaded >= 0) { show(idx, !userPaused && inView); } });
		video.poster = posterFor(0); label(); sync();
	}

	// ---- The thread: one line that links the section artworks, node to node, down the page. ----
	// ---- It runs in the side margins and the empty gaps between sections (never across text), lights up in ----
	// ---- amber as you scroll, and is drawn only where the margins are wide enough. Static for reduced motion. ----
	(function () {
		var mainEl = $('main#main');
		var anchors = [
			{ el: $('.hero'), hub: [0.6460, 0.3506] },        // the lit node of each artwork, as a fraction of its box
			{ el: $('#features'), hub: [0.5, 0.5] },
			{ el: $('#philosophy'), hub: [0.2408, 0.5397] },
			{ el: $('#previous'), hub: [0.8726, 0.5] }
		];
		if (!mainEl || !$('#download') || !anchors.every(function (a) { return a.el; })) { return; }
		var NS = 'http://www.w3.org/2000/svg';
		var wide = window.matchMedia('(min-width: 1240px)');
		var svg = null, lit = null, nodes = [], total = 0, ticking = false;

		function el(name, attrs) { var e = document.createElementNS(NS, name); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
		function pseudoBox(section) {
			var r = section.getBoundingClientRect(), cs = getComputedStyle(section, '::before');
			var w = parseFloat(cs.width), h = parseFloat(cs.height), x = parseFloat(cs.left), y = parseFloat(cs.top);
			if (isNaN(x)) { x = r.width - parseFloat(cs.right) - w; }
			if (isNaN(y)) { y = r.height - parseFloat(cs.bottom) - h; }
			return { x: r.left + window.scrollX + x, y: r.top + window.scrollY + y, w: w, h: h };
		}
		function rounded(pts, r) {          // straight runs joined by small rounded corners
			var d = 'M' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
			for (var i = 1; i < pts.length - 1; i++) {
				var a = pts[i - 1], b = pts[i], c = pts[i + 1];
				var l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), k = Math.min(r, l1 / 2, l2 / 2);
				var p1 = { x: b.x - (b.x - a.x) / l1 * k, y: b.y - (b.y - a.y) / l1 * k }, p2 = { x: b.x + (c.x - b.x) / l2 * k, y: b.y + (c.y - b.y) / l2 * k };
				d += ' L' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' Q' + b.x.toFixed(1) + ' ' + b.y.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
			}
			var e = pts[pts.length - 1];
			return d + ' L' + e.x.toFixed(1) + ' ' + e.y.toFixed(1);
		}
		function remove() { if (svg && svg.parentNode) { svg.parentNode.removeChild(svg); } svg = lit = null; nodes = []; }
		function layout() {
			if (!wide.matches) { remove(); return; }
			var mr = mainEl.getBoundingClientRect(), ox = mr.left + window.scrollX, oy = mr.top + window.scrollY;
			var cr = $('.container', anchors[0].el).getBoundingClientRect();
			var gap = Math.max(0, mr.right - cr.right) / 2;
			var R = cr.right + gap - ox, L = cr.left - gap - ox;
			var hubs = anchors.map(function (a) { var b = pseudoBox(a.el); return { x: b.x + a.hub[0] * b.w - ox, y: b.y + a.hub[1] * b.h - oy }; });
			var y1 = $('#philosophy').getBoundingClientRect().top + window.scrollY - oy + 56;   // middle of the empty gap before Philosophy
			var y2 = $('#download').getBoundingClientRect().top + window.scrollY - oy + 56;     // middle of the empty gap before Download
			var h = hubs[0], f = hubs[1], p = hubs[2], a = hubs[3];
			var pts = [h, { x: R, y: h.y }, { x: R, y: y1 }, { x: L, y: y1 }, { x: L, y: y2 }, { x: R, y: y2 }, { x: R, y: a.y }, a];
			var d = rounded(pts, 16);
			remove();
			svg = el('svg', { 'class': 'thread', width: mr.width, height: mr.height, viewBox: '0 0 ' + mr.width + ' ' + mr.height, 'aria-hidden': 'true' });
			svg.appendChild(el('path', { 'class': 't-stub', d: 'M' + R.toFixed(1) + ' ' + f.y.toFixed(1) + ' L' + f.x.toFixed(1) + ' ' + f.y.toFixed(1) }));
			svg.appendChild(el('path', { 'class': 't-stub', d: 'M' + L.toFixed(1) + ' ' + p.y.toFixed(1) + ' L' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) }));
			var base = el('path', { 'class': 't-base', d: d }); svg.appendChild(base);
			lit = el('path', { 'class': 't-lit', d: d }); svg.appendChild(lit);
			total = base.getTotalLength(); lit.style.strokeDasharray = total + ' ' + total;
			nodes = [[R, h.y], [R, f.y], [R, y1], [L, y1], [L, p.y], [L, y2], [R, y2], [R, a.y]].map(function (n) {
				var c = el('circle', { 'class': 't-node', cx: n[0].toFixed(1), cy: n[1].toFixed(1), r: 3.6 }); svg.appendChild(c); return { c: c, y: n[1] };
			});
			mainEl.insertBefore(svg, mainEl.firstChild);
			if (reduceMotion) { svg.classList.add('static'); lit.style.strokeDashoffset = '0'; nodes.forEach(function (n) { n.c.classList.add('on'); }); }
			else { update(); }
		}
		function update() {
			ticking = false;
			if (!svg || reduceMotion) { return; }
			var target = window.scrollY + window.innerHeight * 0.6 - (mainEl.getBoundingClientRect().top + window.scrollY);
			var lo = 0, hi = total;
			for (var i = 0; i < 18; i++) { var mid = (lo + hi) / 2; if (lit.getPointAtLength(mid).y < target) { lo = mid; } else { hi = mid; } }
			var len = target <= lit.getPointAtLength(0).y ? 0 : target >= lit.getPointAtLength(total).y ? total : hi;
			lit.style.strokeDashoffset = String(total - len);
			nodes.forEach(function (n) { n.c.classList.toggle('on', n.y <= target); });
		}
		window.addEventListener('scroll', function () { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }, { passive: true });
		var later = null; var relayout = function () { clearTimeout(later); later = setTimeout(layout, 120); };
		window.addEventListener('resize', relayout);
		if (wide.addEventListener) { wide.addEventListener('change', layout); }
		if ('ResizeObserver' in window) { new ResizeObserver(relayout).observe(mainEl); }   // content changes (language, archive rows) move the anchors
		window.addEventListener('load', layout);
		root.addEventListener('kodigo-lang', relayout);
		layout();
	})();

	// ---- Docs: highlight the section being read in the sidebar ----
	var side = $('.side');
	if (side && 'IntersectionObserver' in window) {
		var links = $$('a[href^="#"]', side);
		var map = {};
		links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
		var current = null;
		var so = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (en.isIntersecting && map[en.target.id]) {
					if (current) { current.classList.remove('active'); current.removeAttribute('aria-current'); }
					current = map[en.target.id];
					current.classList.add('active'); current.setAttribute('aria-current', 'true');
				}
			});
		}, { rootMargin: '-72px 0px -70% 0px', threshold: 0 });
		$$('.prose section[id]').forEach(function (s) { so.observe(s); });
		// A short last section can never reach the highlight zone, so at the bottom of the page it is the active one.
		window.addEventListener('scroll', function () {
			if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && links.length) {
				var last = links[links.length - 1];
				if (current !== last) { if (current) { current.classList.remove('active'); current.removeAttribute('aria-current'); } current = last; last.classList.add('active'); last.setAttribute('aria-current', 'true'); }
			}
		}, { passive: true });
	}

	// ---- Code blocks: a copy button on every <pre> ----
	$$('pre').forEach(function (pre) {
		if (!navigator.clipboard) { return; }
		var btn = document.createElement('button');
		btn.type = 'button'; btn.className = 'copy-btn';
		var idle = function () { btn.textContent = root.getAttribute('lang') === 'en' ? 'Copy' : 'Kopyahin'; };
		idle();
		btn.addEventListener('click', function () {
			var code = $('code', pre);
			navigator.clipboard.writeText((code || pre).innerText.replace(/\s+$/, '')).then(function () {
				btn.textContent = root.getAttribute('lang') === 'en' ? 'Copied' : 'Nakopya';
				setTimeout(idle, 1600);
			}, function () { /* clipboard blocked: leave the button as is */ });
		});
		root.addEventListener('kodigo-lang', idle);
		pre.appendChild(btn);
	});

	// ---- One shared GitHub call: the releases list, kept for 10 minutes in this browser tab. ----
	// ---- The download box, the archive and the changelog all read from it, so a visit costs at most one ----
	// ---- request (GitHub allows 60 an hour per address for anonymous callers). ----
	var releasesPromise = null;
	function getReleases() {
		if (releasesPromise) { return releasesPromise; }
		try {
			var c = JSON.parse(sessionStorage.getItem('kodigo-releases'));
			if (c && Array.isArray(c.d) && Date.now() - c.t < 600000) { releasesPromise = Promise.resolve(c.d); return releasesPromise; }
		} catch (e) { /* storage unavailable */ }
		releasesPromise = fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=30', { headers: { Accept: 'application/vnd.github+json' } })
			.then(function (r) { if (!r.ok) { throw new Error('api ' + r.status); } return r.json(); })
			.then(function (d) {
				var slim = d.map(function (r) {
					return { tag_name: r.tag_name, name: r.name, published_at: r.published_at, html_url: r.html_url, prerelease: r.prerelease, draft: r.draft, body: r.body,
						assets: (r.assets || []).map(function (a) { return { name: a.name, size: a.size, digest: a.digest, browser_download_url: a.browser_download_url }; }) };
				});
				try { sessionStorage.setItem('kodigo-releases', JSON.stringify({ t: Date.now(), d: slim })); } catch (e) { /* full or blocked */ }
				return slim;
			});
		return releasesPromise;
	}
	window.KodigoReleases = { get: getReleases };

	// ---- Previous versions: older installers listed on this site, each with its checksum ----
	var vbox = $('#versions');
	if (vbox) {
		var vprefix = 'https://github.com/' + REPO + '/releases/download/';
		var bi = function (fil, en) {
			var f = document.createDocumentFragment();
			var a = document.createElement('span'); a.className = 'fil'; a.textContent = fil;
			var b = document.createElement('span'); b.className = 'en'; b.textContent = en;
			f.appendChild(a); f.appendChild(b); return f;
		};
		var showVersions = function (all) {
			var list = all.filter(function (r) { return !r.draft && (r.assets || []).some(function (x) { return /^Kodigo-IDE-Setup-.*\.exe$/.test(x.name); }); });
			var latest = list.filter(function (r) { return !r.prerelease; })[0];
			list = list.filter(function (r) { return r !== latest; });
			vbox.textContent = '';
			if (!list.length) { var p = document.createElement('p'); p.className = 'quiet'; p.appendChild(bi('Wala pang mas lumang bersyon.', 'No earlier versions yet.')); vbox.appendChild(p); return; }
			list.forEach(function (r) {
				var exe = r.assets.filter(function (x) { return /^Kodigo-IDE-Setup-.*\.exe$/.test(x.name); })[0];
				var row = document.createElement('div'); row.className = 'vrow';
				var v = document.createElement('div'); v.className = 'v'; v.textContent = String(r.tag_name || '');
				if (r.prerelease) { var pb = document.createElement('span'); pb.className = 'badge'; pb.textContent = 'Pre-release'; v.appendChild(pb); }
				row.appendChild(v);
				var when = document.createElement('div'); when.className = 'when';
				if (r.published_at) {
					var d = new Date(r.published_at), o = { year: 'numeric', month: 'long', day: 'numeric' };
					var wf = document.createElement('span'); wf.className = 'fil'; wf.textContent = d.toLocaleDateString('fil-PH', o);
					var we = document.createElement('span'); we.className = 'en'; we.textContent = d.toLocaleDateString('en-US', o);
					when.appendChild(wf); when.appendChild(we);
				}
				row.appendChild(when);
				var size = document.createElement('div'); size.className = 'size'; size.textContent = Math.round(exe.size / 1048576) + ' MB'; row.appendChild(size);
				var sha = document.createElement('div'); sha.className = 'sha';
				sha.textContent = typeof exe.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(exe.digest) ? exe.digest.slice(7).toLowerCase() : '';
				row.appendChild(sha);
				if (typeof exe.browser_download_url === 'string' && exe.browser_download_url.indexOf(vprefix) === 0) {
					var dl = document.createElement('a'); dl.className = 'btn sm'; dl.href = exe.browser_download_url; dl.rel = 'noopener';
					dl.appendChild(bi('I-download', 'Download')); row.appendChild(dl);
				}
				vbox.appendChild(row);
			});
		};
		getReleases()
			.catch(function () { return fetch('assets/releases.json').then(function (r) { return r.json(); }); })   // saved copy if GitHub is unreachable
			.then(showVersions)
			.catch(function () { vbox.textContent = ''; var p = document.createElement('p'); p.className = 'quiet'; p.appendChild(bi('Hindi ma-load ang listahan ng mga bersyon ngayon.', 'The list of versions could not be loaded right now.')); vbox.appendChild(p); });
	}

	// ---- Latest release: version, size, SHA-256 and the direct installer link ----
	var targets = $$('[data-dl]');
	if (targets.length || $('[data-fill]')) {
		getReleases()   // no saved-copy fallback here: a stale version or checksum next to a fresh download would mislead
			.then(function (list) {
				var rel = list.filter(function (r) { return !r.draft && !r.prerelease; })[0];
				if (!rel || !rel.assets) { return; }
				var exe = rel.assets.filter(function (a) { return /^Kodigo-IDE-Setup-.*\.exe$/.test(a.name); })[0];
				if (!exe) { return; }
				var prefix = 'https://github.com/' + REPO + '/releases/download/';
				if (typeof exe.browser_download_url === 'string' && exe.browser_download_url.indexOf(prefix) === 0) {
					targets.forEach(function (a) { a.setAttribute('href', exe.browser_download_url); });
				}
				var set = function (id, text) { $$('[data-fill="' + id + '"]').forEach(function (el) { el.textContent = text; }); };
				set('version', String(rel.tag_name || '').replace(/^v/, ''));
				set('size', Math.round(exe.size / 1048576) + ' MB');
				set('file', exe.name);
				if (rel.published_at) {
					var d = new Date(rel.published_at);
					set('date-en', d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
					set('date-fil', d.toLocaleDateString('fil-PH', { year: 'numeric', month: 'long', day: 'numeric' }));
				}
				if (typeof exe.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(exe.digest)) { set('sha', exe.digest.slice(7).toLowerCase()); }
				$$('.js-only').forEach(function (el) { el.hidden = false; });
				root.classList.add('has-release');
			})
			.catch(function () { /* offline or rate-limited: the static links to the releases page still work */ });
	}
})();
