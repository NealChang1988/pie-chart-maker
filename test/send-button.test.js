import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

const PAGES = ["/", "/de/", "/ja/", "/bar-graph-maker/", "/scatter-plot-maker/", "/bubble-chart-maker/"];

test("send result is hidden without the Web Share API and visible with it", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      try { delete navigator.share; } catch (error) {}
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    ` });
    for (const width of [1280, 768]) {
      await page.setViewport(width, width < 800 ? 900 : 800);
      for (const href of PAGES) {
        await page.goto(`${origin}${href}`);
        const info = await page.evaluate(`(() => {
          const button = document.querySelector("#btn-send-result");
          const style = getComputedStyle(button);
          const box = button.getBoundingClientRect();
          return { display: style.display, width: box.width, height: box.height, hidden: button.hidden };
        })()`);
        assert.equal(info.hidden, true, href);
        assert.equal(info.display, "none", `${href} ${width}`);
        assert.equal(info.width, 0, `${href} ${width}`);
        assert.equal(info.height, 0, `${href} ${width}`);
      }
    }
  });
  if (run?.skipped) return;

  const shown = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: () => Promise.resolve() });
    ` });
    for (const width of [1280, 768]) {
      await page.setViewport(width, width < 800 ? 900 : 800);
      for (const href of TOOL_PATHS) {
        await page.goto(`${origin}${href}`);
        const info = await page.evaluate(`(() => {
          const button = document.querySelector("#btn-send-result");
          const style = getComputedStyle(button);
          const box = button.getBoundingClientRect();
          return { display: style.display, width: box.width, height: box.height, hidden: button.hidden };
        })()`);
        assert.equal(info.hidden, false, `${href} ${width}`);
        assert.notEqual(info.display, "none", `${href} ${width}`);
        assert.ok(info.width > 0 && info.height > 0, `${href} ${width} ${info.width}x${info.height}`);
      }
    }
  });
  if (shown?.skipped) return;
});
