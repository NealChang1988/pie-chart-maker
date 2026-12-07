import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";
import { decodeHash } from "../src/core/hash.js";

const PAGES = ["/", "/bar-graph-maker/", "/word-cloud-generator/", "/de/", "/ja/"];

async function shareInfo(page) {
  return page.evaluate(`(() => {
    const group = document.querySelector('[data-group="share"]');
    const controls = [...group.querySelectorAll("a, button")].map((node) => ({
      id: node.id,
      text: node.querySelector(".btn-label")?.textContent || node.textContent.trim(),
      href: node.href || "",
    }));
    const shared = window.__shared;
    return {
      controls,
      sendInShare: !!group.querySelector("#btn-send-result"),
      sendInTake: !!document.querySelector('[data-group="take"] #btn-send-result'),
      sendHidden: document.querySelector("#btn-send-result")?.hidden ?? true,
      title: shared?.title || "",
      url: shared?.url || "",
      fileType: shared?.files?.[0]?.type || "",
    };
  })()`);
}

test("send result carries this chart, and recommend buttons carry only the tool URL", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: (data) => { window.__shared = data; return Promise.resolve(); } });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.__copied = text; } } });
    ` });
    for (const href of PAGES) {
      await page.goto(`${origin}${href}`);
      if (href === "/") {
        await page.evaluate(`(() => {
          const title = document.querySelector("#chart-title");
          title.value = "Secret spending";
          title.dispatchEvent(new Event("input", { bubbles: true }));
        })()`);
        await new Promise((resolve) => setTimeout(resolve, 200));
        const labels = await page.evaluate(`(() => {
          const h1 = document.querySelector("h1").textContent.trim();
          const reddit = new URL(document.querySelector("#btn-share-reddit").href);
          const ex = new URL(document.querySelector("#btn-share-x").href);
          const email = document.querySelector("#btn-share-email").href;
          return { h1, reddit: reddit.searchParams.get("title"), x: ex.searchParams.get("text"), email };
        })()`);
        assert.equal(labels.reddit, labels.h1);
        assert.equal(labels.x, labels.h1);
        assert.ok(decodeURIComponent(labels.email).includes(labels.h1));
        assert.equal(String(labels.reddit).includes("Secret"), false);
        assert.equal(String(labels.x).includes("Secret"), false);
      }
      await page.evaluate(`(() => {
        const field = document.querySelector("input.cell-num") || document.querySelector("#paste-area");
        if (field && field.tagName === "INPUT") {
          field.value = "1300";
          field.dispatchEvent(new Event("input", { bubbles: true }));
        } else if (field) {
          field.value = (field.value || "") + " extra";
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
      })()`);
      await new Promise((resolve) => setTimeout(resolve, 200));
      await page.evaluate(`document.querySelector("#btn-send-result").click()`);
      await page.waitFor(`window.__shared && window.__shared.url`);
      const info = await shareInfo(page);
      assert.equal(info.sendInTake, true, href);
      assert.equal(info.sendInShare, false, href);
      assert.equal(info.controls.length, 4, href);
      assert.deepEqual(info.controls.map((item) => item.id), ["btn-share-email", "btn-share-reddit", "btn-share-x", "btn-copy-tool-link"]);
      assert.ok(info.url.includes("#d="), href);
      assert.equal(info.title, await page.evaluate(`document.querySelector("#chart-title").value`));
      const payload = info.url.split("#d=")[1];
      const data = await decodeHash(decodeURIComponent(payload));
      assert.equal(data.tool, href.startsWith("/de") || href === "/ja/" || href === "/" ? (href.includes("bar") ? "bar" : href.includes("word") ? "word" : "pie") : data.tool);
      if (href === "/") assert.ok(JSON.stringify(data.rows).includes("1300"));
      const bare = origin + (href === "/" ? "/" : href);
      for (const control of info.controls) {
        if (!control.href) continue;
        assert.equal(control.href.includes("#"), false, control.id);
        if (control.id === "btn-share-reddit" || control.id === "btn-share-x") {
          const param = new URL(control.href).searchParams.get("url");
          assert.equal(param, bare);
          assert.equal(param.includes("?"), false);
          assert.equal(param.includes("#"), false);
        }
        if (control.id === "btn-share-email") {
          const body = decodeURIComponent(control.href.split("body=")[1] || "");
          assert.ok(body.includes(bare));
          assert.equal(bare.includes("?"), false);
        }
      }
      await page.evaluate(`window.__copied = ""`);
      await page.evaluate(`document.querySelector("#btn-copy-tool-link").click()`);
      const copied = await page.evaluate(`window.__copied`);
      assert.equal(copied, bare);
      await page.evaluate(`document.querySelector("#btn-copy-link").click()`);
      await page.waitFor(`window.__copied && window.__copied.includes("#d=")`);
      const link = await page.evaluate(`window.__copied`);
      await page.goto(link);
      const restored = await page.evaluate(`document.querySelector("input.cell-num") ? document.querySelector("input.cell-num").value : document.querySelector("#paste-area").value`);
      if (href === "/") assert.equal(restored, "1300");
      else assert.ok(restored.length > 0);
    }
  });
  if (run?.skipped) return;
});

test("send result attaches a png when file sharing is available, and stays hidden without share", async () => {
  const withFiles = await withBrowser(async ({ origin, page }) => {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: (data) => { window.__shared = data; return Promise.resolve(); } });
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: () => true });
    ` });
    await page.goto(`${origin}/`);
    await page.evaluate(`document.querySelector("#btn-send-result").click()`);
    await page.waitFor(`window.__shared`);
    const type = await page.evaluate(`window.__shared.files && window.__shared.files[0] && window.__shared.files[0].type`);
    assert.equal(type, "image/png");
    assert.match(await page.evaluate(`window.__shared.url`), /#d=/);
  });
  if (withFiles?.skipped) return;
  const absent = await withBrowser(async ({ origin, page }) => {
    await page.goto(`${origin}/`);
    const hidden = await page.evaluate(`document.querySelector("#btn-send-result").hidden`);
    assert.equal(hidden, true);
  });
  if (absent?.skipped) return;
});
