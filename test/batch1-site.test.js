import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { buildSite } from "../scripts/build.js";
import { BATCH1_PAGES, batch1WordCount } from "../scripts/content-batch1.js";

const NEW_PATHS = BATCH1_PAGES.map((page) => page.path);

function pageFile(pagePath) {
  return `${pagePath.slice(1)}index.html`;
}

function visible(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

test("batch 1 pages have GEO sections, 800 words, backlinks, and 26 sitemap URLs", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "batch1-"));
  const origin = "https://chartandwordcloud.com";
  await buildSite({ outDir, siteUrl: origin, noindex: false });

  for (const page of BATCH1_PAGES) {
    assert.ok(batch1WordCount(page) >= 800, `${page.path} words ${batch1WordCount(page)}`);
    const html = fs.readFileSync(path.join(outDir, pageFile(page.path)), "utf8");
    assert.match(html, /<html lang="en">/);
    assert.match(html, new RegExp(`<title>${page.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</title>`));
    assert.match(html, new RegExp(`<h1>${page.h1}</h1>`));
    assert.match(html, /Your numbers stay in this browser/);
    assert.match(html, /Your settings are saved on this device/);
    assert.match(html, /Example data/);
    assert.match(html, /Data format/);
    assert.match(html, /How to read this chart/);
    assert.match(html, /Common data mistakes/);
    assert.match(html, /When to use it/);
    assert.match(html, /<h2>FAQ<\/h2>/);
    assert.equal(/<details>/.test(html), false, page.path);
    assert.match(html, /Related tools/);
    assert.match(html, /aria-label="Deutsch homepage"/);
    assert.match(html, /aria-label="日本語 homepage"/);
    assert.match(html, />Deutsch</);
    assert.match(html, />日本語</);
    assert.equal(/hreflang="de" href="https:\/\/chartandwordcloud.com\/de\/(?!")/.test(html), false);
    assert.equal(/NaN|undefined/.test(visible(html)), false, page.path);
    const order = ["Default preview", "Data format", "Before and after", "How to read this chart", "Common data mistakes", "When to use it", "FAQ", "Related tools"];
    let last = -1;
    for (const heading of order) {
      const at = html.indexOf(heading);
      assert.ok(at > last, `${page.path} ${heading}`);
      last = at;
    }
    for (const [href] of page.related) assert.match(html, new RegExp(`href="${href}"`));
  }

  const home = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
  for (const href of NEW_PATHS) assert.match(home, new RegExp(`href="${href}"`));
  assert.match(home, /More charts/);
  assert.match(home, /Pareto Chart Maker/);

  const bar = fs.readFileSync(path.join(outDir, "bar-graph-maker/index.html"), "utf8");
  assert.match(bar, /Pareto Chart Maker/);
  assert.match(bar, /Gauge Chart Maker/);
  const venn = fs.readFileSync(path.join(outDir, "venn-diagram-maker/index.html"), "utf8");
  assert.match(venn, /T Chart Maker/);
  assert.match(venn, /Comparison Chart Maker/);
  const line = fs.readFileSync(path.join(outDir, "line-graph-maker/index.html"), "utf8");
  assert.match(line, /Run Chart Maker/);
  const word = fs.readFileSync(path.join(outDir, "word-cloud-generator/index.html"), "utf8");
  assert.match(word, /Org Chart Maker/);
  assert.match(word, /RACI Chart Maker/);
  const hist = fs.readFileSync(path.join(outDir, "histogram-maker/index.html"), "utf8");
  assert.match(hist, /SIPOC Diagram Maker/);

  const sitemap = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locs.length, 26);
  assert.equal(new Set(locs).size, 26);
  for (const href of NEW_PATHS) assert.ok(locs.includes(`${origin}${href}`));
  assert.match(sitemap, /<lastmod>2027-01-02<\/lastmod>/);
  assert.equal(fs.existsSync(path.join(outDir, "llms.txt")), false);

  const robots = fs.readFileSync(path.join(outDir, "robots.txt"), "utf8");
  assert.match(robots, /Allow: \//);
  const headers = fs.readFileSync(path.join(outDir, "_headers"), "utf8");
  assert.equal(/unsafe-inline/.test(headers), false);
  const css = fs.readFileSync(path.join(outDir, "assets/styles.css"), "utf8");
  assert.match(css, /\.chart-scroll \.chart-svg \{[^}]*width: 100%/);
  assert.match(css, /@media print \{[\s\S]*\.chart-scroll \.chart-svg[\s\S]*min-width: 0 !important/);

  await rm(outDir, { recursive: true, force: true });
});
