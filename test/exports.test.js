import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";
import { parseCsv } from "../src/core/csv.js";

const TOOLS = [
  ["/", "monthly-spending"],
  ["/bar-graph-maker/", "monthly-totals"],
  ["/word-cloud-generator/", "science-fair-notes"],
  ["/line-graph-maker/", "weekly-measurements"],
  ["/venn-diagram-maker/", "two-sets"],
  ["/scatter-plot-maker/", "study-hours-and-test-scores"],
  ["/box-plot-maker/", "class-scores"],
  ["/histogram-maker/", "score-list"],
  ["/bubble-chart-maker/", "three-towns"],
];

test("png, svg, and csv downloads for every tool", async () => {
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

    for (const [href, slug] of TOOLS) {
      await page.goto(`${origin}${href}`);
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-png").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const png = await page.evaluate(`(async () => {
        const item = window.__downloads[0];
        const buf = await item.blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const view = new DataView(buf);
        const bmp = await createImageBitmap(item.blob);
        const canvas = document.createElement("canvas");
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(bmp, 0, 0);
        const px = Array.from(ctx.getImageData(0, 0, 1, 1).data);
        const exp = new DOMParser().parseFromString(window.__chartExportSvg, "image/svg+xml").documentElement;
        return {
          name: item.name,
          sig: Array.from(bytes.slice(0, 8)),
          width: view.getUint32(16),
          height: view.getUint32(20),
          px,
          drawW: Number(exp.getAttribute("width")),
          drawH: Number(exp.getAttribute("height")),
        };
      })()`);
      assert.deepEqual(png.sig, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      assert.equal(png.width, png.drawW * 2);
      assert.equal(png.height, png.drawH * 2);
      assert.equal(png.px[3], 255);
      assert.ok(png.px[0] > 240 && png.px[1] > 240 && png.px[2] > 240);
      assert.match(png.name, new RegExp(`${slug}\\.png$`));

      await page.evaluate(`document.querySelector("#chk-transparent").click()`);
      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-png").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const clear = await page.evaluate(`(async () => {
        const bmp = await createImageBitmap(window.__downloads[0].blob);
        const canvas = document.createElement("canvas");
        canvas.width = bmp.width; canvas.height = bmp.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(bmp, 0, 0);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      })()`);
      assert.equal(clear[3], 0);
      await page.evaluate(`document.querySelector("#chk-transparent").click()`);

      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const svg = await page.evaluate(`(async () => {
        const item = window.__downloads[0];
        const text = await item.blob.text();
        const doc = new DOMParser().parseFromString(text, "image/svg+xml");
        const failed = doc.querySelector("parsererror");
        const root = doc.documentElement;
        const loaded = await new Promise((resolve) => {
          const image = new Image();
          image.onload = () => resolve(image.naturalWidth > 0);
          image.onerror = () => resolve(false);
          image.src = URL.createObjectURL(item.blob);
        });
        return {
          name: item.name,
          ok: !failed,
          xmlns: root.getAttribute("xmlns"),
          viewBox: root.getAttribute("viewBox"),
          title: doc.querySelector("title")?.textContent,
          script: !!doc.querySelector("script"),
          external: /href\\s*=\\s*["']https?:/i.test(text),
          loaded,
          chartTitle: document.querySelector("#chart-title").value,
        };
      })()`);
      assert.equal(svg.ok, true);
      assert.match(svg.xmlns, /2000\/svg/);
      assert.ok(svg.viewBox);
      assert.equal(svg.title, svg.chartTitle);
      assert.equal(svg.script, false);
      assert.equal(svg.external, false);
      assert.equal(svg.loaded, true);
      assert.match(svg.name, new RegExp(`${slug}\\.svg$`));

      await page.evaluate(`window.__downloads = []`);
      await page.evaluate(`document.querySelector("#btn-download-csv").click()`);
      await page.waitFor(`window.__downloads.length === 1`);
      const csvFile = await page.evaluate(`(async () => {
        const buf = new Uint8Array(await window.__downloads[0].blob.arrayBuffer());
        return { bom: Array.from(buf.slice(0, 3)), text: new TextDecoder().decode(buf), name: window.__downloads[0].name };
      })()`);
      const csvText = csvFile.text;
      const csvName = csvFile.name;
      assert.deepEqual(csvFile.bom, [0xef, 0xbb, 0xbf]);
      assert.match(csvText, /\r\n/);
      assert.match(csvName, new RegExp(`${slug}\\.csv$`));
      const rows = parseCsv(csvText);
      assert.ok(rows.length >= 2);
    }

    await page.goto(`${origin}/`);
    await page.evaluate(`(() => {
      const row = document.querySelector("tbody tr");
      const name = row.querySelector("input.cell");
      name.value = 'Say "hi", 東京';
      name.dispatchEvent(new Event("input", { bubbles: true }));
      const add = document.querySelector("#btn-add-row");
      add.click();
    })()`);
    await page.waitFor(`document.querySelectorAll("table.editor tbody tr").length >= 5`);
    await page.evaluate(`(() => {
      const rows = [...document.querySelectorAll("table.editor tbody tr")];
      const last = rows[rows.length - 1];
      const fields = last.querySelectorAll("input.cell");
      fields[0].value = "=1+1";
      fields[1].value = "4";
      fields[0].dispatchEvent(new Event("input", { bubbles: true }));
      fields[1].dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await page.evaluate(`window.__downloads = []`);
    await page.evaluate(`document.querySelector("#btn-download-csv").click()`);
    await page.waitFor(`window.__downloads.length === 1`);
    const special = await page.evaluate(`window.__downloads[0].blob.text()`);
    assert.match(special, /'=1\+1/);
    const parsed = parseCsv(special);
    assert.ok(parsed.some((row) => row[0] === 'Say "hi", 東京'));
    assert.ok(parsed.some((row) => row[0] === "'=1+1"));

    await page.goto(`${origin}/`);
    const dozen = Array.from({ length: 12 }, (_, i) => `S${i + 1} 1`).join("\n");
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = ${JSON.stringify(dozen)};
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await page.waitFor(`document.querySelectorAll("text.pie-legend").length === 12`);
    const legend = await page.evaluate(`(() => {
      const svg = document.querySelector("svg.chart-svg");
      const nodes = [...svg.querySelectorAll("text.pie-legend")];
      const view = svg.viewBox.baseVal;
      const last = nodes[nodes.length - 1].getBBox();
      return {
        labels: nodes.map((node) => node.textContent),
        inside: last.y + last.height <= view.y + view.height + 1,
      };
    })()`);
    assert.equal(legend.labels.length, 12);
    assert.equal(legend.inside, true);
    for (let i = 1; i <= 12; i++) assert.ok(legend.labels.some((line) => line.startsWith(`S${i}:`)), legend.labels.join("|"));
    await page.evaluate(`window.__downloads = []`);
    await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
    await page.waitFor(`window.__downloads.length === 1`);
    const exported = await page.evaluate(`window.__downloads[0].blob.text()`);
    assert.equal((exported.match(/class="pie-legend"/g) || []).length, 12);
    for (let i = 1; i <= 12; i++) assert.match(exported, new RegExp(`S${i}:`));
  });
  if (run?.skipped) return;
});
