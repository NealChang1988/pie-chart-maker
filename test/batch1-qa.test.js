import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { buildSite } from "../scripts/build.js";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PAGES = [
  "/pareto-chart-maker/",
  "/t-chart-maker/",
  "/raci-chart-maker/",
  "/comparison-chart-maker/",
  "/gauge-chart-maker/",
  "/run-chart-maker/",
  "/org-chart-maker/",
  "/sipoc-diagram-maker/",
];

test("CSP allows GA4 collect on www.google.com without unsafe-inline", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "csp-"));
  await buildSite({ outDir, siteUrl: "https://chartandwordcloud.com", noindex: false });
  const headers = fs.readFileSync(path.join(outDir, "_headers"), "utf8");
  assert.match(headers, /connect-src[^;]*https:\/\/www\.google\.com/);
  assert.match(headers, /img-src[^;]*https:\/\/www\.google\.com/);
  assert.equal(/unsafe-inline/.test(headers), false);
  await rm(outDir, { recursive: true, force: true });
});

test("Clear after paste, full save restore, and SVG bounds on Batch 1 pages", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.setViewport(375, 812);
    for (const href of PAGES.filter((item) => item !== "/gauge-chart-maker/")) {
      await page.goto(`${origin}${href}`);
      await page.evaluate(`(() => {
        const area = document.querySelector("#paste-area");
        area.focus();
        area.value = "Alpha\\t1\\nBeta\\t2";
        area.dispatchEvent(new Event("input", { bubbles: true }));
      })()`);
      await sleep(80);
      await page.evaluate(`document.querySelector("#paste-area").blur()`);
      await page.evaluate(`document.querySelector("#btn-clear").click()`);
      await sleep(80);
      const cleared = await page.evaluate(`(() => ({
        paste: document.querySelector("#paste-area").value,
        text: document.querySelector("#tool-chart").innerText + (document.querySelector(".summary")?.textContent || ""),
      }))()`);
      assert.equal(cleared.paste, "", href);
      assert.equal(/Alpha|Late delivery|Working from home|Book venue|Bus|Week 1|Director|Order fulfillment/.test(cleared.text), false, href);
    }

    await page.goto(`${origin}/gauge-chart-maker/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.focus();
      area.value = "not a gauge";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(60);
    assert.match(await page.evaluate(`document.body.innerText`), /Paste gauge values as value, min, max, unit/);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "value: 64\\nmin: 0\\nmax: 80\\nunit: boxes";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(80);
    assert.equal(await page.evaluate(`document.querySelector("#gauge-value").value`), "64");

    await page.goto(`${origin}/pareto-chart-maker/`);
    await page.evaluate(`(() => {
      document.querySelector("#chk-save-data").click();
      const title = document.querySelector("#chart-title");
      title.value = "Saved title";
      title.dispatchEvent(new Event("input", { bubbles: true }));
      document.querySelector(".btn-remove-row").click();
    })()`);
    await sleep(80);
    await page.goto(`${origin}/pareto-chart-maker/`);
    const restored = await page.evaluate(`(() => ({
      title: document.querySelector("#chart-title").value,
      rows: document.querySelectorAll("table.editor tbody tr").length,
      first: document.querySelector('input.cell[data-row="0"][data-col="0"]').value,
    }))()`);
    assert.equal(restored.title, "Saved title");
    assert.equal(restored.rows, 3);
    assert.equal(restored.first, "Damaged box");

    await page.goto(`${origin}/raci-chart-maker/`);
    const heads = await page.evaluate(`getComputedStyle(document.querySelector("table.editor thead")).display`);
    assert.notEqual(heads, "none");

    for (const width of [375, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of PAGES) {
        await page.goto(`${origin}${href}`);
        const info = await page.evaluate(`(() => {
          const svg = document.querySelector("svg.chart-svg");
          const vb = svg.viewBox.baseVal;
          const problems = [];
          for (const node of svg.querySelectorAll("text")) {
            const box = node.getBBox();
            if (box.x < vb.x - 1 || box.y < vb.y - 1 || box.x + box.width > vb.x + vb.width + 1 || box.y + box.height > vb.y + vb.height + 1) {
              problems.push("clip " + node.textContent.slice(0, 40));
            }
          }
          return {
            scroll: document.documentElement.scrollWidth,
            vw: document.documentElement.clientWidth,
            problems,
            scrollBox: !!document.querySelector(".chart-scroll"),
          };
        })()`);
        assert.ok(info.scroll <= info.vw + 1, `${href} ${width} page scroll`);
        assert.equal(info.scrollBox, true, href);
        assert.deepEqual(info.problems, [], `${href} ${width} ${info.problems.join(" | ")}`);
      }
    }
  });
  if (run?.skipped) return;
});
