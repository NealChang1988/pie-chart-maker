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
    assert.match(text, /1 row was skipped: Row 2 is negative\. Pie charts need positive values\./);
    assert.equal(await page.evaluate(`document.querySelector(".tool-chart .chart-notice")?.textContent || ""`), text.match(/1 row was skipped:.*positive values\./)[0]);
    assert.ok(await page.evaluate(`!!document.querySelector("table.editor tr.bad-row")`));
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

    async function focusPaste() {
      const doc = await page.send("DOM.getDocument", { depth: 0 });
      const found = await page.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#paste-area" });
      await page.send("DOM.focus", { nodeId: found.nodeId });
    }
    async function keyboardInsert(text) {
      await focusPaste();
      await page.send("Input.insertText", { text });
      await sleep(220);
    }
    async function blurPaste() {
      await page.evaluate(`document.querySelector("#paste-area").blur()`);
      await sleep(80);
    }
    async function editorText() {
      return page.evaluate(`[...document.querySelectorAll("table.editor input.cell")].map((el) => el.value).join("\\n")`);
    }
    async function pasteThenSetting(href, pasted, typed, settingJs, pastedExpect, typedExpect, gone) {
      await page.goto(`${origin}${href}`);
      await keyboardInsert(pasted);
      await blurPaste();
      await page.evaluate(settingJs);
      await sleep(250);
      let editor = await editorText();
      assert.match(editor, pastedExpect, `${href} paste kept ${editor}`);
      if (gone) assert.equal(gone.test(editor), false, `${href} paste kept ${editor}`);
      await focusPaste();
      await page.evaluate(`document.querySelector("#paste-area").select()`);
      await page.send("Input.insertText", { text: typed });
      await sleep(220);
      await blurPaste();
      await page.evaluate(settingJs);
      await sleep(250);
      editor = await editorText();
      assert.match(editor, typedExpect, `${href} type kept ${editor}`);
      if (gone) assert.equal(gone.test(editor), false, `${href} type kept ${editor}`);
    }
    await pasteThenSetting("/", "A 90\nB 6", "X 3\nY 1", `(() => {
      const select = document.querySelector("#set-decimals");
      select.value = select.value === "2" ? "0" : "2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`, /A[\s\S]*90[\s\S]*B[\s\S]*6/, /X[\s\S]*3[\s\S]*Y[\s\S]*1/, /Rent/);
    await pasteThenSetting("/bar-graph-maker/", "May 4\nJun 9", "Q 2\nR 5", `(() => {
      const select = document.querySelector("#set-mode");
      select.value = select.value === "stacked" ? "grouped" : "stacked";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`, /May[\s\S]*4[\s\S]*Jun[\s\S]*9/, /Q[\s\S]*2[\s\S]*R[\s\S]*5/, /Jan/);
    await pasteThenSetting("/histogram-maker/", "8\n9\n11", "4\n4\n6", `(() => {
      const field = document.querySelector("#set-bin-width");
      field.value = field.value === "2" ? "1" : "2";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    })()`, /^8\n9\n11$/, /^4\n4\n6$/, /1\n2/);

    await page.goto(`${origin}/`);
    await keyboardInsert("A 1.1234567\nB 2000000000000");
    await blurPaste();
    await sleep(200);
    const specific = await page.evaluate(`document.querySelector("#errors").innerText`);
    assert.match(specific, /at most 6 decimal places/);
    assert.match(specific, /too large/);
    assert.match(specific, /1,000,000,000,000/);
    assert.equal(/enter a number like 12/.test(specific), false);

    await page.goto(`${origin}/`);
    await keyboardInsert("A 1.1234567\nB 2");
    await blurPaste();
    await sleep(200);
    let firstRow = await page.evaluate(`document.querySelector("#errors").innerText`);
    assert.match(firstRow, /Row 1: use at most 6 decimal places/);
    assert.match(await editorText(), /^A\n1\.1234567\nB\n2$/);
    await page.goto(`${origin}/`);
    await keyboardInsert("A 2000000000000\nB 2");
    await blurPaste();
    await sleep(200);
    firstRow = await page.evaluate(`document.querySelector("#errors").innerText`);
    assert.match(firstRow, /too large/);
    assert.match(firstRow, /1,000,000,000,000/);
    assert.equal(/enter a number like 12/.test(firstRow), false);
    assert.match(await editorText(), /^A\n2000000000000\nB\n2$/);

    await page.goto(`${origin}/`);
    await keyboardInsert("Name Value\nA 5\nB 2");
    await blurPaste();
    await sleep(200);
    const headed = await page.evaluate(`document.body.innerText`);
    assert.match(headed, /Using the first row as headers/);
    assert.equal(/enter a number like 12/.test(headed), false);
    assert.match(await editorText(), /^A\n5\nB\n2$/);

    const localTitles = {
      "/de/": "Ausgaben im Monat",
      "/ja/": "今月の支出",
      "/de/balkendiagramm-erstellen/": "Monatliche Summen",
      "/ja/bar-graph/": "月ごとの合計",
      "/ja/line-graph/": "毎週の記録",
      "/de/wortwolke-erstellen/": "Notizen zur Wissenschaftsmesse",
      "/ja/word-cloud/": "理科発表会のメモ",
    };
    const englishLeft = /Monthly spending|Monthly totals|Weekly measurements|Science fair/;
    for (const [href, title] of Object.entries(localTitles)) {
      await page.goto(`${origin}${href}`);
      const shown = await page.evaluate(`(() => ({
        field: document.querySelector("#chart-title").value,
        svg: document.querySelector("svg.chart-svg title")?.textContent || "",
        page: document.body.innerText,
      }))()`);
      assert.equal(shown.field, title, href);
      assert.equal(shown.svg, title, href);
      assert.equal(englishLeft.test(shown.page), false, `${href} ${shown.page.slice(0, 240)}`);
    }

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

    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.__copied = text; } } });
    ` });
    for (const [href, pasted, kept] of [
      ["/de/", "Miete 1.200,50\nEssen 3,5", /1\.200[\s\S]*3,5/],
      ["/", "Rent 1,200.5\nFood 3.5", /1,200\.5[\s\S]*3\.5/],
      ["/ja/", "家賃 1,200.5\n食費 3.5", /1,200\.5[\s\S]*3\.5/],
    ]) {
      await page.goto(`${origin}${href}`);
      await keyboardInsert(pasted);
      await blurPaste();
      await sleep(200);
      await page.evaluate(`document.querySelector("#btn-copy-link").click()`);
      await page.waitFor(`typeof window.__copied === "string" && window.__copied.includes("#d=")`);
      const copied = await page.evaluate(`window.__copied`);
      await page.evaluate(`window.__copied = ""`);
      await page.goto(copied);
      await sleep(250);
      const reopened = await page.evaluate(`document.body.innerText`);
      assert.match(reopened, kept, href);
      assert.equal(/keine Zahl|is not a number|数ではありません/.test(reopened), false, href);
    }

    await page.goto(`${origin}/`);
    await keyboardInsert("Alpha 40\nBeta 10");
    await blurPaste();
    await sleep(200);
    assert.equal(await page.evaluate(`document.querySelector("#paste-area").getAttribute("autocomplete")`), "off");
    assert.equal(await page.evaluate(`document.querySelector("input.cell").getAttribute("autocomplete")`), "off");
    await page.evaluate(`document.querySelector("input.cell").value = "Rent"`);
    await page.evaluate(`window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))`);
    await sleep(200);
    const restored = await editorText();
    assert.match(restored, /^Alpha\n40\nBeta\n10$/);
    assert.match(await page.evaluate(`document.querySelector("table.results").innerText`), /Alpha/);
    void port;
  });
  if (run?.skipped) return;
});
