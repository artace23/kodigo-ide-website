'use strict';
// Kodigo IDE website. No frameworks, no trackers. The only request is to the public GitHub API for the latest release.
(function () {
	var REPO = 'artace23/kodigo-ide-releases';
	var root = document.documentElement;

	// ---- Language: Filipino by default, English on request; remembered in this browser only ----
	function stored() { try { return localStorage.getItem('kodigo-lang'); } catch (e) { return null; } }
	function remember(l) { try { localStorage.setItem('kodigo-lang', l); } catch (e) { /* private mode */ } }
	function setLang(l, save) {
		l = l === 'en' ? 'en' : 'fil';
		root.setAttribute('lang', l);
		if (save) { remember(l); }
		var t = root.getAttribute('data-title-' + l);
		if (t) { document.title = t; }
		var d = document.querySelector('meta[name="description"]');
		var dt = root.getAttribute('data-desc-' + l);
		if (d && dt) { d.setAttribute('content', dt); }
		document.querySelectorAll('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === l)); });
		root.dispatchEvent(new CustomEvent('kodigo-lang', { detail: l }));
	}
	setLang(stored() || 'fil', false);
	document.querySelectorAll('.lang button').forEach(function (b) {
		b.addEventListener('click', function () { setLang(b.getAttribute('data-lang'), true); });
	});

	// ---- Mobile menu ----
	var header = document.querySelector('.site-header');
	var mb = document.querySelector('.menu-btn');
	if (mb && header) {
		mb.addEventListener('click', function () {
			var open = header.classList.toggle('open');
			mb.setAttribute('aria-expanded', String(open));
		});
	}

	// ---- Latest release: version, size, SHA-256 and the direct installer link ----
	var targets = document.querySelectorAll('[data-dl]');
	if (targets.length || document.getElementById('dl-version')) {
		fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
			.then(function (r) { return r.ok ? r.json() : null; })
			.then(function (rel) {
				if (!rel || !rel.assets) { return; }
				var exe = rel.assets.filter(function (a) { return /^Kodigo-IDE-Setup-.*\.exe$/.test(a.name); })[0];
				if (!exe) { return; }
				var ok = typeof exe.browser_download_url === 'string' && exe.browser_download_url.indexOf('https://github.com/' + REPO + '/releases/download/') === 0;
				if (ok) { targets.forEach(function (a) { a.setAttribute('href', exe.browser_download_url); }); }
				var set = function (id, text) { document.querySelectorAll('[data-fill="' + id + '"]').forEach(function (el) { el.textContent = text; }); };
				set('version', String(rel.tag_name || '').replace(/^v/, ''));
				set('size', Math.round(exe.size / 1048576) + ' MB');
				set('file', exe.name);
				if (typeof exe.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(exe.digest)) { set('sha', exe.digest.slice(7).toLowerCase()); }
				document.querySelectorAll('.js-only').forEach(function (el) { el.hidden = false; });
			})
			.catch(function () { /* offline or rate-limited: the static links to the releases page still work */ });
	}
})();
