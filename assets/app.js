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

	// ---- Latest release: version, size, SHA-256 and the direct installer link ----
	var targets = $$('[data-dl]');
	if (targets.length || $('[data-fill]')) {
		fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
			.then(function (r) { return r.ok ? r.json() : null; })
			.then(function (rel) {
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
