import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_PATHS, withBrowser } from "./browser.js";

function expectDrawn(pathname) {
  if (pathname === "/" || pathname === "/de/" || pathname === "/ja/") return [".pie-slice", 4];
  if (pathname.includes("bar-graph") || pathname.includes("balken")) return [".bar-rect", 4];
  if (pathname.includes("line")) return [".line-point", 5];
  if (pathname.includes("word") || pathname.includes("wort")) return [".cloud-word", 5];
  if (pathname.includes("venn")) return [".venn-circle", 2];
  if (pathname.includes("scatter")) return [".dot", 5];
  if (pathname.includes("box")) return [".box-body", 1];
  if (pathname.includes("histogram")) return [".hist-bar", 4];
  return [".bubble", 3];
}

test("every tool page fits a phone and a desktop window", async () => {
  const run = await withBrowser(async ({ origin, page }) => {
    for (const [width, height] of [[375, 812], [1280, 800]]) {
      await page.setViewport(width, height);
      for (const pathname of TOOL_PATHS) {
        await page.goto(`${origin}${pathname}`);
        const info = await page.evaluate(`(() => {
          const vw = document.documentElement.clientWidth;
          const wide = [];
          for (const el of document.body.querySelectorAll("*")) {
            const rect = el.getBoundingClientRect();
            if (rect.width > vw + 1) wide.push((el.id || el.className || el.tagName).toString().slice(0, 40));
            if (wide.length > 6) break;
          }
          const chart = document.querySelector(".tool-chart").getBoundingClientRect();
          const input = document.querySelector(".tool-input").getBoundingClientRect();
          const related = document.querySelector(".related").getBoundingClientRect();
          const controls = [...document.querySelectorAll(".tool button, .tool a.btn, .tool input, .tool select")]
            .filter((el) => !el.hidden && el.getClientRects().length);
          const short = controls.filter((el) => el.getBoundingClientRect().height < 43.5)
            .map((el) => el.id || el.className || el.type || el.tagName);
          const font = (selector) => {
            const node = document.querySelector(selector);
            return node ? parseFloat(getComputedStyle(node).fontSize) : 16;
          };
          return {
            scroll: document.documentElement.scrollWidth,
            vw,
            wide,
            chartTop: chart.top + window.scrollY,
            chartLeft: chart.left,
            chartBottom: chart.bottom,
            inputTop: input.top,
            inputLeft: input.left,
            inputBottom: input.bottom,
            relatedTop: related.top + window.scrollY,
            short,
            bodyFont: font("body"),
            inputFont: font(".tool input, .tool textarea, .tool select"),
            buttonFont: font(".tool button"),
            table: !!document.querySelector("table.results caption"),
            total: !!document.querySelector("table.results .total-row"),
            drawn: document.querySelectorAll(${JSON.stringify(expectDrawn(pathname)[0])}).length,
            minLabel: (() => {
              const svg = document.querySelector("svg.chart-svg");
              if (!svg) return 99;
              const box = svg.viewBox.baseVal;
              const rect = svg.getBoundingClientRect();
              const scale = rect.width / (box.width || rect.width);
              const sizes = [...svg.querySelectorAll("text")]
                .filter((el) => !el.classList.contains("cloud-word") && el.textContent.trim())
                .map((el) => parseFloat(getComputedStyle(el).fontSize) * scale);
              return sizes.length ? Math.min(...sizes) : 99;
            })(),
          };
        })()`);
        assert.ok(info.scroll <= info.vw + 1, `${pathname} ${width} scroll ${info.scroll} wide ${info.wide}`);
        assert.deepEqual(info.wide, [], `${pathname} ${width}`);
        assert.ok(info.chartTop < info.relatedTop, pathname);
        assert.ok(info.table && info.total, pathname);
        assert.ok(info.drawn >= expectDrawn(pathname)[1], `${pathname} drew ${info.drawn}`);
        assert.ok(info.minLabel >= 12, `${pathname} ${width} chart text ${info.minLabel}px`);
        if (width === 375) {
          assert.ok(info.bodyFont >= 16 && info.inputFont >= 16 && info.buttonFont >= 16, pathname);
          assert.deepEqual(info.short, [], `${pathname} short ${info.short}`);
          assert.ok(info.chartTop < 1.5 * height, `${pathname} chart at ${info.chartTop}`);
          assert.ok(info.chartTop >= info.inputTop, pathname);
        } else {
          assert.ok(info.chartLeft > info.inputLeft + 40, pathname);
          assert.ok(info.chartTop < info.inputBottom && info.chartBottom > info.inputTop, pathname);
        }
        assert.deepEqual(page.errors, [], `${pathname} ${page.errors.join(" | ")}`);
      }
    }
    await page.setViewport(1280, 800);
    await page.goto(`${origin}/`);
    await page.evaluate(`document.querySelector("#btn-clear").click()`);
    await page.evaluate(`(() => {
      const area = document.querySelector("#paste-area");
      area.focus();
      area.value = "Food $450\\nRent $1,200\\nFood $50";
      area.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await page.waitFor(`document.querySelectorAll(".pie-slice").length === 2`);
    const merged = await page.evaluate(`document.body.innerText`);
    assert.match(merged, /Merged 2 rows named Food/);
    assert.match(merged, /70\.6%/);
  });
  if (run?.skipped) return;
});
