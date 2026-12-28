import test from "node:test";
import assert from "node:assert/strict";
import { withBrowser } from "./browser.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("venn paste textarea keeps focus and typed lines", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    await page.goto(`${origin}/venn-diagram-maker/`);
    await page.evaluate(`document.querySelector("#btn-clear").click()`);
    await sleep(80);

    const typed = "Milk\nEggs\nBread";
    const doc = await page.send("DOM.getDocument", { depth: 0 });
    const found = await page.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#paste-area" });
    await page.send("DOM.focus", { nodeId: found.nodeId });

    let seen = "";
    for (const ch of typed) {
      await page.send("Input.insertText", { text: ch });
      seen += ch;
      await sleep(30);
      const state = await page.evaluate(`(() => {
        const area = document.querySelector("#paste-area");
        return {
          value: area ? area.value : "",
          focused: document.activeElement === area,
          connected: !!(area && area.isConnected),
          start: area ? area.selectionStart : -1,
          end: area ? area.selectionEnd : -1,
        };
      })()`);
      assert.equal(state.connected, true, `textarea missing after ${JSON.stringify(seen)}`);
      assert.equal(state.focused, true, `focus lost after ${JSON.stringify(seen)}`);
      assert.equal(state.value, seen, `dropped characters after ${JSON.stringify(seen)}: ${JSON.stringify(state.value)}`);
      assert.equal(state.start, seen.length, `selection moved after ${JSON.stringify(seen)}`);
      assert.equal(state.end, seen.length, `selection moved after ${JSON.stringify(seen)}`);
    }

    await sleep(220);
    const after = await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      const items = [...document.querySelectorAll(".set-items")].map((node) => node.value);
      return {
        value: area.value,
        focused: document.activeElement === area,
        items,
      };
    })()`);
    assert.equal(after.focused, true);
    assert.equal(after.value, typed);
    assert.match(after.items.join("\n"), /Milk/);
    assert.match(after.items.join("\n"), /Eggs/);
    assert.match(after.items.join("\n"), /Bread/);
  });
  if (run?.skipped) return;
});
