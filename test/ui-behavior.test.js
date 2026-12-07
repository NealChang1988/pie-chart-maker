import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mkdtemp } from "node:fs/promises";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("paste, errors, word layout, settings, hashes, locales, and csv files", async () => {
  const run = await withBrowser(async ({ origin, page, port }) => {
    await page.goto(`${origin}/`);
    const paste = async (text) => {
      await page.evaluate(`(() => {
        const area = document.querySelector("#paste-area");
        area.focus();
        area.value = ${"TEXT"};
        area.dispatchEvent(new Event("input", { bubbles: true }));
      })()`.replace("TEXT", JSON.stringify(text)));
      await sleep(220);
    };
    await page.evaluate(`document.querySelector("#btn-clear").click()`);
    await paste("Alpha\t10\nBeta\t30");
    let names = await page.evaluate(`[...document.querySelectorAll("table.results tbody td")].map((td) => td.textContent).join("|")`);
    assert.match(names, /Alpha/);
    assert.match(names, /Beta/);
    await paste("Alpha, 8\nBeta, 2");
    names = await page.evaluate(`document.querySelector("table.results").innerText`);
    assert.match(names, /Alpha/);
    await paste("Gamma: 5");
    names = await page.evaluate(`document.querySelector("table.results").innerText`);
    assert.match(names, /Gamma/);

    await paste("Ok, 4\nBad, -2");
    let text = await page.evaluate(`document.body.innerText`);
    assert.match(text, /Pie charts can't show negative numbers\. Row 2 is negative\./);
    await paste("Ok, 4\nBad, abc");
    text = await page.evaluate(`document.body.innerText`);
    assert.match(text, /not a number/);
    assert.equal(/NaN|Infinity|undefined/.test(text), false);
    const many = Array.from({ length: 51 }, (_, i) => `S${i}, 1`).join("\n");
    await paste(many);
    text = await page.evaluate(`document.body.innerText`);
    assert.match(text, /50/);
    assert.equal(/NaN|Infinity/.test(text), false);

    await page.goto(`${origin}/word-cloud-generator/`);
    const overlap = await page.evaluate(`(() => {
      const words = [...document.querySelectorAll(".cloud-word")];
      const svg = document.querySelector("svg.chart-svg");
      const boxes = words.map((node) => {
        const matrix = svg.getScreenCTM().inverse().multiply(node.getScreenCTM());
        const bb = node.getBBox();
        const pts = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]
          .map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix));
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), text: node.textContent };
      });
      let hit = "";
      for (let i = 0; i < boxes.length; i++) {
        const a = boxes[i];
        if (a.left < -1 || a.top < -1 || a.right > 801 || a.bottom > 501) hit = "outside " + a.text;
        for (let j = i + 1; j < boxes.length; j++) {
          const b = boxes[j];
          const overlapW = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapH = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlapW > 0.6 && overlapH > 0.6) hit = a.text + " / " + b.text;
        }
      }
      return { count: boxes.length, hit };
    })()`);
    assert.ok(overlap.count >= 5, String(overlap.count));
    assert.equal(overlap.hit, "");

    const started = Date.now();
    const crowd = Array.from({ length: 300 }, (_, i) => `extraordinarilylongtoken${String(i).padStart(3, "0")}`).join(" ");
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = ${JSON.stringify(crowd)};
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await page.waitFor(`/Showing \\d+ of \\d+ words/.test(document.body.innerText)`, 5000);
    assert.ok(Date.now() - started < 3000);

    await page.goto(`${origin}/`);
    await page.evaluate(`(() => {
      const select = document.querySelector("#set-palette");
      select.value = "muted";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(100);
    await page.goto(`${origin}/`);
    assert.equal(await page.evaluate(`document.querySelector("#set-palette").value`), "muted");
    assert.equal(await page.evaluate(`document.querySelector("input.cell").value`), "Rent");
    await page.evaluate(`document.querySelector("#btn-reset").click()`);
    await sleep(100);
    assert.equal(await page.evaluate(`document.querySelector("#set-palette").value`), "soft");

    await page.goto(`${origin}/?bad=1#d=not-a-valid-payload`);
    await sleep(100);
    const broken = await page.evaluate(`document.body.innerText`);
    assert.match(broken, /That link could not be read/);
    assert.equal(await page.evaluate(`document.querySelectorAll(".pie-slice").length`), 4);

    async function pasteThenSetting(href, pasted, settingJs, expectText, gone) {
      await page.goto(`${origin}${href}`);
      await page.evaluate(`(() => {
        const area = document.querySelector("#paste-area");
        area.focus();
        area.value = ${"PASTED"};
        area.dispatchEvent(new Event("input", { bubbles: true }));
      })()`.replace("PASTED", JSON.stringify(pasted)));
      await sleep(250);
      await page.evaluate(settingJs);
      await sleep(250);
      const editor = await page.evaluate(`[...document.querySelectorAll("table.editor input.cell")].map((el) => el.value).join("\\n")`);
      assert.match(editor, expectText, href);
      if (gone) assert.equal(gone.test(editor), false, href);
    }
    await pasteThenSetting("/", "A 90\nB 6\nC 2\nD 2", `(() => {
      const select = document.querySelector("#set-decimals");
      select.value = "2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`, /A[\s\S]*90/, /Rent/);
    await pasteThenSetting("/bar-graph-maker/", "May 3\nJun 8", `(() => {
      const select = document.querySelector("#set-mode");
      select.value = "stacked";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`, /May/, /Jan/);
    await pasteThenSetting("/histogram-maker/", "8\n8\n9\n11", `(() => {
      const field = document.querySelector("#set-bin-width");
      field.value = "2";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    })()`, /8/, /1\n2/);

    await page.goto(`${origin}/de/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "Miete 1.200\\nEssen 3,5";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(250);
    const german = await page.evaluate(`document.querySelector("table.results").innerText`);
    assert.match(german, /1\.200/);
    assert.match(german, /3,5/);

    await page.goto(`${origin}/ja/`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.value = "りんご １２００\\nみかん 45％";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(250);
    const japanese = await page.evaluate(`document.querySelector("table.results").innerText`);
    assert.match(japanese, /1,200/);
    assert.match(japanese, /45/);

    const dir = await mkdtemp(path.join(os.tmpdir(), "csv-"));
    const csvPath = path.join(dir, "scores.csv");
    fs.writeFileSync(csvPath, "Name,Value\nTea,5\nCake,7\n");
    await page.goto(`${origin}/`);
    const doc = await page.send("DOM.getDocument", { depth: 1 });
    const found = await page.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#file-input" });
    await page.send("DOM.setFileInputFiles", { nodeId: found.nodeId, files: [csvPath] });
    await page.evaluate(`document.querySelector("#file-input").dispatchEvent(new Event("change", { bubbles: true }))`);
    await page.waitFor(`document.body.innerText.includes("Tea")`);
    assert.match(await page.evaluate(`document.body.innerText`), /Cake/);
    void port;
  });
  if (run?.skipped) return;
});
