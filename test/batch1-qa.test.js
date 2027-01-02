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
      area.value = "hello world";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(60);
    assert.match(await page.evaluate(`document.body.innerText`), /Paste gauge values as value, min, max, unit/);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "45, 0, 90, km";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(80);
    const gaugePaste = await page.evaluate(`(() => ({
      value: document.querySelector("#gauge-value").value,
      max: document.querySelector("#gauge-max").value,
      unit: document.querySelector("#gauge-unit").value,
      text: document.body.innerText,
      drawn: !!document.querySelector(".gauge-needle"),
    }))()`);
    assert.equal(gaugePaste.value, "45");
    assert.equal(gaugePaste.max, "90");
    assert.equal(gaugePaste.unit, "km");
    assert.equal(/last range must end at the maximum/.test(gaugePaste.text), false);
    assert.equal(gaugePaste.drawn, true);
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

    await page.goto(`${origin}/comparison-chart-maker/`);
    const rightBtn = await page.evaluate(`(() => {
      const btn = document.querySelector(".btn-item-right");
      const box = btn.getBoundingClientRect();
      return { text: btn.textContent, width: box.width, wrap: getComputedStyle(btn).whiteSpace };
    })()`);
    assert.equal(rightBtn.text, "Right");
    assert.ok(rightBtn.width >= 44, String(rightBtn.width));

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/t-chart-maker/`);
    await page.evaluate(`(() => {
      const item = document.querySelector('input[data-side="left"][data-index="1"]');
      item.value = "Flexible breaks and a much longer note that must wrap onto another line";
      item.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(120);
    const tOverlap = await page.evaluate(`(() => {
      const texts = [...document.querySelectorAll("svg.chart-svg text")].filter((node) => /Flexible|Quiet/.test(node.textContent));
      if (texts.length < 2) return "missing";
      const a = texts[0].getBBox();
      const b = texts[1].getBBox();
      const overlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      return overlap > 1 ? "overlap" : "";
    })()`);
    assert.equal(tOverlap, "");

    await page.goto(`${origin}/org-chart-maker/`);
    const swatches = await page.evaluate(`document.querySelectorAll(".org-swatch").length`);
    assert.ok(swatches >= 3, String(swatches));

    await page.goto(`${origin}/run-chart-maker/`);
    await page.evaluate(`(() => {
      const cell = document.querySelector('input.cell[data-row="0"][data-col="0"]');
      cell.value = "September packing window";
      cell.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(120);
    const runLabel = await page.evaluate(`(() => {
      const node = [...document.querySelectorAll("svg.chart-svg text")].find((item) => /September/.test(item.textContent));
      if (!node) return "missing";
      const lines = [...node.querySelectorAll("tspan")].map((item) => item.textContent);
      if (lines.some((line) => line.length === 1)) return "char-wrap";
      const svg = document.querySelector("svg.chart-svg");
      const box = node.getBBox();
      const vb = svg.viewBox.baseVal;
      return box.y + box.height > vb.height + 1 ? "clip" : "";
    })()`);
    assert.equal(runLabel, "");

    for (const width of [375, 1280]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of PAGES) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("svg.chart-svg")`);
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
        if (width === 1280) {
          const fit = await page.evaluate(`(() => {
            const svg = document.querySelector("svg.chart-svg");
            const card = document.querySelector(".tool-chart").getBoundingClientRect();
            const box = svg.getBoundingClientRect();
            return { svgRight: box.right, cardRight: card.right, width: box.width };
          })()`);
          assert.ok(fit.svgRight <= fit.cardRight + 2, `${href} svg ${fit.svgRight} card ${fit.cardRight}`);
        }
      }
    }

    const overlapCheck = `(() => {
      const svg = document.querySelector("svg.chart-svg");
      const nodes = [...svg.querySelectorAll("text")].filter((node) => node.textContent.trim());
      const boxes = nodes.map((node) => ({ text: node.textContent.slice(0, 40), box: node.getBBox() }));
      const hits = [];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].box;
          const b = boxes[j].box;
          const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
          const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
          if (iw > 1 && ih > 1) hits.push(boxes[i].text + " / " + boxes[j].text);
        }
      }
      return hits;
    })()`;
    const longEdits = {
      "/pareto-chart-maker/": `(() => { const cell = document.querySelector('input.cell[data-row="0"][data-col="0"]'); cell.value = "Late delivery from the regional warehouse"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/t-chart-maker/": `(() => { const item = document.querySelector('input[data-side="left"][data-index="0"]'); item.value = "No commute and a much longer advantage that wraps"; item.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/raci-chart-maker/": `(() => { const cell = document.querySelector('input[data-task="0"]'); cell.value = "Book the community venue and confirm accessibility"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/comparison-chart-maker/": `(() => { const cell = document.querySelector('input[data-feature="0"]'); cell.value = "Typical weekday door to door duration"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/gauge-chart-maker/": `(() => { const unit = document.querySelector("#gauge-unit"); unit.value = "finished cartons"; unit.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/run-chart-maker/": `(() => { const cell = document.querySelector('input.cell[data-row="0"][data-col="0"]'); cell.value = "September packing window"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/org-chart-maker/": `(() => { const cell = document.querySelector('input.cell[data-row="0"][data-col="1"]'); cell.value = "Director of community operations"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
      "/sipoc-diagram-maker/": `(() => { const cell = document.querySelector('input[data-side="Suppliers"][data-index="0"]'); cell.value = "Regional warehouse and packing partner"; cell.dispatchEvent(new Event("input", { bubbles: true })); })()`,
    };
    for (const width of [1280, 375]) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      for (const href of PAGES) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("svg.chart-svg")`);
        assert.deepEqual(await page.evaluate(overlapCheck), [], `${href} ${width} default overlap`);
        await page.evaluate(longEdits[href]);
        await sleep(160);
        assert.deepEqual(await page.evaluate(overlapCheck), [], `${href} ${width} long-label overlap`);
      }
    }

    await page.setViewport(375, 812);
    for (const href of ["/pareto-chart-maker/", "/sipoc-diagram-maker/", "/run-chart-maker/", "/org-chart-maker/", "/raci-chart-maker/", "/comparison-chart-maker/"]) {
      await page.goto(`${origin}${href}`);
      await page.waitFor(`document.querySelector("svg.chart-svg")`);
      const fit = await page.evaluate(`(() => {
        const card = document.querySelector(".tool-chart").getBoundingClientRect();
        const scroll = document.querySelector(".chart-scroll");
        const svg = document.querySelector("svg.chart-svg").getBoundingClientRect();
        const title = document.querySelector("text.chart-title");
        return {
          page: document.documentElement.scrollWidth,
          clipped: svg.right > card.right + 2 && scroll.scrollWidth <= scroll.clientWidth + 1,
          title: title.textContent,
          midword: [...document.querySelectorAll("svg.chart-svg tspan")].some((node) => /^(n,|tor|ry)$/.test(node.textContent.trim())),
        };
      })()`);
      assert.ok(fit.page <= 375, href);
      assert.equal(fit.clipped, false, href);
      assert.equal(fit.midword, false, href);
      const chartFit = await page.evaluate(`(() => {
        const card = document.querySelector(".tool-chart").getBoundingClientRect();
        const svg = document.querySelector("svg.chart-svg").getBoundingClientRect();
        const title = document.querySelector("text.chart-title").getBoundingClientRect();
        return svg.right <= card.right + 2 && title.right <= card.right + 2;
      })()`);
      assert.equal(chartFit, true, `${href} chart clipped`);
    }

    await page.setViewport(1280, 800);
    for (const [href, selector, min] of [
      ["/raci-chart-maker/", "input[data-task=\"0\"]", 140],
      ["/comparison-chart-maker/", "input[data-feature=\"1\"]", 165],
    ]) {
      await page.goto(`${origin}${href}`);
      const box = await page.evaluate(`(() => {
        const input = document.querySelector(${JSON.stringify(selector)});
        return { width: input.getBoundingClientRect().width, fits: input.scrollWidth <= input.clientWidth + 1 };
      })()`);
      assert.ok(box.width >= min, `${href} ${box.width}`);
      assert.equal(box.fits, true, href);
    }
    await page.goto(`${origin}/raci-chart-maker/`);
    const roleFits = await page.evaluate(`(() => [...document.querySelectorAll("input.header-cell")].map((input) => ({
      value: input.value,
      width: input.getBoundingClientRect().width,
      fits: input.scrollWidth <= input.clientWidth + 1,
    })))()`);
    for (const role of roleFits) {
      assert.ok(role.width >= 115, `${role.value} ${role.width}`);
      assert.equal(role.fits, true, role.value);
    }
    await page.goto(`${origin}/org-chart-maker/`);
    const delFit = await page.evaluate(`(() => {
      const card = document.querySelector(".tool-input").getBoundingClientRect();
      const btn = document.querySelector(".btn-remove-row").getBoundingClientRect();
      return btn.right <= card.right + 1;
    })()`);
    assert.equal(delFit, true);

    await page.setViewport(375, 812);
    await page.goto(`${origin}/t-chart-maker/`);
    const tFits = await page.evaluate(`(() => ({
      page: document.documentElement.scrollWidth,
      inputs: [...document.querySelectorAll(".col-item input")].map((input) => ({
        value: input.value,
        width: input.getBoundingClientRect().width,
        fits: input.scrollWidth <= input.clientWidth + 1,
      })),
    }))()`);
    assert.ok(tFits.page <= 375, String(tFits.page));
    for (const item of tFits.inputs) {
      assert.ok(item.width >= 220, `${item.value} ${item.width}`);
      assert.equal(item.fits, true, item.value);
    }

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/org-chart-maker/`);
    const dept = await page.evaluate(`(() => {
      const card = document.querySelector(".tool-input").getBoundingClientRect();
      const th = [...document.querySelectorAll("table.editor th")].find((node) => node.textContent === "Department");
      return th.getBoundingClientRect().right <= card.right + 1;
    })()`);
    assert.equal(dept, true);

    await page.goto(`${origin}/pareto-chart-maker/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = Array.from({ length: 51 }, (_, i) => "Cat " + (i + 1) + "," + (i + 1)).join("\\n");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(180);
    const paretoOver = await page.evaluate(`(() => ({
      rows: document.querySelectorAll("table.editor tbody tr").length,
      text: document.body.innerText,
      png: document.querySelector("#btn-download-png").disabled,
      copy: document.querySelector("#btn-copy-result").disabled,
    }))()`);
    assert.equal(paretoOver.rows, 51);
    assert.match(paretoOver.text, /50 categories/);
    assert.equal(paretoOver.png, true);
    assert.equal(paretoOver.copy, true);

    await page.goto(`${origin}/gauge-chart-maker/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "hello world";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(80);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "７２，０，１００，boxes";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(120);
    const gaugeWide = await page.evaluate(`(() => ({
      value: document.querySelector("#gauge-value").value,
      stale: document.body.innerText.includes("Paste gauge values"),
      drawn: !!document.querySelector(".gauge-needle"),
    }))()`);
    assert.equal(gaugeWide.value, "72");
    assert.equal(gaugeWide.stale, false);
    assert.equal(gaugeWide.drawn, true);

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/sipoc-diagram-maker/`);
    await page.evaluate(`document.querySelector("#btn-print")`);
    const printFit = await page.evaluate(`(() => {
      const style = document.createElement("style");
      style.textContent = "@media print { }";
      const svg = document.querySelector(".chart-scroll .chart-svg");
      return getComputedStyle(svg).minWidth;
    })()`);
    assert.ok(printFit === "0px" || printFit === "auto" || Number.parseFloat(printFit) < 700, printFit);
  });
  if (run?.skipped) return;
});

test("plain build defaults canonical, og:url, and sitemap to the public origin", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "origin-"));
  await buildSite({ outDir, noindex: false });
  const sitemap = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locs.length, 26);
  for (const loc of locs) assert.match(loc, /^https:\/\/chartandwordcloud\.com\//);
  const html = fs.readFileSync(path.join(outDir, "pareto-chart-maker", "index.html"), "utf8");
  assert.match(html, /rel="canonical" href="https:\/\/chartandwordcloud\.com\/pareto-chart-maker\/"/);
  assert.match(html, /property="og:url" content="https:\/\/chartandwordcloud\.com\/pareto-chart-maker\/"/);
  const hits = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (/\.(html|xml|txt|js|css|webmanifest)$/.test(name) && fs.readFileSync(full, "utf8").includes("127.0.0.1")) hits.push(full);
    }
  };
  walk(outDir);
  assert.deepEqual(hits, []);
  await rm(outDir, { recursive: true, force: true });
});

test("QA polish: collapse, labels, GA4 actions, columns, and gauge export lock", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/org-chart-maker/`);
    const clickOrg = async (name) => {
      await page.evaluate(`(() => {
        const node = [...document.querySelectorAll(".org-node")].find((item) => item.textContent.includes(${JSON.stringify(name)}));
        node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      })()`);
      await sleep(80);
    };
    await clickOrg("Operations Lead");
    const collapsed = await page.evaluate(`(() => ({
      text: document.querySelector("#chart-canvas").textContent,
      badge: [...document.querySelectorAll(".org-node")].find((item) => item.textContent.includes("Operations Lead"))?.textContent || "",
    }))()`);
    assert.equal(collapsed.text.includes("Scheduler"), false);
    assert.equal(collapsed.text.includes("Analyst"), false);
    assert.match(collapsed.badge, /\+2/);
    const badgeClear = await page.evaluate(`(() => {
      const node = [...document.querySelectorAll(".org-node")].find((item) => item.textContent.includes("Operations Lead"));
      const badge = node.querySelector(".org-collapse-badge").getBoundingClientRect();
      const texts = [...node.querySelectorAll("text")].filter((item) => !item.classList.contains("org-collapse-badge")).map((item) => item.getBoundingClientRect());
      const hit = texts.some((box) => badge.left < box.right && badge.right > box.left && badge.top < box.bottom && badge.bottom > box.top);
      return { hit, badgeTop: badge.top, titleBottom: Math.max(...texts.map((box) => box.bottom)) };
    })()`);
    assert.equal(badgeClear.hit, false);
    assert.ok(badgeClear.badgeTop >= badgeClear.titleBottom - 1);
    const exported = await page.evaluate(`(async () => {
      const blobs = [];
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { blobs.push(blob); return orig(blob); };
      document.querySelector("#btn-download-svg").click();
      const text = blobs[0] ? await blobs[0].text() : "";
      return text;
    })()`);
    for (const role of ["Director", "Operations", "Sales Lead", "Scheduler", "Analyst", "Account Rep"]) {
      assert.match(exported, new RegExp(role));
    }
    assert.equal((exported.match(/data-org-id=/g) || []).length, 6);
    await clickOrg("Operations Lead");
    assert.equal(await page.evaluate(`document.querySelector("#chart-canvas").textContent.includes("Scheduler")`), true);

    await page.setViewport(375, 812);
    await page.goto(`${origin}/org-chart-maker/`);
    await clickOrg("Operations Lead");
    assert.equal(await page.evaluate(`document.querySelector("#chart-canvas").textContent.includes("Scheduler")`), false);
    const mobileBadge = await page.evaluate(`(() => {
      const node = [...document.querySelectorAll(".org-node")].find((item) => item.textContent.includes("Operations Lead"));
      const badge = node.querySelector(".org-collapse-badge").getBoundingClientRect();
      const texts = [...node.querySelectorAll("text")].filter((item) => !item.classList.contains("org-collapse-badge")).map((item) => item.getBoundingClientRect());
      return texts.some((box) => badge.left < box.right && badge.right > box.left && badge.top < box.bottom && badge.bottom > box.top);
    })()`);
    assert.equal(mobileBadge, false);
    await clickOrg("Operations Lead");
    await page.evaluate(`(() => {
      const select = document.querySelector("#set-orient");
      select.value = "lr";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(120);
    const lr = await page.evaluate(`(() => {
      const nodes = [...document.querySelectorAll(".org-node rect")].map((node) => node.getBoundingClientRect());
      let minGap = Infinity;
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i];
          const b = nodes[j];
          const gapY = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          if (overlapX > 8) minGap = Math.min(minGap, gapY);
        }
      }
      const links = [...document.querySelectorAll(".org-link")];
      return { page: document.documentElement.scrollWidth, minGap, links: links.length };
    })()`);
    assert.ok(lr.page <= 375, String(lr.page));
    assert.ok(lr.minGap >= 8, String(lr.minGap));
    assert.ok(lr.links >= 5);

    await page.goto(`${origin}/run-chart-maker/`);
    await page.evaluate(`(() => {
      const box = document.querySelector("#chk-values");
      box.checked = true;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(120);
    const runLabels = await page.evaluate(`(() => {
      const texts = [...document.querySelectorAll("#chart-canvas text")].map((node) => ({
        text: node.textContent.trim(),
        box: node.getBoundingClientRect(),
      }));
      const twelve = texts.find((item) => item.text === "12");
      const median = texts.find((item) => item.text.startsWith("median"));
      return { page: document.documentElement.scrollWidth, twelve: twelve?.box, median: median?.box, medianText: median?.text };
    })()`);
    assert.ok(runLabels.page <= 375, String(runLabels.page));
    assert.ok(runLabels.twelve && runLabels.median, JSON.stringify(runLabels));
    assert.equal(overlaps(runLabels.twelve, runLabels.median), false);

    await page.goto(`${origin}/comparison-chart-maker/`);
    const cols = await page.evaluate(`(() => {
      const headers = [...document.querySelectorAll("table.editor thead th")].slice(1);
      return {
        page: document.documentElement.scrollWidth,
        widths: headers.map((node) => node.getBoundingClientRect().width),
      };
    })()`);
    assert.ok(cols.page <= 375, String(cols.page));
    for (const width of cols.widths) assert.ok(width <= 220, String(width));

    await page.goto(`${origin}/gauge-chart-maker/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "abc";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(80);
    const locked = await page.evaluate(`(() => ({
      hint: document.body.innerText.includes("Paste gauge values"),
      png: document.querySelector("#btn-download-png").disabled,
      svg: document.querySelector("#btn-download-svg").disabled,
      copy: document.querySelector("#btn-copy-result").disabled,
    }))()`);
    assert.equal(locked.hint, true);
    assert.equal(locked.png, true);
    assert.equal(locked.svg, true);
    assert.equal(locked.copy, true);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "45, 0, 90, km";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(100);
    const unlocked = await page.evaluate(`(() => ({
      hint: document.body.innerText.includes("Paste gauge values"),
      png: document.querySelector("#btn-download-png").disabled,
      value: document.querySelector("#gauge-value").value,
    }))()`);
    assert.equal(unlocked.hint, false);
    assert.equal(unlocked.png, false);
    assert.equal(unlocked.value, "45");

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/pareto-chart-maker/`);
    const pareto = await page.evaluate(`(() => {
      const line = document.querySelector(".pareto-line");
      const pts = line.getAttribute("points").trim().split(/\\s+/).map((pair) => pair.split(",").map(Number));
      const labels = [...document.querySelectorAll("[data-pareto-pct]")].map((node) => {
        const box = node.getBBox();
        return { text: node.textContent, box };
      });
      const hit = labels.filter((label) => {
        for (let i = 1; i < pts.length; i += 1) {
          const [x0, y0] = pts[i - 1];
          const [x1, y1] = pts[i];
          for (let step = 0; step <= 12; step += 1) {
            const t = step / 12;
            const x = x0 + (x1 - x0) * t;
            const y = y0 + (y1 - y0) * t;
            if (x >= label.box.x && x <= label.box.x + label.box.width && y >= label.box.y && y <= label.box.y + label.box.height) return true;
          }
        }
        return false;
      }).map((label) => label.text);
      return { labels: labels.map((label) => label.text), hit };
    })()`);
    assert.deepEqual(pareto.labels, ["50%", "80%", "95%", "100%"]);
    assert.deepEqual(pareto.hit, []);

    await page.goto(`${origin}/sipoc-diagram-maker/`);
    const sipoc = await page.evaluate(`(() => {
      const wanted = ["provide inputs", "process uses", "into outputs", "process delivers", "receive the"];
      return wanted.map((needle) => {
        const def = [...document.querySelectorAll("#chart-canvas text")].find((node) => node.textContent.includes(needle));
        const lines = [...(def?.querySelectorAll("tspan") || [])].map((node) => node.textContent.trim()).filter(Boolean);
        return lines.length ? lines : [def?.textContent || ""];
      });
    })()`);
    for (const lines of sipoc) {
      assert.ok(lines.length >= 1, lines.join(" | "));
      for (const line of lines) {
        const count = line.split(/\s+/).filter(Boolean).length;
        assert.ok(count >= 2 && count <= 4, line);
      }
    }

    for (const href of PAGES) {
      await page.goto(`${origin}${href}?utm_source=test&secret=abc#frag`);
      await sleep(40);
      const before = await page.evaluate(`(window.dataLayer || []).map((entry) => Array.from(entry))`);
      const views = before.filter((entry) => entry[0] === "config" || entry[0] === "event" && entry[1] === "page_view");
      assert.equal(before.filter((entry) => entry[0] === "config").length, 1, href);
      assert.equal(JSON.stringify(before).includes("utm_source"), false, href);
      assert.equal(JSON.stringify(before).includes("secret=abc"), false, href);
      await page.evaluate(`(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
        document.querySelector("#btn-copy-result").click();
      })()`);
      await sleep(60);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await sleep(40);
      const after = await page.evaluate(`(window.dataLayer || []).map((entry) => ({
        kind: Object.prototype.toString.call(entry),
        parts: Array.from(entry),
      }))`);
      const copyEvent = after.find((entry) => entry.parts[0] === "event" && entry.parts[1] === "copy_result");
      assert.equal(copyEvent?.kind, "[object Arguments]", href);
      assert.equal(String(copyEvent.parts[2].page_location).includes("?"), false, href);
      assert.equal(String(copyEvent.parts[2].page_location).includes("#"), false, href);
      assert.equal(after.some((entry) => entry.parts[0] === "event" && entry.parts[1] === "copy_result"), true, href);
      assert.equal(after.some((entry) => entry.parts[0] === "event" && entry.parts[1] === "download_svg"), true, href);
      assert.equal(after.filter((entry) => entry.parts[0] === "config").length, 1, href);
      assert.equal(JSON.stringify(after).includes("utm_source"), false, href);
      void views;
    }

    await page.send("Network.enable");
    const hits = [];
    const onNet = (msg) => {
      if (msg.method === "Network.requestWillBeSent") hits.push(msg.params.request.url);
    };
    page.handlers.push(onNet);
    await page.goto(`${origin}/pareto-chart-maker/?utm_source=test&secret=abc#frag`);
    await page.waitFor(`typeof window.gtag === "function"`);
    await page.evaluate(`(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
      document.querySelector("#btn-copy-result").click();
    })()`);
    const started = Date.now();
    while (Date.now() - started < 8000 && !hits.some((url) => url.includes("copy_result"))) await sleep(100);
    page.handlers = page.handlers.filter((item) => item !== onNet);
    const collect = hits.find((url) => url.includes("copy_result")) || "";
    assert.match(collect, /copy_result/);
    assert.match(collect, /[?&]npa=1(?:&|$)/);
    assert.match(collect, /[?&]gcs=G101(?:&|$)/);
    assert.equal(collect.includes("utm_source"), false);
    assert.equal(collect.includes("secret=abc"), false);
    assert.equal(/%23frag|#frag/.test(collect), false);
  });
  if (run?.skipped) return;
});
