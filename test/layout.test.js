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
  if (pathname.includes("pareto")) return [".pareto-bar", 4];
  if (pathname.includes("t-chart")) return [".t-mid", 1];
  if (pathname.includes("raci")) return [".raci-flag", 0];
  if (pathname.includes("comparison")) return [".compare-diff", 0];
  if (pathname.includes("gauge")) return [".gauge-needle", 1];
  if (pathname.includes("run-chart")) return [".run-point", 8];
  if (pathname.includes("org-chart")) return [".org-node", 6];
  if (pathname.includes("sipoc")) return [".sipoc-col", 5];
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
            if (el.closest(".chart-scroll, .editor-scroll")) continue;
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
            menu: (() => {
              const shown = (el) => !!(el && el.getClientRects().length);
              const btn = document.querySelector(".menu-button");
              const input = document.querySelector("#tool-input");
              const inputStyle = input ? getComputedStyle(input) : null;
              return {
                label: btn ? btn.getAttribute("aria-label") || "" : "",
                word: btn?.querySelector(".menu-word")?.textContent || "",
                icon: btn?.querySelector(".menu-icon")?.textContent || "",
                menuShown: shown(btn),
                dropdowns: [...document.querySelectorAll(".dropdown-button")].filter(shown).map((el) => el.textContent.trim()),
                inline: [...document.querySelectorAll(".desk-inline a")].filter(shown).map((el) => el.textContent.trim()),
                groups: [...document.querySelectorAll("#site-menu .menu-label")].map((el) => el.textContent),
                overlayHidden: document.querySelector(".menu-overlay")?.hidden ?? true,
                langs: shown(document.querySelector(".site-tools .langs")),
                homeList: !!document.querySelector(".home-links"),
                inputMax: inputStyle ? inputStyle.maxHeight : "none",
                inputOverflow: inputStyle ? inputStyle.overflowY : "visible",
                inputScrolls: input ? input.scrollHeight > input.clientHeight + 2 : false,
              };
            })(),
            minLabel: (() => {
              const svg = document.querySelector("svg.chart-svg");
              if (!svg) return 99;
              const box = svg.viewBox.baseVal;
              const rect = svg.getBoundingClientRect();
              const scale = rect.width / (box.width || rect.width);
              const sizes = [...svg.querySelectorAll("text")]
                .filter((el) => el.textContent.trim())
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
          assert.ok(info.chartTop >= info.inputTop, pathname);
        } else {
          assert.ok(info.chartLeft > info.inputLeft + 40, pathname);
          assert.ok(info.chartTop < info.inputBottom && info.chartBottom > info.inputTop, pathname);
        }
        assert.deepEqual(page.errors, [], `${pathname} ${page.errors.join(" | ")}`);
        const menu = info.menu;
        const lang = pathname.startsWith("/de") ? "de" : pathname.startsWith("/ja") ? "ja" : "en";
        assert.equal(menu.homeList, false, pathname);
        assert.equal(menu.langs, true, pathname);
        assert.equal(menu.overlayHidden, true, pathname);
        assert.equal(menu.inputMax, "none", `${pathname} max-height ${menu.inputMax}`);
        assert.equal(menu.inputScrolls, false, pathname);
        assert.ok(menu.inputOverflow === "visible" || menu.inputOverflow === "clip", `${pathname} ${menu.inputOverflow}`);
        if (width === 375) {
          assert.equal(menu.menuShown, true, pathname);
          assert.match(menu.word, /^(Menu|Menü|メニュー)$/, pathname);
          assert.equal(menu.label, menu.word, pathname);
          assert.equal(menu.icon, "☰", pathname);
          assert.deepEqual(menu.dropdowns, [], pathname);
          assert.deepEqual(menu.inline, [], pathname);
          if (lang === "en") assert.deepEqual(menu.groups, ["Charts", "Stats & Text"]);
          const beforeTop = await page.evaluate(`document.querySelector("main").getBoundingClientRect().top`);
          await page.evaluate(`document.querySelector(".menu-button").click()`);
          const opened = await page.evaluate(`(() => {
            const overlay = document.querySelector(".menu-overlay");
            const links = [...document.querySelectorAll("#site-menu a")].filter((el) => el.getClientRects().length);
            return {
              hidden: overlay.hidden,
              expanded: document.querySelector(".menu-button").getAttribute("aria-expanded"),
              mainTop: document.querySelector("main").getBoundingClientRect().top,
              short: links.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.textContent),
              closeShort: document.querySelector(".menu-close").getBoundingClientRect().height < 43.5,
              scroll: document.documentElement.scrollWidth,
              vw: document.documentElement.clientWidth,
              other: links.some((el) => !el.getAttribute("aria-current")),
              closeText: document.querySelector(".menu-close").textContent,
            };
          })()`);
          assert.equal(opened.hidden, false, pathname);
          assert.equal(opened.expanded, "true", pathname);
          assert.equal(opened.mainTop, beforeTop, pathname);
          assert.equal(opened.other, true, pathname);
          assert.equal(opened.closeShort, false, pathname);
          assert.equal(opened.closeText.includes("×"), true, pathname);
          assert.deepEqual(opened.short, [], `${pathname} ${opened.short}`);
          assert.ok(opened.scroll <= opened.vw + 1, `${pathname} menu scroll ${opened.scroll}`);
          await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
          assert.equal(await page.evaluate(`document.querySelector(".menu-overlay").hidden`), true, pathname);
        } else {
          assert.equal(menu.menuShown, false, pathname);
          if (lang === "en") {
            assert.deepEqual(menu.dropdowns, ["Charts ▾", "Stats & Text ▾"], pathname);
            assert.deepEqual(menu.inline, [], pathname);
          } else if (lang === "de") {
            assert.deepEqual(menu.dropdowns, [], pathname);
            assert.deepEqual(menu.inline, ["Kreisdiagramm", "Balkendiagramm", "Wortwolke"], pathname);
          } else {
            assert.deepEqual(menu.dropdowns, [], pathname);
            assert.equal(menu.inline.length, 4, pathname);
          }
        }
      }
    }
    await page.setViewport(375, 812);
    await page.goto(`${origin}/`);
    const phoneTop = await page.evaluate(`document.querySelector("main").getBoundingClientRect().top`);
    await page.evaluate(`document.querySelector(".menu-button").click()`);
    await page.evaluate(`document.querySelector(".menu-overlay").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
    assert.equal(await page.evaluate(`document.querySelector(".menu-overlay").hidden`), true);
    await page.evaluate(`document.querySelector(".menu-button").click()`);
    await page.evaluate(`document.querySelector(".menu-close").click()`);
    assert.equal(await page.evaluate(`document.querySelector(".menu-overlay").hidden`), true);
    assert.equal(await page.evaluate(`document.querySelector("main").getBoundingClientRect().top`), phoneTop);
    for (const phoneWidth of [375, 320]) {
      await page.setViewport(phoneWidth, 812);
      for (const href of ["/", "/de/", "/ja/", "/scatter-plot-maker/"]) {
        await page.goto(`${origin}${href}`);
        const header = await page.evaluate(`(() => {
          const name = document.querySelector(".site-name");
          const range = document.createRange();
          range.selectNodeContents(name);
          const nameBox = name.getBoundingClientRect();
          const langs = document.querySelector(".langs").getBoundingClientRect();
          const menu = document.querySelector(".menu-button").getBoundingClientRect();
          const wrap = document.querySelector("header.site .wrap");
          const wrapBox = wrap.getBoundingClientRect();
          const padRight = parseFloat(getComputedStyle(wrap).paddingRight);
          return {
            lines: range.getClientRects().length,
            nameAbove: nameBox.bottom <= langs.top + 1,
            langsShown: langs.width > 0 && langs.height > 0,
            menuShown: menu.width > 0 && menu.height > 0,
            sameRow: langs.top < menu.bottom && menu.top < langs.bottom,
            langsLeft: langs.right <= menu.left + 1,
            menuRight: menu.right,
            contentRight: wrapBox.right - padRight,
            scroll: document.documentElement.scrollWidth,
            vw: document.documentElement.clientWidth,
          };
        })()`);
        assert.equal(header.lines, 1, `${href} ${phoneWidth} site name lines`);
        assert.equal(header.nameAbove, true, `${href} ${phoneWidth}`);
        assert.equal(header.langsShown, true, `${href} ${phoneWidth}`);
        assert.equal(header.menuShown, true, `${href} ${phoneWidth}`);
        assert.equal(header.sameRow, true, `${href} ${phoneWidth}`);
        assert.equal(header.langsLeft, true, `${href} ${phoneWidth}`);
        assert.ok(Math.abs(header.menuRight - header.contentRight) <= 1, `${href} ${phoneWidth} menu ${header.menuRight} content ${header.contentRight}`);
        assert.ok(header.scroll <= header.vw + 1, `${href} ${phoneWidth} scroll ${header.scroll}`);
      }
    }
    await page.setViewport(1280, 800);
    await page.goto(`${origin}/`);
    const deskTop = await page.evaluate(`document.querySelector("main").getBoundingClientRect().top`);
    await page.evaluate(`document.querySelector(".dropdown-button").click()`);
    const drop = await page.evaluate(`(() => {
      const panel = document.querySelector(".dropdown-panel");
      const links = [...panel.querySelectorAll("a")].filter((el) => el.getClientRects().length);
      return {
        open: document.querySelector(".dropdown-button").getAttribute("aria-expanded"),
        hidden: panel.hidden,
        mainTop: document.querySelector("main").getBoundingClientRect().top,
        short: links.filter((el) => el.getBoundingClientRect().height < 43.5).length,
        scroll: document.documentElement.scrollWidth,
        vw: document.documentElement.clientWidth,
      };
    })()`);
    assert.equal(drop.open, "true");
    assert.equal(drop.hidden, false);
    assert.equal(drop.mainTop, deskTop);
    assert.equal(drop.short, 0);
    assert.ok(drop.scroll <= drop.vw + 1);
    await page.evaluate(`document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
    assert.equal(await page.evaluate(`document.querySelector(".dropdown-panel").hidden`), true);
    await page.evaluate(`document.querySelectorAll(".dropdown-button")[1].click()`);
    await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
    assert.equal(await page.evaluate(`document.querySelectorAll(".dropdown-panel")[1].hidden`), true);
    await page.setViewport(1024, 800);
    for (const href of ["/", "/de/", "/ja/"]) {
      await page.goto(`${origin}${href}`);
      const row = await page.evaluate(`(() => {
        const name = document.querySelector(".site-name").getBoundingClientRect();
        const langs = document.querySelector(".langs").getBoundingClientRect();
        return {
          aligned: Math.abs(name.top - langs.top) < 24,
          scroll: document.documentElement.scrollWidth,
          vw: document.documentElement.clientWidth,
        };
      })()`);
      assert.equal(row.aligned, true, href);
      assert.ok(row.scroll <= row.vw + 1, href);
    }
    for (const [menuWidth, menuHeight] of [[1024, 800], [1280, 800]]) {
      await page.setViewport(menuWidth, menuHeight);
      for (const href of ["/", "/scatter-plot-maker/"]) {
        await page.goto(`${origin}${href}`);
        const count = await page.evaluate(`document.querySelectorAll(".dropdown-button").length`);
        assert.equal(count, 2, href);
        for (let i = 0; i < count; i++) {
          await page.evaluate(`document.querySelectorAll(".dropdown-button")[${i}].click()`);
          const box = await page.evaluate(`((index) => {
            const panel = document.querySelectorAll(".dropdown-panel")[index];
            const rect = panel.getBoundingClientRect();
            return {
              hidden: panel.hidden,
              left: rect.left,
              right: rect.right,
              scroll: document.documentElement.scrollWidth,
              vw: document.documentElement.clientWidth,
            };
          })(${i})`);
          assert.equal(box.hidden, false, `${href} ${menuWidth} dropdown ${i}`);
          assert.ok(box.left >= -1, `${href} ${menuWidth} dropdown ${i} left ${box.left}`);
          assert.ok(box.right <= box.vw + 1, `${href} ${menuWidth} dropdown ${i} right ${box.right} of ${box.vw}`);
          assert.ok(box.scroll <= box.vw + 1, `${href} ${menuWidth} dropdown ${i} scroll ${box.scroll}`);
          await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
        }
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
