import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

test("tool pages expose one heading, a labelled chart, a real table, and a live region", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    for (const pathname of TOOL_PATHS) {
      await page.goto(`${origin}${pathname}`);
      const info = await page.evaluate(`(() => ({
        h1: document.querySelectorAll("h1").length,
        role: document.querySelector("svg.chart-svg")?.getAttribute("role"),
        label: document.querySelector("svg.chart-svg")?.getAttribute("aria-label") || "",
        caption: document.querySelector("table.results caption")?.textContent || "",
        scope: document.querySelectorAll("table.results th[scope]").length,
        live: document.querySelector("#status")?.getAttribute("aria-live") || "",
      }))()`);
      assert.equal(info.h1, 1, pathname);
      assert.equal(info.role, "img", pathname);
      assert.ok(info.label.length > 3, pathname);
      assert.ok(info.caption.length > 0, pathname);
      assert.ok(info.scope >= 2, pathname);
      assert.equal(info.live, "polite", pathname);
    }
  });
  if (run?.skipped) return;
});
