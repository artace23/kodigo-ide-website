# Kodigo IDE website

Static site (no build step, no dependencies, no trackers). Filipino by default with an English toggle.

- `index.html`: landing page and download
- `docs.html`: documentation
- `changelog.html`: release notes, loaded from GitHub Releases (`assets/releases.json` is the offline fallback)
- `assets/`: styles, scripts, screenshots, favicon

The only network request the pages make is to the public GitHub API for the latest release
(`api.github.com/repos/artace23/kodigo-ide-releases`). A Content-Security-Policy meta tag on every page enforces that.

## Preview locally

```powershell
cd website
python -m http.server 8088
```

Open http://127.0.0.1:8088/.

## Updating

- New release: nothing to change. The download button, version, size and SHA-256 are read from the latest release.
- Refresh the offline fallback: `gh api "repos/artace23/kodigo-ide-releases/releases?per_page=20"` and save the subset used by `assets/releases.json`.
- Screenshots are in `assets/img` (WebP, one per language).

## Publishing (GitHub Pages and a custom domain)

1. Put the contents of this folder at the root of the repository that serves the site.
2. In the repository settings, enable Pages from the `main` branch, root folder.
3. Add a `CNAME` file containing the domain, then add the DNS records at the registrar.
   For an apex domain: four `A` records pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   For `www`: a `CNAME` record pointing to `<account>.github.io`.
4. In Pages settings, enable "Enforce HTTPS" once the certificate is issued.
