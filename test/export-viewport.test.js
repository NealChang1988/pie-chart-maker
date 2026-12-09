import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

test("exported charts match at phone and desktop widths", async () => {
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

    async function grab(width) {
      await page.setViewport(width, width < 800 ? 812 : 800);
      const out = {};
      for (const href of TOOL_PATHS) {
        await page.goto(`${origin}${href}`);
        await page.waitFor(`document.querySelector("text.chart-title")`);
        await page.evaluate(`window.__downloads = []`);
        await page.evaluate(`document.querySelector("#btn-download-svg").click()`);
        await page.waitFor(`window.__downloads.length === 1`);
        out[href] = await page.evaluate(`(async () => {
          const xml = await window.__downloads[0].blob.text();
          const root = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
          const title = root.querySelector(".chart-title");
          return {
            xml,
            width: root.getAttribute("width"),
            height: root.getAttribute("height"),
            viewBox: root.getAttribute("viewBox"),
            font: title ? title.getAttribute("font-size") : "",
            y: title ? title.getAttribute("y") : "",
          };
        })()`);
      }
      return out;
    }

    const phone = await grab(375);
    const desk = await grab(1280);
    for (const href of TOOL_PATHS) {
      const a = phone[href];
      const b = desk[href];
      assert.equal(a.width, b.width, `${href} width`);
      assert.equal(a.height, b.height, `${href} height`);
      assert.equal(a.viewBox, b.viewBox, `${href} viewBox`);
      assert.equal(a.font, b.font, `${href} title font`);
      assert.equal(a.y, b.y, `${href} title y`);
      assert.ok(a.font && a.y, `${href} missing title`);
      assert.equal(a.xml, b.xml, `${href} markup`);
    }
  });
  if (run?.skipped) return;
});
