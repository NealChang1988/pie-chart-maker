import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { buildSite } from "../scripts/build.js";
import { PAGES, INFO } from "../scripts/content.js";

const BANNED = [/official example/i, /lorem/i, /\btodo\b/i, /undefined/i, /nan/i, /\[object/i, /correlat/i, /causat/i, /medical/i, /diagnos/i, /legal advice/i, /financial advice/i, /investment/i, /jpeg/i, /embed/i, /\b3d\b/i];

function visible(html) {
  const noScript = html.replace(/<script[\s\S]*?<\/script>/gi, " ");
  const text = noScript.replace(/<[^>]+>/g, " ");
  return text.replace(/\s+/g, " ").trim();
}

function pngSize(buf) {
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test("built site matches the page, language, and file checklist", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "site-"));
  const origin = "https://charts.example";
  await buildSite({ outDir, siteUrl: origin, noindex: false });
  const files = [...PAGES.map((page) => page.path === "/" ? "index.html" : `${page.path.slice(1)}index.html`), "about.html", "privacy.html", "404.html"];
  const titles = new Set();
  const descriptions = new Set();
  const htmlByPath = new Map();

  for (const page of PAGES) {
    const rel = page.path === "/" ? "index.html" : `${page.path.slice(1)}index.html`;
    const html = fs.readFileSync(path.join(outDir, rel), "utf8");
    htmlByPath.set(page.path, html);
    assert.match(html, new RegExp(`<title>${page.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</title>`));
    const heading = page.h1 || page.title;
    assert.match(html, new RegExp(`<h1>${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h1>`));
    assert.match(html, new RegExp(`property="og:title" content="${page.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    assert.match(html, new RegExp(`<html lang="${page.lang}">`));
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, new RegExp(`<link rel="canonical" href="${origin}${page.path === "/" ? "/" : page.path}">`));
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.match(html, /property="og:description"/);
    assert.match(html, /property="og:type" content="website"/);
    assert.match(html, /property="og:url"/);
    assert.match(html, /property="og:image" content="https:\/\/charts\.example\/og\//);
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    assert.match(html, /rel="icon"/);
    assert.match(html, /rel="manifest"/);
    assert.match(html, /mailto:alan\.chang198807@gmail\.com/);
    assert.equal(titles.has(page.title), false, page.title);
    titles.add(page.title);
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.equal(descriptions.has(description), false, description);
    descriptions.add(description);
    const text = visible(html).toLowerCase();
    for (const banned of BANNED) assert.equal(banned.test(text), false, `${page.path} ${banned}`);
    assert.equal(/<form[\s>]/i.test(html), false);
    const inlineScripts = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/gi)];
    assert.equal(inlineScripts.length, page.batch1 ? 2 : 1, page.path);
    assert.match(inlineScripts[0][1], /type="application\/ld\+json"/);
    assert.equal(/<script[^>]+src="https?:/i.test(html), false);
    assert.match(html, /<script src="\/assets\/analytics\.js"><\/script>/);
    assert.equal(/adsbygoogle|ads\.txt|<ins /i.test(html), false);
    const related = [...html.matchAll(/<nav class="related"[\s\S]*?<\/nav>/g)][0][0];
    const count = [...related.matchAll(/<a /g)].length;
    assert.ok(count >= 3 && count <= 5, page.path);
  }

  for (const info of [INFO.about, INFO.privacy]) {
    const html = fs.readFileSync(path.join(outDir, `${info.path.slice(1)}.html`), "utf8");
    assert.match(html, new RegExp(`<title>${info.title}</title>`));
    assert.match(html, new RegExp(`<h1>${info.title}</h1>`));
    assert.match(html, /mailto:alan\.chang198807@gmail\.com/);
    assert.match(html, /<script src="\/assets\/analytics\.js"><\/script>/);
    assert.equal(/application\/ld\+json/.test(html), false);
    assert.equal(/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>/i.test(html), false);
    assert.equal(titles.has(info.title), false);
    titles.add(info.title);
  }
  assert.equal(fs.existsSync(path.join(outDir, "404.html")), true);
  const missing = fs.readFileSync(path.join(outDir, "404.html"), "utf8");
  assert.match(missing, /<a href="\/">/);
  assert.match(missing, /<script src="\/assets\/analytics\.js"><\/script>/);
  assert.equal(/application\/ld\+json/.test(missing), false);
  assert.equal(/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>/i.test(missing), false);

  const groups = new Map();
  for (const page of PAGES) {
    if (!groups.has(page.group)) groups.set(page.group, []);
    groups.get(page.group).push(page);
  }
  for (const page of PAGES) {
    const html = htmlByPath.get(page.path);
    const members = groups.get(page.group);
    for (const member of members) {
      assert.match(html, new RegExp(`hreflang="${member.lang}" href="${origin}${member.path === "/" ? "/" : member.path}"`));
    }
    const english = members.find((item) => item.lang === "en");
    assert.match(html, new RegExp(`hreflang="x-default" href="${origin}${english.path === "/" ? "/" : english.path}"`));
    assert.equal(/hreflang="(?:fr|es|zh)/.test(html), false);
    if (members.length === 1) assert.match(html, /aria-current="true">EN</);
    if (page.group === "line") {
      assert.match(html, /hreflang="ja"/);
      assert.equal(/hreflang="de"/.test(html), false);
    }
  }

  const sitemap = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locs.length, 26);
  assert.ok(locs.includes(`${origin}/`));
  assert.ok(locs.includes(`${origin}/about`));
  assert.ok(locs.includes(`${origin}/privacy`));
  assert.equal(locs.some((loc) => loc.includes("/fr") || loc.includes("/es") || loc.includes("/zh")), false);
  assert.match(sitemap, /hreflang="x-default"/);
  const robots = fs.readFileSync(path.join(outDir, "robots.txt"), "utf8");
  assert.match(robots, /Allow: \//);
  assert.match(robots, new RegExp(`Sitemap: ${origin}/sitemap.xml`));
  assert.equal(/Disallow: \//.test(robots), false);
  const headers = fs.readFileSync(path.join(outDir, "_headers"), "utf8");
  assert.match(headers, /default-src 'self'/);
  assert.match(headers, /script-src 'self' https:\/\/www\.googletagmanager\.com/);
  assert.match(headers, /img-src 'self' data: blob: https:\/\/www\.google-analytics\.com https:\/\/region1\.google-analytics\.com https:\/\/www\.googletagmanager\.com https:\/\/\*\.google-analytics\.com https:\/\/www\.google\.com/);
  assert.match(headers, /connect-src https:\/\/www\.google-analytics\.com https:\/\/region1\.google-analytics\.com https:\/\/www\.googletagmanager\.com https:\/\/\*\.google-analytics\.com https:\/\/www\.google\.com/);
  assert.equal(/unsafe-inline/.test(headers), false);
  assert.equal(/unsafe-eval/.test(headers), false);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /Referrer-Policy: strict-origin-when-cross-origin/);
  assert.equal(/noindex/.test(headers), false);
  assert.equal(fs.existsSync(path.join(outDir, "assets/analytics.js")), true);
  assert.equal(fs.existsSync(path.join(outDir, "llms.txt")), false);

  const manifest = JSON.parse(fs.readFileSync(path.join(outDir, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Chart & Word Cloud Maker");
  assert.equal(manifest.short_name, "Chart Maker");
  assert.equal(manifest.display, "standalone");
  const iconSizes = {
    "favicon-32.png": 32,
    "apple-touch-icon.png": 180,
    "icons/icon-192.png": 192,
    "icons/icon-512.png": 512,
    "icons/icon-maskable-512.png": 512,
  };
  for (const [file, expected] of Object.entries(iconSizes)) {
    const size = pngSize(fs.readFileSync(path.join(outDir, file)));
    assert.equal(size.width, expected, file);
    assert.equal(size.height, expected, file);
  }
  for (const kind of ["pie", "bar", "line", "word", "venn", "scatter", "box", "histogram", "bubble"]) {
    const size = pngSize(fs.readFileSync(path.join(outDir, "og", `${kind}.png`)));
    assert.equal(size.width, 1200);
    assert.equal(size.height, 630);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(path.resolve("package.json")), "utf8"));
  assert.deepEqual(pkg.dependencies || {}, {});
  assert.deepEqual(Object.keys(pkg.devDependencies), ["wrangler"]);
  const wrangler = fs.readFileSync("wrangler.jsonc", "utf8");
  assert.match(wrangler, /html_handling": "auto-trailing-slash"/);
  assert.match(wrangler, /not_found_handling": "404-page"/);
  assert.equal(fs.existsSync(path.join(outDir, "ads.txt")), false);
  await rm(outDir, { recursive: true, force: true });
});

test("NOINDEX build hides the site from crawlers", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "noindex-"));
  await buildSite({ outDir, siteUrl: "https://preview.example", noindex: true });
  const html = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.equal(fs.readFileSync(path.join(outDir, "robots.txt"), "utf8"), "User-agent: *\nDisallow: /\n");
  assert.match(fs.readFileSync(path.join(outDir, "_headers"), "utf8"), /X-Robots-Tag: noindex/);
  await rm(outDir, { recursive: true, force: true });
});
