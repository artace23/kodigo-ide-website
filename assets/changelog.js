'use strict';
// Renders the release notes from GitHub Releases. Notes are markdown; they are turned into DOM nodes with
// textContent only (no innerHTML), and only https links are made clickable.
(function () {
	var REPO = 'artace23/kodigo-ide-releases';
	var list = document.getElementById('releases');
	if (!list) { return; }

	function inline(parent, text) {
		var re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\(https:\/\/[^)\s]+\))/g, last = 0, m;
		while ((m = re.exec(text))) {
			if (m.index > last) { parent.appendChild(document.createTextNode(text.slice(last, m.index))); }
			var t = m[0], el;
			if (t[0] === '`') { el = document.createElement('code'); el.textContent = t.slice(1, -1); }
			else if (t[0] === '*') { el = document.createElement('b'); el.textContent = t.slice(2, -2); }
			else {
				var mm = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(t);
				el = document.createElement('a'); el.textContent = mm[1]; el.href = mm[2]; el.rel = 'noopener';
			}
			parent.appendChild(el);
			last = m.index + t.length;
		}
		if (last < text.length) { parent.appendChild(document.createTextNode(text.slice(last))); }
	}

	function markdown(md, title) {
		var box = document.createElement('div'); box.className = 'body';
		var lines = String(md || '').replace(/\r/g, '').split('\n'), i = 0, ul = null;
		while (i < lines.length) {
			var ln = lines[i];
			if (/^```/.test(ln)) {
				var code = []; i++;
				while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
				var pre = document.createElement('pre'), c = document.createElement('code'); c.textContent = code.join('\n'); pre.appendChild(c); box.appendChild(pre); ul = null; i++; continue;
			}
			var h = /^(#{2,4})\s+(.*)$/.exec(ln);
			if (h && h[2].trim() === title) { i++; continue; }
			if (h) { var he = document.createElement(h[1].length === 2 ? 'h3' : 'h4'); inline(he, h[2]); box.appendChild(he); ul = null; i++; continue; }
			var li = /^\s*[-*]\s+(.*)$/.exec(ln);
			if (li) { if (!ul) { ul = document.createElement('ul'); box.appendChild(ul); } var l = document.createElement('li'); inline(l, li[1]); ul.appendChild(l); i++; continue; }
			ul = null;
			if (ln.trim()) { var p = document.createElement('p'); inline(p, ln.trim()); box.appendChild(p); }
			i++;
		}
		return box;
	}

	function render(releases) {
		list.textContent = '';
		var first = true;
		releases.forEach(function (r) {
			if (r.draft) { return; }
			var art = document.createElement('article'); art.className = 'release';
			var when = document.createElement('div'); when.className = 'when';
			var ver = document.createElement('div'); ver.className = 'ver'; ver.textContent = String(r.tag_name || r.name).replace(/^v/, 'v'); when.appendChild(ver);
			if (r.published_at) {
				var t = document.createElement('time'); t.setAttribute('datetime', r.published_at);
				t.textContent = new Date(r.published_at).toLocaleDateString(document.documentElement.lang === 'en' ? 'en-US' : 'fil-PH', { year: 'numeric', month: 'long', day: 'numeric' });
				when.appendChild(t);
			}
			if (first && !r.prerelease) { var b = document.createElement('span'); b.className = 'badge latest'; b.textContent = 'Latest'; when.appendChild(b); art.classList.add('latest'); first = false; }
			if (r.prerelease) { var pb = document.createElement('span'); pb.className = 'badge'; pb.textContent = 'Pre-release'; when.appendChild(pb); }
			art.appendChild(when);
			var body = markdown(r.body, r.name || r.tag_name);
			var exe = (r.assets || []).filter(function (x) { return /^Kodigo-IDE-Setup-.*\.exe$/.test(x.name); })[0];
			if (exe && typeof exe.browser_download_url === 'string' && exe.browser_download_url.indexOf('https://github.com/' + REPO + '/releases/download/') === 0) {
				var a = document.createElement('a'); a.className = 'more'; a.href = exe.browser_download_url; a.rel = 'noopener';
				a.textContent = document.documentElement.lang === 'en' ? 'Download ' + exe.name : 'I-download ang ' + exe.name; body.appendChild(a);
			}
			art.appendChild(body);
			list.appendChild(art);
		});
	}

	function snapshot() { return fetch('assets/releases.json').then(function (r) { return r.json(); }); }
	var fromGitHub = window.KodigoReleases ? window.KodigoReleases.get() : fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=30', { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) { if (!r.ok) { throw new Error('api'); } return r.json(); });
	fromGitHub
		.then(render)
		.catch(function () { return snapshot().then(render); })
		.catch(function () { list.textContent = 'Could not load the release notes. See GitHub for the full list.'; });
})();
