import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const DOWNLOADS = `
  window.__downloads = [];
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("a[download]");
    if (!link) return;
    event.preventDefault();
    window.__downloads.push({ blob: window.__lastBlob });
  }, true);
`;

function scaleAt(ticks, value) {
  const ordered = ticks.slice().sort((a, b) => a.v - b.v);
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i];
    const b = ordered[i + 1];
    if (value + 1e-9 >= a.v && value - 1e-9 <= b.v) {
      const span = b.v - a.v || 1;
      return a.p + ((value - a.v) / span) * (b.p - a.p);
    }
  }
  return null;
}

test("bubble centers use the same scale as the ticks", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: DOWNLOADS });
    const data = [[1, 2], [3, 5], [5, 3]];
    async function read(where) {
      return page.evaluate(`(() => {
        const svg = document.querySelector("svg.chart-svg");
        const vb = svg.viewBox.baseVal;
        const ticks = (sel, attr) => [...svg.querySelectorAll(sel)].map((node) => ({
          v: Number(node.textContent),
          p: Number(node.getAttribute(${JSON.stringify("")} || attr)),
        })).filter((tick) => Number.isFinite(tick.v) && Number.isFinite(tick.p));
        const xs = [...svg.querySelectorAll("text.axis-x")].map((node) => ({ v: Number(node.textContent), p: Number(node.getAttribute("x")) }));
        const ys = [...svg.querySelectorAll("text.axis-y")].map((node) => ({ v: Number(node.textContent), p: Number(node.getAttribute("y")) }));
        const circles = [...svg.querySelectorAll("circle.bubble")].map((node) => ({
          cx: Number(node.getAttribute("cx")),
          cy: Number(node.getAttribute("cy")),
          r: Number(node.getAttribute("r")),
        }));
        const note = [...document.querySelectorAll(".note")].map((node) => node.textContent).find((text) => /Axis from/.test(text)) || "";
        return { xs, ys, circles, note, vb: { x: vb.x, y: vb.y, w: vb.width, h: vb.height } };
      })()`).then((info) => {
        assert.ok(Math.min(...info.xs.map((tick) => tick.v)) >= 0, where);
        assert.ok(Math.min(...info.ys.map((tick) => tick.v)) >= 0, where);
        const stated = [...info.note.matchAll(/-?\d+(?:\.\d+)?/g)].map((item) => Number(item[0]));
        assert.equal(stated[0], Math.min(...info.xs.map((tick) => tick.v)), info.note);
        assert.equal(stated[1], Math.max(...info.xs.map((tick) => tick.v)), info.note);
        data.forEach((pair, index) => {
          const circle = info.circles[index];
          const cx = scaleAt(info.xs, pair[0]);
          const cy = scaleAt(info.ys, pair[1]);
          assert.ok(cx != null && cy != null, `${where} scale ${pair}`);
          assert.ok(Math.abs(circle.cx - cx) <= 0.5, `${where} x ${circle.cx} vs ${cx}`);
          assert.ok(Math.abs(circle.cy - cy) <= 0.5, `${where} y ${circle.cy} vs ${cy}`);
          const vb = info.vb;
          assert.ok(circle.cx - circle.r >= vb.x + 0.5 && circle.cx + circle.r <= vb.x + vb.w - 0.5, `${where} x edge`);
          assert.ok(circle.cy - circle.r >= vb.y + 0.5 && circle.cy + circle.r <= vb.y + vb.h - 0.5, `${where} y edge`);
        });
      });
    }
    for (const width of [375, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      await page.goto(`${origin}/bubble-chart-maker/`);
      await page.waitFor(`document.querySelector("circle.bubble")`);
      await read(`screen ${width}`);
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      await page.evaluate(`(async () => {
        const xml = await window.__downloads[0].blob.text();
        const imported = document.importNode(new DOMParser().parseFromString(xml, "image/svg+xml").documentElement, true);
        const holder = document.createElement("div");
        holder.style.cssText = "position:absolute;left:0;top:0;width:900px";
        holder.append(imported);
        const live = document.querySelector("svg.chart-svg");
        imported.classList.add("chart-svg");
        live.replaceWith(imported);
        window.__bubbleSwap = { imported, live, holder };
      })()`);
      await read(`export ${width}`);
      await page.evaluate(`(() => {
        const swap = window.__bubbleSwap;
        swap.imported.replaceWith(swap.live);
        swap.holder.remove();
      })()`);
    }
  });
  if (run?.skipped) return;
});

test("histogram bar labels follow counts or percentages", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: DOWNLOADS });
    async function readableLabels() {
      return page.evaluate(`(() => {
        const svg = document.querySelector("svg.chart-svg");
        const vb = svg.viewBox.baseVal;
        const lum = (hex) => {
          const raw = String(hex || "#000000").replace("#", "");
          const full = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
          const ch = [0, 2, 4].map((i) => {
            const v = parseInt(full.slice(i, i + 2), 16) / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
        };
        const contrast = (a, b) => {
          const hi = Math.max(lum(a), lum(b));
          const lo = Math.min(lum(a), lum(b));
          return (hi + 0.05) / (lo + 0.05);
        };
        const bars = [...svg.querySelectorAll("rect.hist-bar")];
        const labels = [...svg.querySelectorAll("text.hist-label")];
        const problems = [];
        const boxes = labels.map((node) => ({ node, text: node.textContent, box: node.getBBox() }));
        for (let i = 0; i < boxes.length; i++) {
          const item = boxes[i];
          if ((item.node.getAttribute("transform") || "").includes("rotate")) problems.push("rotated " + item.text);
          const box = item.box;
          if (box.x < vb.x - 0.6 || box.y < vb.y - 0.6 || box.x + box.width > vb.x + vb.width + 0.6 || box.y + box.height > vb.y + vb.height + 0.6) {
            problems.push("clip " + item.text);
          }
          for (let j = i + 1; j < boxes.length; j++) {
            const other = boxes[j].box;
            const iw = Math.min(box.x + box.width, other.x + other.width) - Math.max(box.x, other.x);
            const ih = Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y);
            if (iw > 0.8 && ih > 0.8) problems.push("overlap " + item.text);
          }
          const mid = box.x + box.width / 2;
          const bar = bars.find((node) => {
            const x = Number(node.getAttribute("x"));
            const w = Number(node.getAttribute("width"));
            return mid >= x - 1 && mid <= x + w + 1;
          });
          if (!bar) {
            problems.push("bar " + item.text);
            continue;
          }
          const barTop = Number(bar.getAttribute("y"));
          const above = box.y + box.height <= barTop + 0.6;
          if (!above) {
            const fill = item.node.getAttribute("fill") || "#000000";
            const barFill = bar.getAttribute("fill") || "#000000";
            if (lum(fill) < 0.7 || contrast(fill, barFill) < 3) problems.push("contrast " + item.text + " " + fill);
          }
        }
        return problems;
      })()`);
    }
    async function labels() {
      return page.evaluate(`(() => {
        const svg = document.querySelector("svg.chart-svg");
        const vb = svg.viewBox.baseVal;
        const nodes = [...svg.querySelectorAll("text.hist-label")];
        const boxes = nodes.map((node) => ({ text: node.textContent, box: node.getBBox() }));
        const problems = [];
        for (let i = 0; i < boxes.length; i++) {
          const box = boxes[i].box;
          if (box.x < vb.x - 0.6 || box.y < vb.y - 0.6 || box.x + box.width > vb.x + vb.width + 0.6 || box.y + box.height > vb.y + vb.height + 0.6) {
            problems.push("clip " + boxes[i].text);
          }
          for (let j = i + 1; j < boxes.length; j++) {
            const other = boxes[j].box;
            const iw = Math.min(box.x + box.width, other.x + other.width) - Math.max(box.x, other.x);
            const ih = Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y);
            if (iw > 0.8 && ih > 0.8) problems.push(boxes[i].text + "/" + boxes[j].text);
          }
        }
        const rows = [...document.querySelectorAll("table.results tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent.trim()));
        return { labels: boxes.map((item) => item.text), problems, rows };
      })()`);
    }
    for (const width of [320, 375, 1280]) {
      await page.setViewport(width, width < 800 ? 900 : 800);
      await page.goto(`${origin}/histogram-maker/`);
      await page.waitFor(`document.querySelector("rect.hist-bar")`);
      await page.evaluate(`(() => {
        const select = document.querySelector("#set-show");
        select.value = "counts";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      })()`);
      await sleep(250);
      const counts = await labels();
      const expectedCounts = counts.rows.filter((row) => row[1] !== "0").map((row) => row[1]);
      assert.deepEqual(counts.labels.slice().sort(), expectedCounts.slice().sort(), `counts ${width}`);
      assert.deepEqual(counts.problems, [], `counts ${width} ${counts.problems.join(" | ")}`);
      if (width <= 375) assert.deepEqual(await readableLabels(), [], `counts readable ${width}`);
      if (width === 375) {
        await page.evaluate(`window.__downloads = []`);
        await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
        await page.waitFor(`window.__downloads.length === 1`);
        const exported = await page.evaluate(`(async () => {
          const xml = await window.__downloads[0].blob.text();
          return [...xml.matchAll(/class="hist-label"[^>]*>([^<]*)</g)].map((item) => item[1]);
        })()`);
        assert.deepEqual(exported.slice().sort(), expectedCounts.slice().sort(), "export counts");
      }
      await page.evaluate(`(() => {
        const select = document.querySelector("#set-show");
        select.value = "percents";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      })()`);
      await sleep(250);
      const percents = await labels();
      const expectedPercents = percents.rows.filter((row) => row[1] !== "0").map((row) => row[2]);
      assert.deepEqual(percents.labels.slice().sort(), expectedPercents.slice().sort(), `percents ${width} ${percents.labels}`);
      assert.deepEqual(percents.problems, [], `percents ${width} ${percents.problems.join(" | ")}`);
      if (width <= 375) assert.deepEqual(await readableLabels(), [], `percents readable ${width}`);
      if (width === 375) {
        await page.evaluate(`window.__downloads = []`);
        await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
        await page.waitFor(`window.__downloads.length === 1`);
        const exported = await page.evaluate(`(async () => {
          const xml = await window.__downloads[0].blob.text();
          return [...xml.matchAll(/class="hist-label"[^>]*>([^<]*)</g)].map((item) => item[1]);
        })()`);
        assert.deepEqual(exported.slice().sort(), expectedPercents.slice().sort(), `export percents ${exported}`);
      }
    }
  });
  if (run?.skipped) return;
});
