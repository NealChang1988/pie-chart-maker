import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const AXIS = `(() => {
  const svg = document.querySelector("svg.chart-svg");
  const vb = svg.viewBox.baseVal;
  const nodes = [...svg.querySelectorAll("text.axis-label, text.axis-x, text.axis-y")];
  const labels = nodes.map((node) => ({
    text: node.textContent,
    kind: node.classList.contains("axis-y") ? "y" : "x",
    box: node.getBBox(),
  }));
  const inside = (box) => box.x >= vb.x - 0.6 && box.y >= vb.y - 0.6
    && box.x + box.width <= vb.x + vb.width + 0.6
    && box.y + box.height <= vb.y + vb.height + 0.6;
  const problems = [];
  for (let i = 0; i < labels.length; i++) {
    if (!inside(labels[i].box)) problems.push("clip " + labels[i].text);
    for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i].box;
      const b = labels[j].box;
      const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (iw > 0.8 && ih > 0.8) problems.push(labels[i].text + " / " + labels[j].text);
    }
  }
  return {
    problems,
    y: labels.filter((item) => item.kind === "y").map((item) => item.text),
    x: labels.filter((item) => item.kind === "x").map((item) => item.text),
  };
})()`;

const TITLE_COUNT = `(() => {
  const card = document.querySelector("#tool-chart");
  const title = document.querySelector("#chart-title").value.trim();
  const hits = [...card.querySelectorAll("text, p, h2, h3")].filter((node) => {
    if (node.textContent.trim() !== title) return false;
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 0.5 && rect.height > 0.5;
  }).map((node) => node.tagName);
  const svg = card.querySelector("svg.chart-svg");
  const node = svg && svg.querySelector("text.chart-title");
  const vb = svg.viewBox.baseVal;
  const box = node.getBBox();
  const inside = box.x >= vb.x + 8 && box.y >= vb.y - 0.6
    && box.x + box.width <= vb.x + vb.width - 8
    && box.y + box.height <= vb.y + vb.height + 0.6;
  return { title, count: hits.length, tags: hits, inside, x: box.x, right: box.x + box.width, vbX: vb.x, vbW: vb.width };
})()`;

const EXPORTED_TITLE = `(async () => {
  const xml = await window.__downloads[0].blob.text();
  const imported = document.importNode(new DOMParser().parseFromString(xml, "image/svg+xml").documentElement, true);
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:0;top:0;width:1200px";
  holder.append(imported);
  document.body.append(holder);
  const node = imported.querySelector(".chart-title");
  const vb = imported.viewBox.baseVal;
  const box = node.getBBox();
  const text = node.textContent.trim();
  holder.remove();
  const inside = box.x >= vb.x + 8 && box.y >= vb.y - 0.6
    && box.x + box.width <= vb.x + vb.width - 8
    && box.y + box.height <= vb.y + vb.height + 0.6;
  return { text, inside, x: box.x, right: box.x + box.width, vbX: vb.x, vbW: vb.width };
})()`;

test("axis labels stay clear, and each chart shows its title once", async () => {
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

    const linePages = TOOL_PATHS.filter((pathname) => pathname.includes("line-graph"));
    assert.ok(linePages.includes("/line-graph-maker/"));
    assert.ok(linePages.includes("/ja/line-graph/"));

    for (const width of [320, 375, 390, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of linePages) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("text.axis-y")`);
        const info = await page.evaluate(AXIS);
        const first = href.includes("/ja/") ? "第1週" : "Week 1";
        const last = href.includes("/ja/") ? "第5週" : "Week 5";
        assert.ok(info.y.includes("0"), `${href} ${width} y ${info.y.join(",")}`);
        assert.ok(info.x.includes(first), `${href} ${width} x ${info.x.join(",")}`);
        assert.ok(info.x.includes(last), `${href} ${width} x ${info.x.join(",")}`);
        assert.deepEqual(info.problems, [], `${href} ${width} ${info.problems.join(" | ")}`);
      }
    }

    async function exportTitle() {
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      return page.evaluate(EXPORTED_TITLE);
    }

    for (const width of [320, 375, 390, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of TOOL_PATHS) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("text.chart-title")`);
        const shown = await page.evaluate(TITLE_COUNT);
        assert.equal(shown.count, 1, `${href} ${width} ${shown.title} x${shown.count} ${shown.tags.join(",")}`);
        assert.equal(shown.inside, true, `${href} ${width} title x ${shown.x.toFixed(1)}..${shown.right.toFixed(1)} of ${shown.vbX}+${shown.vbW}`);
        const exported = await exportTitle();
        assert.equal(exported.text, shown.title, href);
        assert.equal(exported.inside, true, `${href} ${width} export x ${exported.x.toFixed(1)}..${exported.right.toFixed(1)} of ${exported.vbX}+${exported.vbW}`);
      }
    }

    const longTitle = "Study hours and test scores for every class across the whole school year and the summer term";
    for (const width of [320, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of ["/", "/scatter-plot-maker/", "/de/wortwolke-erstellen/"]) {
        await page.goto(`${origin}${href}`);
        await page.evaluate(`(() => {
          const input = document.querySelector("#chart-title");
          input.value = ${JSON.stringify(longTitle)};
          input.dispatchEvent(new Event("input", { bubbles: true }));
        })()`);
        await sleep(250);
        const shown = await page.evaluate(TITLE_COUNT);
        assert.equal(shown.title, longTitle, href);
        assert.equal(shown.count, 1, `${href} ${width} long title count`);
        assert.equal(shown.inside, true, `${href} ${width} long title x ${shown.x.toFixed(1)}..${shown.right.toFixed(1)}`);
        const exported = await exportTitle();
        assert.equal(exported.text, longTitle, href);
        assert.equal(exported.inside, true, `${href} ${width} long export x ${exported.x.toFixed(1)}..${exported.right.toFixed(1)}`);
      }
    }

    await page.setViewport(1280, 800);
    for (const href of ["/", "/de/", "/ja/line-graph/"]) {
      await page.goto(`${origin}${href}`);
      await page.evaluate(`(() => {
        const input = document.querySelector("#chart-title");
        input.value = "Edited chart title";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      })()`);
      await sleep(250);
      const shown = await page.evaluate(TITLE_COUNT);
      assert.equal(shown.title, "Edited chart title", href);
      assert.equal(shown.count, 1, href);
      const exported = await exportTitle();
      assert.equal(exported.text, "Edited chart title", href);
      assert.equal(exported.inside, true, href);
    }
  });
  if (run?.skipped) return;
});
