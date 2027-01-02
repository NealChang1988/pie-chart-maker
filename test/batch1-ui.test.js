import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("batch 1 tools load examples, keep focus, clear samples, and restore saved data", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.setViewport(375, 812);
    await page.goto(`${origin}/pareto-chart-maker/`);
    const start = await page.evaluate(`(() => ({
      bars: document.querySelectorAll(".pareto-bar").length,
      text: document.body.innerText,
      scroll: document.documentElement.scrollWidth,
      copy: document.querySelector("#btn-copy-result")?.textContent || "",
    }))()`);
    assert.equal(start.bars, 4);
    assert.match(start.text, /Late delivery/);
    assert.ok(start.scroll <= 376);
    assert.match(start.copy, /Copy result/);

    await page.evaluate(`(() => {
      const cell = document.querySelector('input.cell[data-row="0"][data-col="1"]');
      cell.focus();
      cell.value = "1";
      cell.dispatchEvent(new Event("input", { bubbles: true }));
      cell.value = "12";
      cell.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(120);
    const focused = await page.evaluate(`document.activeElement?.value`);
    assert.equal(focused, "12");

    await page.evaluate(`document.querySelector("#btn-clear").click()`);
    await sleep(80);
    const cleared = await page.evaluate(`document.querySelector("#tool-chart").innerText + document.querySelector(".summary")?.textContent`);
    assert.equal(/Late delivery/.test(cleared), false);

    await page.evaluate(`(() => {
      document.querySelector("#chk-save-data").click();
      const cell = document.querySelector('input.cell[data-row="0"][data-col="0"]');
      cell.value = "Custom delay";
      cell.dispatchEvent(new Event("input", { bubbles: true }));
      const value = document.querySelector('input.cell[data-row="0"][data-col="1"]');
      value.value = "9";
      value.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(80);
    await page.goto(`${origin}/pareto-chart-maker/`);
    const restored = await page.evaluate(`document.querySelector('input.cell[data-row="0"][data-col="0"]').value`);
    assert.equal(restored, "Custom delay");

    await page.goto(`${origin}/gauge-chart-maker/`);
    await page.evaluate(`(() => {
      const value = document.querySelector("#gauge-value");
      value.value = "120";
      value.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(120);
    const gauge = await page.evaluate(`document.body.innerText`);
    assert.match(gauge, /120/);
    assert.match(gauge, /Above maximum/);

    await page.goto(`${origin}/t-chart-maker/`);
    await page.evaluate(`document.querySelector("#btn-clear").click()`);
    const emptyT = await page.evaluate(`!!document.querySelector(".t-mid") && document.querySelector("#btn-download-png").disabled === false`);
    assert.equal(emptyT, true);

    await page.goto(`${origin}/run-chart-maker/`);
    const runText = await page.evaluate(`document.querySelector(".summary").textContent`);
    assert.match(runText, /9\.5/);

    await page.setViewport(1280, 800);
    await page.goto(`${origin}/raci-chart-maker/`);
    const raci = await page.evaluate(`document.body.innerText`);
    assert.match(raci, /Book venue/);
    assert.match(raci, /Coordinator/);
  });
  if (run?.skipped) return;
});
