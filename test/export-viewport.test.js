import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

const SCREEN_EXPORTS = new Set([
  "/bar-graph-maker/",
  "/word-cloud-generator/",
  "/venn-diagram-maker/",
  "/scatter-plot-maker/",
  "/box-plot-maker/",
  "/histogram-maker/",
  "/de/balkendiagramm-erstellen/",
  "/de/wortwolke-erstellen/",
  "/ja/bar-graph/",
  "/ja/word-cloud/",
]);

const SCREEN_MARKUP = `(async () => {
  const NS = "http://www.w3.org/2000/svg";
  const live = document.querySelector("#tool-chart svg.chart-svg");
  const clone = live.cloneNode(true);
  clone.querySelectorAll(".chart-bg").forEach((node) => node.remove());
  const rect = document.createElementNS(NS, "rect");
  rect.setAttribute("class", "chart-bg");
  rect.setAttribute("x", "0");
  rect.setAttribute("y", "0");
  rect.setAttribute("width", "100%");
  rect.setAttribute("height", "100%");
  rect.setAttribute("fill", "#ffffff");
  const chartTitle = document.querySelector("#chart-title").value || "Chart";
  const title = clone.querySelector("title");
  if (title) title.after(rect);
  else clone.prepend(rect);
  clone.setAttribute("xmlns", NS);
  if (!clone.querySelector("title")) {
    const node = document.createElementNS(NS, "title");
    node.textContent = chartTitle;
    clone.prepend(node);
  } else clone.querySelector("title").textContent = chartTitle;
  return new XMLSerializer().serializeToString(clone);
})()`;

test("exported charts match at every viewport and match the desktop chart", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      window.__downloads = [];
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
      document.addEventListener("click", (event) => {
        const link = event.target.closest && event.target.closest("a[download]");
        if (!link) return;
        event.preventDefault();
        window.__downloads.push({ name: link.download, blob: window.__lastBlob });
      }, true);
    ` });

    async function grab(width) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      const out = {};
      for (const href of TOOL_PATHS) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("text.chart-title")`);
        await page.evaluate(`window.__downloads = []`);
        await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
        await page.waitFor(`window.__downloads.length === 1`);
        out[href] = await page.evaluate(`(async () => window.__downloads[0].blob.text())()`);
      }
      return out;
    }

    const saved = {};
    for (const width of [320, 375, 390, 1280]) saved[width] = await grab(width);
    for (const href of TOOL_PATHS) {
      for (const width of [320, 375, 390]) {
        assert.equal(saved[width][href], saved[1280][href], `${href} ${width} vs 1280`);
      }
    }

    await page.setViewport(1280, 800);
    for (const href of SCREEN_EXPORTS) {
      await page.goto(`${origin}${href}`);
      await page.waitFor(`document.querySelector("text.chart-title")`);
      const screen = await page.evaluate(SCREEN_MARKUP);
      assert.equal(saved[1280][href], screen, `${href} desktop screen`);
    }
    assert.equal((saved[1280]["/word-cloud-generator/"].match(/class="cloud-word"/g) || []).length, 38);
  });
  if (run?.skipped) return;
});
