# GemMux Official Documentation (`gemmux.ellery.me`)

Standalone bilingual (**English** + **简体中文**) VitePress documentation site for **[GemMux](https://github.com/GemMux/GemMux)**, deployed as **100% pure static assets on Cloudflare Workers Static Assets** (`wrangler.jsonc`).

## Zero-Worker-Function Static Architecture

`wrangler.jsonc` intentionally omits any `"main"` Worker script entrypoint and sets `"workers_dev": false` and `"preview_urls": false`. Every page, static asset, `404.html`, clean-URL redirect, and `_headers` rule is served directly from Cloudflare's edge static asset layer with **zero Worker function invocations**, eliminating per-request Worker billing and traffic-draining attack surfaces.

Build-time hooks in `.vitepress/config.mts` generate:
- `llms.txt` & `llms-full.txt` — LLM-friendly English documentation index and single-file corpus
- `feed.xml` (RSS 2.0) & `atom.xml` (Atom 1.0) — Release changelog feeds derived from `CHANGELOG.md`
- `sitemap.xml`, `robots.txt`, and `_headers`

## Local Development

```bash
pnpm install
pnpm run dev
```

Build and dry-run Cloudflare deployment locally:

```bash
pnpm run build
pnpm run cf:dry-run
```

## Switching to a Custom Domain (e.g. `gemmux.com`)

The canonical domain is centralized in one constant (`SITE_ORIGIN` in `.vitepress/config.mts`, overridable via the `SITE_ORIGIN` environment variable) plus:
1. `wrangler.jsonc` → `routes[0].pattern`
2. `public/robots.txt` → `Sitemap:` URL

## Deployment via GitHub Actions

Configure two repository secrets under **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` — Custom token with `Account → Workers Scripts → Edit`, `Zone → Workers Routes → Edit`, and `Zone → Zone → Read`
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare Account ID

Pushes to `main` (or manual **Run workflow** triggers) run [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml).

## License

[Apache-2.0](./LICENSE)
