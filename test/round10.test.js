import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("bubble axes stay non-negative and the caption matches them", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    for (const width of [375, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      await page.goto(`${origin}/bubble-chart-maker/`);
      await page.waitFor(`document.querySelector("circle.bubble")`);
      const info = await page.evaluate(`(() => {
        const svg = document.querySelector("svg.chart-svg");
        const vb = svg.viewBox.baseVal;
        const nums = (sel) => [...svg.querySelectorAll(sel)].map((node) => Number(node.textContent)).filter((n) => Number.isFinite(n));
        const xs = nums("text.axis-x");
        const ys = nums("text.axis-y");
        const note = [...document.querySelectorAll(".note")].map((node) => node.textContent).find((text) => /Axis from|Achse von|軸は/.test(text)) || "";
        const stated = [...note.matchAll(/-?\\d+(?:\\.\\d+)?/g)].map((item) => Number(item[0]));
        const circles = [...svg.querySelectorAll("circle.bubble")].map((node) => {
          const cx = Number(node.getAttribute("cx"));
          const cy = Number(node.getAttribute("cy"));
          const r = Number(node.getAttribute("r"));
          return { cx, cy, r, inside: cx - r >= vb.x + 2 && cy - r >= vb.y + 2 && cx + r <= vb.x + vb.width - 2 && cy + r <= vb.y + vb.height - 2 };
        });
        return { xs, ys, stated, circles, note };
      })()`);
      assert.ok(info.xs.length && info.ys.length, `${width} ticks`);
      assert.ok(Math.min(...info.xs) >= 0 && Math.min(...info.ys) >= 0, `${width} ${info.xs} ${info.ys}`);
      assert.equal(info.stated[0], Math.min(...info.xs), info.note);
      assert.equal(info.stated[1], Math.max(...info.xs), info.note);
      assert.equal(info.stated[0], Math.min(...info.ys), info.note);
      assert.equal(info.stated[1], Math.max(...info.ys), info.note);
      assert.ok(info.circles.every((circle) => circle.inside), `${width} ${JSON.stringify(info.circles)}`);
    }
  });
  if (run?.skipped) return;
});

test("pie export titles are centered on the image", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      window.__downloads = [];
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
      document.addEventListener("click", (event) => {
        const link = event.target.closest && event.target.closest("a[download]");
        if (!link) return;
        event.preventDefault();
        window.__downloads.push({ blob: window.__lastBlob });
      }, true);
    ` });
    async function center() {
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      return page.evaluate(`(async () => {
        const xml = await window.__downloads[0].blob.text();
        const imported = document.importNode(new DOMParser().parseFromString(xml, "image/svg+xml").documentElement, true);
        const holder = document.createElement("div");
        holder.style.cssText = "position:absolute;left:0;top:0;width:900px";
        holder.append(imported);
        document.body.append(holder);
        const vb = imported.viewBox.baseVal;
        const box = imported.querySelector(".chart-title").getBBox();
        holder.remove();
        return { delta: (box.x + box.width / 2) - (vb.x + vb.width / 2) };
      })()`);
    }
    for (const href of ["/", "/de/", "/ja/"]) {
      await page.goto(`${origin}${href}`);
      await page.waitFor(`document.querySelector("text.chart-title")`);
      const plain = await center();
      assert.ok(Math.abs(plain.delta) <= 1, `${href} default ${plain.delta}`);
      await page.evaluate(`(() => {
        for (const id of ["#chk-show-name", "#chk-show-value"]) {
          const box = document.querySelector(id);
          box.checked = true;
          box.dispatchEvent(new Event("change", { bubbles: true }));
        }
      })()`);
      await sleep(250);
      const full = await center();
      assert.ok(Math.abs(full.delta) <= 1, `${href} full ${full.delta}`);
    }
  });
  if (run?.skipped) return;
});

test("word cloud share text counts the words on screen", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: (data) => { window.__shared = data; return Promise.resolve(); } });
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: () => false });
    ` });
    for (const [href, phrase] of [
      ["/word-cloud-generator/", (n) => `${n} different words`],
      ["/de/wortwolke-erstellen/", (n) => `${n} verschiedene Wörter`],
      ["/ja/word-cloud/", (n) => `異なる語は${n}個`],
    ]) {
      for (const width of [375, 1280]) {
        await page.setViewport(width, width < 800 ? 812 : 800);
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector(".cloud-word")`);
        await page.evaluate(`window.__shared = null`);
        await page.evaluate(`document.querySelector("#btn-send-result").click()`);
        await page.waitFor(`window.__shared && window.__shared.text`);
        const info = await page.evaluate(`(() => ({
          n: document.querySelectorAll(".cloud-word").length,
          summary: document.querySelector(".summary").textContent,
          shared: window.__shared.text,
        }))()`);
        const expected = phrase(info.n);
        assert.ok(info.summary.includes(expected), `${href} ${width} ${info.summary}`);
        assert.ok(info.shared.includes(expected), `${href} ${width} ${info.shared}`);
        assert.equal(info.shared, info.summary, href);
      }
    }
  });
  if (run?.skipped) return;
});
