import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const CHECK = `(() => {
  const svg = document.querySelector("svg.chart-svg");
  if (!svg) return { ok: false, reason: "no svg" };
  const vb = svg.viewBox.baseVal;
  const labels = [...svg.querySelectorAll("text.pie-label")].map((node) => {
    const box = node.getBBox();
    return { text: node.textContent, box, inside: node.classList.contains("pie-label-in"), node };
  });
  const problems = [];
  const overlap = (a, b) => {
    const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    return iw > 0.8 && ih > 0.8;
  };
  const inView = (box) => box.x >= vb.x - 0.6 && box.y >= vb.y - 0.6
    && box.x + box.width <= vb.x + vb.width + 0.6
    && box.y + box.height <= vb.y + vb.height + 0.6;
  for (let i = 0; i < labels.length; i++) {
    if (!inView(labels[i].box)) problems.push("clip " + labels[i].text);
    for (let j = i + 1; j < labels.length; j++) {
      if (overlap(labels[i].box, labels[j].box)) problems.push("overlap " + labels[i].text + " / " + labels[j].text);
    }
    if (!labels[i].inside) continue;
    const el = labels[i].node;
    const cx = Number(el.dataset.cx);
    const cy = Number(el.dataset.cy);
    const r = Number(el.dataset.r);
    const r0 = Number(el.dataset.r0);
    const a0 = Number(el.dataset.a0);
    const a1 = Number(el.dataset.a1);
    const box = labels[i].box;
    const corners = [
      [box.x + 1, box.y + 1],
      [box.x + box.width - 1, box.y + 1],
      [box.x + 1, box.y + box.height - 1],
      [box.x + box.width - 1, box.y + box.height - 1],
    ];
    const fits = corners.every(([x, y]) => {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r + 1.5 || dist < r0 - 1.5) return false;
      if (a1 - a0 >= Math.PI * 2 - 0.05) return true;
      let ang = Math.atan2(y - cy, x - cx);
      while (ang < a0) ang += Math.PI * 2;
      while (ang > a0 + Math.PI * 2) ang -= Math.PI * 2;
      return ang <= a1 + 0.08;
    });
    if (!fits) problems.push("outside slice " + labels[i].text);
  }
  const legend = [...svg.querySelectorAll("text.pie-legend")].map((node) => node.textContent);
  return { ok: problems.length === 0, problems, legend, count: labels.length };
})()`;

test("pie, line, and bubble labels fit on the page and in exports", async () => {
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

    async function loadPie(href, full) {
      await page.goto(`${origin}${href}`);
      await page.evaluate(`localStorage.setItem("chartword.settings.v1", JSON.stringify({ pie: { showName: ${full}, showValue: ${full}, showPercent: true, legend: "right" } }))`);
      await page.goto(`${origin}${href}`);
      await page.waitFor(`document.querySelector("svg.chart-svg")`);
      await sleep(120);
    }

    function assertPie(info, where) {
      assert.equal(info.ok, true, `${where} ${info.problems && info.problems.join(" | ")}`);
      assert.ok(info.legend.length >= 4, where);
      const joined = info.legend.join("\n");
      assert.match(joined, /:\s*\d/, where);
      assert.match(joined, /%|％/, where);
    }

    async function checkExport(where) {
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const svgInfo = await page.evaluate(`(async () => {
        const text = await window.__downloads[0].blob.text();
        const imported = document.importNode(new DOMParser().parseFromString(text, "image/svg+xml").documentElement, true);
        const holder = document.createElement("div");
        holder.style.cssText = "position:absolute;left:0;top:0;width:1200px";
        holder.append(imported);
        document.body.append(holder);
        const live = document.querySelector("#tool-chart svg.chart-svg");
        imported.classList.add("chart-svg");
        live.replaceWith(imported);
        const result = ${CHECK};
        imported.replaceWith(live);
        holder.remove();
        return result;
      })()`);
      assertPie(svgInfo, `${where} svg`);
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-png").click()`);
      await page.waitFor(`window.__downloads.length === 1 && window.__chartExportSvg`);
      const pngInfo = await page.evaluate(`(() => {
        const imported = document.importNode(new DOMParser().parseFromString(window.__chartExportSvg, "image/svg+xml").documentElement, true);
        const holder = document.createElement("div");
        holder.style.cssText = "position:absolute;left:0;top:0;width:1200px";
        holder.append(imported);
        document.body.append(holder);
        const live = document.querySelector("#tool-chart svg.chart-svg");
        imported.classList.add("chart-svg");
        live.replaceWith(imported);
        const result = ${CHECK};
        imported.replaceWith(live);
        holder.remove();
        return result;
      })()`);
      assertPie(pngInfo, `${where} png`);
    }

    for (const width of [390, 375, 320, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of ["/", "/de/", "/ja/"]) {
        for (const full of [false, true]) {
          await loadPie(href, full);
          const info = await page.evaluate(CHECK);
          assertPie(info, `${href} ${width} ${full ? "full" : "percent"}`);
          if (width === 375 || width === 1280) await checkExport(`${href} ${width} ${full ? "full" : "percent"}`);
        }
      }
      for (const href of ["/line-graph-maker/", "/ja/line-graph/"]) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("svg.chart-svg")`);
        const line = await page.evaluate(`(() => {
          const svg = document.querySelector("svg.chart-svg");
          const node = svg.querySelector(".axis-label-last");
          const vb = svg.viewBox.baseVal;
          const box = node.getBBox();
          const inside = box.x >= vb.x - 0.6 && box.y >= vb.y - 0.6
            && box.x + box.width <= vb.x + vb.width + 0.6
            && box.y + box.height <= vb.y + vb.height + 0.6;
          return { text: node.textContent, inside };
        })()`);
        const expected = href.includes("/ja/") ? "第5週" : "Week 5";
        assert.equal(line.text, expected, href);
        assert.equal(line.inside, true, `${href} ${width}`);
      }
      await page.goto(`${origin}/bubble-chart-maker/`);
      await page.waitFor(`document.querySelector("text.bubble-label")`);
      const bubbles = await page.evaluate(`(() => {
        const svg = document.querySelector("svg.chart-svg");
        const vb = svg.viewBox.baseVal;
        const nodes = [...svg.querySelectorAll("text.bubble-label")];
        const boxes = nodes.map((node) => ({ text: node.textContent, box: node.getBBox() }));
        const problems = [];
        const overlap = (a, b) => {
          const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
          const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
          return iw > 0.8 && ih > 0.8;
        };
        for (let i = 0; i < boxes.length; i++) {
          const box = boxes[i].box;
          const inside = box.x >= vb.x - 0.6 && box.y >= vb.y - 0.6
            && box.x + box.width <= vb.x + vb.width + 0.6
            && box.y + box.height <= vb.y + vb.height + 0.6;
          if (!inside) problems.push("clip " + boxes[i].text);
          for (let j = i + 1; j < boxes.length; j++) {
            if (overlap(box, boxes[j].box)) problems.push("overlap " + boxes[i].text + " / " + boxes[j].text);
          }
        }
        return { problems, names: boxes.map((item) => item.text) };
      })()`);
      assert.deepEqual(bubbles.problems, [], `${width} ${bubbles.problems.join(" | ")}`);
      assert.ok(bubbles.names.includes("North") && bubbles.names.includes("South") && bubbles.names.includes("East"), bubbles.names.join(","));
    }

    await page.setViewport(375, 812);
    await page.goto(`${origin}/`);
    await page.evaluate(`(() => {
      for (const [id, on] of [["#chk-show-name", true], ["#chk-show-value", true], ["#chk-show-percent", true]]) {
        const el = document.querySelector(id);
        el.checked = on;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    })()`);
    await sleep(250);
    const toggled = await page.evaluate(CHECK);
    assertPie(toggled, "toggle full");
  });
  if (run?.skipped) return;
});
