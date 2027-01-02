# Chart & Word Cloud Maker

A static site of chart and word-cloud tools. Parsing, math, drawing, and file exports all run in the visitor's browser. The only server piece is a small Worker that serves the built files.

## Setup

```bash
npm install
```

The only dependency is `wrangler`, and it is a dev dependency. `npm audit --omit=dev` should report 0 vulnerabilities.

## Test

```bash
npm test --test-concurrency=1
```

Browser tests use headless Chrome (`CHROME_PATH`, or `/usr/bin/google-chrome`). Set `SKIP_BROWSER_TESTS=1` to skip them when Chrome is not installed. They must not run in parallel with each other.

## Build

`SITE_URL` is the public origin with no path, query, or hash. If it is missing, the build warns and uses `https://chartandwordcloud.com`.

```bash
SITE_URL=https://example.com npm run build
```

`NOINDEX=1` (also `true` or `TRUE`) writes `<meta name="robots" content="noindex">`, a `robots.txt` of `Disallow: /`, and `X-Robots-Tag: noindex` in `_headers`. A normal build allows all crawlers and points `robots.txt` at the sitemap.

Output goes to `dist/`.

## Preview and production

Do not deploy until you mean to. There is no `/ads.txt` until an ad account is approved.

Preview (noindex):

```bash
SITE_URL=https://pie-chart-maker-preview.<account>.workers.dev NOINDEX=1 npx wrangler deploy --env preview
```

Production:

```bash
SITE_URL=https://example.com npx wrangler deploy
```

Local preview of the built site:

```bash
npm run dev
```
