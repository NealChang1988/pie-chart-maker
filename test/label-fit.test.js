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
  const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const crosses = (a, b, c, d) => {
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    const o3 = orient(c, d, a);
    const o4 = orient(c, d, b);
    return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
  };
  const leaders = [...svg.querySelectorAll(".pie-leader")].map((node) => (
    (node.getAttribute("points") || "").trim().split(/\\s+/).map((pair) => {
      const [x, y] = pair.split(",").map(Number);
      return { x, y };
    })
  ));
  const segments = [];
  for (const pts of leaders) {
    for (let i = 1; i < pts.length; i++) segments.push([pts[i - 1], pts[i]]);
  }
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      if (crosses(segments[i][0], segments[i][1], segments[j][0], segments[j][1])) {
        problems.push("leader cross");
      }
    }
  }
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
        const root = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
        return { ...result, text, drawW: Number(root.getAttribute("width")), drawH: Number(root.getAttribute("height")) };
      })()`);
      assertPie(svgInfo, `${where} svg`);
      if (where.includes("full")) assert.ok(svgInfo.count >= 4, `${where} kept ${svgInfo.count}`);
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-png").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const pngSize = await page.evaluate(`(async () => {
        const bmp = await createImageBitmap(window.__downloads[0].blob);
        return { width: bmp.width, height: bmp.height };
      })()`);
      assert.equal(pngSize.width, svgInfo.drawW * 2, where);
      assert.equal(pngSize.height, svgInfo.drawH * 2, where);
      const pngInfo = await page.evaluate(`((source) => {
        const imported = document.importNode(new DOMParser().parseFromString(source, "image/svg+xml").documentElement, true);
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
      })(${JSON.stringify(svgInfo.text)})`);
      assertPie(pngInfo, `${where} png`);
      if (where.includes("full")) assert.ok(pngInfo.count >= 4, `${where} png kept ${pngInfo.count}`);
    }

    for (const width of [390, 375, 320, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of ["/", "/de/", "/ja/"]) {
        for (const full of [false, true]) {
          await loadPie(href, full);
          const info = await page.evaluate(CHECK);
          assertPie(info, `${href} ${width} ${full ? "full" : "percent"}`);
          if (full && width <= 390) {
            const clear = await page.evaluate(`(() => {
              const svg = document.querySelector("svg.chart-svg");
              const hit = (a, b) => {
                const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
                const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
                return iw > 0.8 && ih > 0.8;
              };
              const labels = [...svg.querySelectorAll("text.pie-label")].map((node) => node.getBBox());
              const blocks = [...svg.querySelectorAll("text.pie-legend, text.chart-title, rect:not(.chart-bg)")].map((node) => node.getBBox());
              const problems = [];
              for (const box of labels) {
                for (const block of blocks) if (hit(box, block)) problems.push("intersect");
              }
              const lines = [...svg.querySelectorAll("text.pie-label")].flatMap((node) => {
                const spans = [...node.querySelectorAll("tspan")];
                return (spans.length ? spans : [node]).map((item) => item.textContent.trim());
              });
              return { problems: problems.length, lone: lines.filter((line) => line === "%" || line === "％") };
            })()`);
            assert.equal(clear.problems, 0, `${href} ${width} label hits legend or title`);
            assert.deepEqual(clear.lone, [], `${href} ${width} lone percent`);
          }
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
          const labels = [...svg.querySelectorAll(".axis-label")].map((item) => ({ text: item.textContent, box: item.getBBox() }));
          const box = node.getBBox();
          const inside = box.x >= vb.x - 0.6 && box.y >= vb.y - 0.6
            && box.x + box.width <= vb.x + vb.width + 0.6
            && box.y + box.height <= vb.y + vb.height + 0.6;
          const problems = [];
          for (let i = 0; i < labels.length; i++) {
            for (let j = i + 1; j < labels.length; j++) {
              const a = labels[i].box;
              const b = labels[j].box;
              const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
              const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
              if (iw > 0.5 && ih > 0.5) problems.push(labels[i].text + "/" + labels[j].text + " " + iw.toFixed(1));
            }
          }
          return { text: node.textContent, inside, problems };
        })()`);
        const expected = href.includes("/ja/") ? "第5週" : "Week 5";
        assert.equal(line.text, expected, href);
        assert.equal(line.inside, true, `${href} ${width}`);
        assert.deepEqual(line.problems, [], `${href} ${width} ${line.problems.join(" | ")}`);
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
        for (const circle of svg.querySelectorAll("circle.bubble")) {
          const cx = Number(circle.getAttribute("cx"));
          const cy = Number(circle.getAttribute("cy"));
          const r = Number(circle.getAttribute("r"));
          const pad = 2;
          if (cx - r < vb.x + pad || cy - r < vb.y + pad || cx + r > vb.x + vb.width - pad || cy + r > vb.y + vb.height - pad) {
            problems.push("bubble edge");
          }
        }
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
