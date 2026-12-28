/**
 * Shared tool page: table, live chart, exports, and the link hash.
 */

import { parseNumber } from "../core/parse-numbers.js";
import { toCsv, slugifyTitle } from "../core/csv.js";
import { encodeHash, encodeHashAuto, decodeHash, MAX_LINK_LENGTH } from "../core/hash.js";
import { t } from "./i18n.js";
import { paletteColor, FONT_STACKS } from "./palettes.js";
import { STOPWORDS } from "../core/wordcloud.js";
import {
  defaultSettings, exampleState, interpretPaste, evaluate, canonicalSnapshot, applySnapshot,
} from "./tools.js";

const SETTINGS_KEY = "chartword.settings.v1";
const NS = "http://www.w3.org/2000/svg";
const FALLBACK = {
  pie: "pie-chart", bar: "bar-graph", line: "line-graph", word: "word-cloud",
  venn: "venn-diagram", scatter: "scatter-plot", box: "box-plot", histogram: "histogram", bubble: "bubble-chart",
};

const ICONS = {
  download: "M12 4v10 M8 10l4 4 4-4 M5 20h14",
  image: "M4 6h16v12H4z M8 14l3-3 2 2 3-3 2 2",
  link: "M10 14l4-4 M8 16l-2 2a4 4 0 0 1-6-6l2-2 M16 8l2-2a4 4 0 0 1 6 6l-2 2",
  print: "M6 9V4h12v5 M6 18h12v-4H6z M6 14h12",
  csv: "M6 3h8l4 4v14H6z M14 3v4h4 M8 12h8 M8 16h6",
  send: "M4 12h14 M13 6l6 6-6 6",
  mail: "M4 6h16v12H4z M4 7l8 6 8-6",
  dot: "M12 12 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0",
  close: "M6 6l12 12 M18 6L6 18",
};

function icon(name) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICONS[name] || ICONS.download);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

function button(id, label, iconName) {
  const node = document.createElement("button");
  node.type = "button";
  node.id = id;
  node.className = "btn";
  node.append(icon(iconName), labelSpan(label));
  return node;
}

function anchor(id, label, iconName) {
  const node = document.createElement("a");
  node.id = id;
  node.className = "btn";
  node.target = "_blank";
  node.rel = "noopener noreferrer";
  node.append(icon(iconName), labelSpan(label));
  return node;
}

function labelSpan(label) {
  const span = document.createElement("span");
  span.className = "btn-label";
  span.textContent = label;
  return span;
}

function fieldLabel(text, control) {
  const label = document.createElement("label");
  label.className = "field";
  const span = document.createElement("span");
  span.textContent = text;
  label.append(span, control);
  return label;
}

function inputEl(attrs) {
  const node = document.createElement("input");
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  if (!node.hasAttribute("autocomplete")) node.setAttribute("autocomplete", "off");
  return node;
}

function textArea() {
  const node = document.createElement("textarea");
  node.setAttribute("autocomplete", "off");
  return node;
}

export function mount() {
  const tool = document.body.dataset.tool;
  const lang = document.body.dataset.lang || "en";
  const locale = document.body.dataset.locale || (lang === "de" ? "de" : "en");
  if (!tool) return;
  const ui = {
    tool, lang, locale,
    input: document.getElementById("tool-input"),
    chart: document.getElementById("tool-chart"),
    actions: document.getElementById("tool-actions"),
    settings: document.getElementById("tool-settings"),
    table: document.getElementById("tool-table"),
    status: document.getElementById("status"),
    state: exampleState(tool, lang),
    timer: 0,
    hydrating: true,
  };
  const saved = readSaved(tool);
  if (saved) ui.state.settings = { ...defaultSettings(tool), ...saved };
  ui.linkWarning = "";
  const rawHash = location.hash.startsWith("#d=") ? location.hash.slice(3) : "";
  let encodedHash = rawHash;
  try { encodedHash = rawHash ? decodeURIComponent(rawHash) : ""; } catch { encodedHash = rawHash; }
  const start = encodedHash ? decodeHash(encodedHash).then((data) => {
    if (!data || data.tool !== tool || data.v !== 1) throw new Error("bad");
    ui.state = applySnapshot(tool, data, locale);
  }).catch(() => {
    ui.linkWarning = t(lang, "badLink");
  }) : Promise.resolve();
  start.then(() => {
    renderInputs(ui);
    renderSettings(ui);
    renderActions(ui);
    renderOutput(ui);
    showLinkWarning(ui);
    ui.hydrating = false;
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) resync(ui);
    });
  });
}

function resync(ui) {
  renderInputs(ui);
  renderSettings(ui);
  renderActions(ui);
  renderOutput(ui);
  showLinkWarning(ui);
}

function readSaved(tool) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return all[tool] || null;
  } catch {
    return null;
  }
}

function writeSaved(ui) {
  if (ui.hydrating) return;
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    all[ui.tool] = ui.state.settings;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(all));
  } catch {
    /* private mode */
  }
}

function renderInputs(ui) {
  const { lang, tool, state } = ui;
  const root = ui.input;
  root.replaceChildren();
  if (tool === "word") renderWordInputs(ui, root);
  else if (tool === "venn") renderVennInputs(ui, root);
  else renderGrid(ui, root);

  const row = document.createElement("div");
  row.className = "btn-row";
  if (tool !== "word" && tool !== "venn") {
    row.append(button("btn-add-row", tool === "pie" ? t(lang, "addSlice") : t(lang, "addRow"), "download"));
  }
  if (tool === "bar" || tool === "line") row.append(button("btn-add-series", t(lang, "addSeries"), "download"));
  if (tool === "box") row.append(button("btn-add-group", t(lang, "addGroup"), "download"));
  row.append(button("btn-clear", t(lang, "clear"), "close"), button("btn-load-example", t(lang, "loadExample"), "download"));
  root.append(row);
}

function renderGrid(ui, root) {
  const { lang } = ui;
  const paste = textArea();
  paste.id = "paste-area";
  paste.rows = 2;
  const pasteLabel = fieldLabel(t(lang, "pasteLabel"), paste);
  const file = inputEl({ id: "file-input", type: "file", accept: ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" });
  const fileLabel = fieldLabel(t(lang, "openFile"), file);
  const note = document.createElement("p");
  note.className = "fine";
  note.textContent = t(lang, "fileNote");
  root.append(pasteLabel, fileLabel, note, buildEditorTable(ui));
  const colors = buildSeriesColors(ui);
  if (colors) root.append(colors);
}

function refreshEditor(ui) {
  const table = buildEditorTable(ui);
  const current = ui.input.querySelector("table.editor");
  if (current) current.replaceWith(table);
  else ui.input.querySelector(".btn-row")?.before(table);
  const colors = buildSeriesColors(ui);
  const old = ui.input.querySelector(".series-colors");
  if (colors) {
    if (old) old.replaceWith(colors);
    else table.after(colors);
  } else if (old) old.remove();
}

function buildEditorTable(ui) {
  const { lang, state, tool } = ui;
  const table = document.createElement("table");
  table.className = "editor";
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  state.headers.forEach((header, index) => {
    const th = document.createElement("th");
    th.scope = "col";
    if (tool === "pie" || tool === "histogram" || tool === "scatter" || tool === "bubble") {
      th.textContent = headerLabel(tool, index, header, lang);
    } else {
      const input = inputEl({ class: "cell header-cell", type: "text", "data-header": String(index) });
      input.value = header;
      th.append(input);
    }
    headRow.append(th);
  });
  if (tool === "pie") {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = t(lang, "color");
    headRow.append(th);
  }
  const removeTh = document.createElement("th");
  removeTh.scope = "col";
  removeTh.textContent = t(lang, "remove");
  headRow.append(removeTh);
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  state.rows.forEach((row, r) => {
    const tr = document.createElement("tr");
    row.forEach((cell, c) => {
      const td = document.createElement("td");
      td.dataset.label = state.headers[c] || "";
      const numeric = isNumericCol(tool, c, state.headers.length);
      const input = inputEl({
        class: numeric ? "cell cell-num" : "cell",
        type: "text",
        "data-row": String(r),
        "data-col": String(c),
        inputmode: numeric ? "decimal" : "text",
      });
      input.value = cell ?? "";
      td.append(input);
      tr.append(td);
    });
    if (tool === "pie") {
      const td = document.createElement("td");
      td.dataset.label = t(lang, "color");
      const color = inputEl({ class: "cell-color", type: "color", "data-row": String(r) });
      color.value = state.rowColors?.[r] || paletteColor(state.settings.palette, r);
      td.append(color);
      tr.append(td);
    }
    const td = document.createElement("td");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-icon btn-remove";
    remove.dataset.row = String(r);
    remove.setAttribute("aria-label", t(lang, "remove"));
    remove.append(icon("close"));
    td.append(remove);
    tr.append(td);
    tbody.append(tr);
  });
  table.append(thead, tbody);
  return table;
}

function buildSeriesColors(ui) {
  const { state, tool } = ui;
  if (tool !== "bar" && tool !== "line" && tool !== "box") return null;
  const colors = document.createElement("div");
  colors.className = "series-colors";
  const count = tool === "box" ? state.headers.length : Math.max(1, state.headers.length - 1);
  for (let i = 0; i < count; i++) {
    const color = inputEl({ class: "series-color", type: "color", "data-series": String(i) });
    color.value = state.seriesColors?.[i] || paletteColor(state.settings.palette, i);
    const name = tool === "box" ? state.headers[i] : state.headers[i + 1];
    colors.append(fieldLabel(name || `${i + 1}`, color));
  }
  return colors;
}

function headerLabel(tool, index, header, lang) {
  if (tool === "pie") return index === 0 ? t(lang, "name") : t(lang, "value");
  if (tool === "histogram") return header || t(lang, "value");
  if (tool === "scatter") return [header || "X", header || "Y", t(lang, "name")][index] || header;
  if (tool === "bubble") return [header || "X", header || "Y", t(lang, "size"), t(lang, "name")][index] || header;
  return header;
}

function isNumericCol(tool, index, width) {
  if (tool === "pie") return index === 1;
  if (tool === "histogram" || tool === "box") return true;
  if (tool === "scatter") return index < 2;
  if (tool === "bubble") return index < 3;
  return index > 0;
}

function renderWordInputs(ui, root) {
  const { lang, state } = ui;
  const modeRow = document.createElement("div");
  modeRow.className = "btn-row";
  const textBtn = button("btn-mode-text", t(lang, "textMode"), "image");
  const listBtn = button("btn-mode-list", t(lang, "listMode"), "csv");
  if (state.mode !== "list") textBtn.setAttribute("aria-pressed", "true");
  else listBtn.setAttribute("aria-pressed", "true");
  modeRow.append(textBtn, listBtn);
  const paste = textArea();
  paste.id = "paste-area";
  paste.rows = 5;
  paste.value = state.mode === "list" ? (state.listText || "") : (state.text || "");
  root.append(modeRow, fieldLabel(state.mode === "list" ? t(lang, "listBox") : t(lang, "wordBox"), paste));
  const file = inputEl({ id: "file-input", type: "file", accept: ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" });
  root.append(fieldLabel(t(lang, "openFile"), file));
}

function renderVennInputs(ui, root) {
  const { lang, state } = ui;
  const paste = textArea();
  paste.id = "paste-area";
  paste.rows = 2;
  root.append(fieldLabel(t(lang, "pasteLabel"), paste));
  const file = inputEl({ id: "file-input", type: "file", accept: ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" });
  root.append(fieldLabel(t(lang, "openFile"), file));
  appendVennSets(ui, root);
}

function appendVennSets(ui, root) {
  const { lang, state } = ui;
  (state.sets || []).forEach((set, index) => {
    const name = inputEl({ class: "set-name", type: "text", "data-set": String(index) });
    name.value = set.name || "";
    const area = textArea();
    area.className = "set-items";
    area.dataset.set = String(index);
    area.rows = 3;
    area.value = set.text || "";
    const block = document.createElement("div");
    block.className = "set-block";
    block.append(fieldLabel(t(lang, "setName"), name), fieldLabel(t(lang, "items"), area));
    root.append(block);
  });
  if ((state.sets || []).length < 3) root.append(button("btn-add-set", t(lang, "addGroup"), "download"));
}

function refreshVennInputs(ui) {
  const root = ui.input;
  const btnRow = root.querySelector(".btn-row");
  root.querySelectorAll(".set-block").forEach((node) => node.remove());
  root.querySelector("#btn-add-set")?.remove();
  const holder = document.createElement("div");
  appendVennSets(ui, holder);
  while (holder.firstChild) {
    if (btnRow) btnRow.before(holder.firstChild);
    else root.append(holder.firstChild);
  }
}

function renderSettings(ui) {
  const { lang, state, tool } = ui;
  const root = ui.settings;
  root.replaceChildren();
  const title = inputEl({ id: "chart-title", type: "text" });
  title.value = state.title || "";
  const subtitle = inputEl({ id: "chart-subtitle", type: "text" });
  subtitle.value = state.subtitle || "";
  root.append(fieldLabel(t(lang, "title"), title), fieldLabel(t(lang, "subtitle"), subtitle));
  root.append(selectField("set-palette", t(lang, "palette"), [
    ["soft", t(lang, "soft")], ["muted", t(lang, "muted")], ["contrast", t(lang, "contrast")],
  ], state.settings.palette));
  root.append(selectField("set-font", t(lang, "font"), [
    ["sans", t(lang, "sans")], ["serif", t(lang, "serif")], ["mono", t(lang, "mono")],
  ], state.settings.font));
  root.append(selectField("set-background", t(lang, "background"), [
    ["white", t(lang, "white")], ["transparent", t(lang, "transparentOpt")],
  ], state.settings.background));

  if (tool === "pie") {
    root.append(rangeField("set-hole", t(lang, "donut"), 0, 80, state.settings.hole));
    root.append(checkField("chk-show-name", t(lang, "labelName"), state.settings.showName));
    root.append(checkField("chk-show-value", t(lang, "labelValue"), state.settings.showValue));
    root.append(checkField("chk-show-percent", t(lang, "labelPercent"), state.settings.showPercent));
    root.append(selectField("set-decimals", t(lang, "decimals"), [["0", "0"], ["1", "1"], ["2", "2"]], String(state.settings.decimals)));
    root.append(checkField("chk-exact", t(lang, "exact100"), state.settings.exact100));
    root.append(selectField("set-sort", t(lang, "sort"), [["entered", t(lang, "sortEntered")], ["largest", t(lang, "sortLargest")]], state.settings.sort));
    root.append(selectField("set-legend", t(lang, "legend"), [["right", t(lang, "legendRight")], ["bottom", t(lang, "legendBottom")], ["none", t(lang, "legendNone")]], state.settings.legend));
    root.append(rangeField("set-start", t(lang, "startAngle"), 0, 360, state.settings.start));
    root.append(checkField("chk-other", t(lang, "otherSwitch"), state.settings.otherOn));
    root.append(numberField("set-other", t(lang, "otherPct"), state.settings.otherPct));
  }
  if (tool === "bar") {
    root.append(selectField("set-orientation", t(lang, "orientation"), [["vertical", t(lang, "vertical")], ["horizontal", t(lang, "horizontal")]], state.settings.orientation));
    root.append(selectField("set-mode", t(lang, "barMode"), [["side", t(lang, "sideBySide")], ["stacked", t(lang, "stacked")]], state.settings.mode));
    root.append(checkField("chk-values", t(lang, "showValues"), state.settings.showValues));
    root.append(textField("set-axis-x", t(lang, "axisX"), state.settings.axisX));
    root.append(textField("set-axis-y", t(lang, "axisY"), state.settings.axisY));
    root.append(checkField("chk-grid", t(lang, "gridlines"), state.settings.grid));
  }
  if (tool === "line" || tool === "scatter" || tool === "bubble") {
    if (tool === "line") root.append(checkField("chk-points", t(lang, "showPoints"), state.settings.showPoints));
    if (tool === "scatter") root.append(checkField("chk-trend", t(lang, "trend"), state.settings.trend));
    if (tool === "bubble") {
      root.append(checkField("chk-names", t(lang, "showNames"), state.settings.showNames));
      root.append(numberField("set-radius", t(lang, "maxRadius"), state.settings.maxRadius));
    }
    root.append(textField("set-axis-x", t(lang, "axisX"), state.settings.axisX || ""));
    root.append(textField("set-axis-y", t(lang, "axisY"), state.settings.axisY || ""));
    root.append(selectField("set-ystart", t(lang, "yStart"), [["0", t(lang, "yZero")], ["auto", t(lang, "yAuto")]], state.settings.yStart));
    root.append(checkField("chk-grid", t(lang, "gridlines"), state.settings.grid));
  }
  if (tool === "word") {
    root.append(checkField("chk-ignore", t(lang, "ignoreCommon"), state.settings.ignoreCommon));
    const area = textArea();
    area.id = "stop-list";
    area.rows = 3;
    area.value = state.settings.stopText || (STOPWORDS[lang] || STOPWORDS.en).join("\n");
    root.append(fieldLabel(t(lang, "editList"), area));
    root.append(numberField("set-min-length", t(lang, "minLength"), state.settings.minLength));
    root.append(numberField("set-max-words", t(lang, "maxWords"), state.settings.maxWords));
    root.append(checkField("chk-lower", t(lang, "lowercase"), state.settings.lowercase));
    root.append(selectField("set-layout", t(lang, "cloudLayout"), [["h", t(lang, "horizontalOnly")], ["hv", t(lang, "horizontalVertical")]], state.settings.vertical ? "hv" : "h"));
  }
  if (tool === "venn") {
    root.append(selectField("set-venn-mode", t(lang, "itemsMode"), [["items", t(lang, "itemsMode")], ["counts", t(lang, "countsMode")]], state.settings.vennMode));
    root.append(checkField("chk-case", t(lang, "caseFold"), state.settings.caseFold));
    if (state.settings.vennMode === "counts") renderCountFields(ui, root);
  }
  if (tool === "box") {
    root.append(selectField("set-method", t(lang, "methodLabel"), [["excluded", t(lang, "methodExcluded")], ["included", t(lang, "methodIncluded")]], state.settings.method));
    root.append(checkField("chk-mean", t(lang, "showMean"), state.settings.showMean));
    root.append(checkField("chk-outliers", t(lang, "showOutliers"), state.settings.showOutliers));
    root.append(selectField("set-orientation", t(lang, "orientation"), [["vertical", t(lang, "vertical")], ["horizontal", t(lang, "horizontal")]], state.settings.orientation));
    const note = document.getElementById("method-note");
    if (note) note.textContent = state.settings.method === "included" ? t(lang, "methodIncludedSentence") : t(lang, "methodExcludedSentence");
  }
  if (tool === "histogram") {
    root.append(textField("set-bin-width", t(lang, "binWidth"), state.settings.binWidth));
    root.append(textField("set-bin-start", t(lang, "binStart"), state.settings.start));
    root.append(selectField("set-show", t(lang, "showAs"), [["counts", t(lang, "showCounts")], ["percents", t(lang, "showPercents")]], state.settings.show));
  }
  root.append(button("btn-reset", t(lang, "reset"), "close"));
}

function renderCountFields(ui, root) {
  const keys = (ui.state.sets || []).length >= 3
    ? ["onlyA", "onlyB", "onlyC", "onlyAB", "onlyAC", "onlyBC", "all"]
    : ["onlyA", "onlyB", "both"];
  for (const key of keys) {
    root.append(textField(`count-${key}`, key, ui.state.counts?.[key] || ""));
  }
}

function selectField(id, label, options, value) {
  const select = document.createElement("select");
  select.id = id;
  for (const [val, text] of options) {
    const option = document.createElement("option");
    option.value = val;
    option.textContent = text;
    if (String(val) === String(value)) option.selected = true;
    select.append(option);
  }
  return fieldLabel(label, select);
}

function checkField(id, label, checked) {
  const input = inputEl({ id, type: "checkbox" });
  input.checked = !!checked;
  const wrap = document.createElement("label");
  wrap.className = "check";
  const span = document.createElement("span");
  span.textContent = label;
  wrap.append(input, span);
  return wrap;
}

function rangeField(id, label, min, max, value) {
  const input = inputEl({ id, type: "range", min: String(min), max: String(max) });
  input.value = String(value ?? min);
  return fieldLabel(label, input);
}

function numberField(id, label, value) {
  const input = inputEl({ id, type: "number", step: "any" });
  input.value = value == null ? "" : String(value);
  return fieldLabel(label, input);
}

function textField(id, label, value) {
  const input = inputEl({ id, type: "text" });
  input.value = value == null ? "" : String(value);
  return fieldLabel(label, input);
}

function renderActions(ui) {
  const { lang } = ui;
  const root = ui.actions;
  root.replaceChildren();
  const take = document.createElement("section");
  take.dataset.group = "take";
  const takeH = document.createElement("h2");
  takeH.textContent = t(lang, "take");
  const row = document.createElement("div");
  row.className = "btn-row";
  row.append(
    button("btn-download-png", t(lang, "downloadPng"), "download"),
    button("btn-download-svg", t(lang, "downloadSvg"), "image"),
    button("btn-copy-image", t(lang, "copyImage"), "image"),
    button("btn-copy-link", t(lang, "copyLink"), "link"),
    button("btn-print", t(lang, "print"), "print"),
    button("btn-download-csv", t(lang, "downloadCsv"), "csv"),
    button("btn-send-result", t(lang, "sendResult"), "send"),
  );
  const trans = checkField("chk-transparent", t(lang, "transparent"), ui.state.settings.background === "transparent");
  take.append(takeH, row, trans);
  const send = take.querySelector("#btn-send-result");
  send.hidden = typeof navigator.share !== "function";

  const share = document.createElement("section");
  share.dataset.group = "share";
  const shareH = document.createElement("h2");
  shareH.textContent = t(lang, "share");
  const shareRow = document.createElement("div");
  shareRow.className = "btn-row";
  shareRow.append(
    anchor("btn-share-email", t(lang, "emailTool"), "mail"),
    anchor("btn-share-reddit", t(lang, "postReddit"), "dot"),
    anchor("btn-share-x", t(lang, "postX"), "close"),
    button("btn-copy-tool-link", t(lang, "copyToolLink"), "link"),
  );
  share.append(shareH, shareRow);
  root.append(take, share);
  bindActions(ui);
}

function bindActions(ui) {
  const root = ui.actions;
  root.querySelector("#btn-download-png").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-download-png"), async () => {
    const png = await chartPng(ui, transparentOn());
    downloadBlob(png, `${fileBase(ui)}.png`);
    setStatus(ui, t(ui.lang, "pngDone"));
  }));
  root.querySelector("#btn-download-svg").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-download-svg"), async () => {
    const svg = svgMarkup(ui, transparentOn());
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${fileBase(ui)}.svg`);
    setStatus(ui, t(ui.lang, "svgDone"));
  }));
  root.querySelector("#btn-copy-image").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-copy-image"), async () => {
    try {
      const png = await chartPng(ui, transparentOn());
      if (!navigator.clipboard || typeof ClipboardItem === "undefined" || !navigator.clipboard.write) {
        throw new Error("unsupported");
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setStatus(ui, t(ui.lang, "imageCopied"));
    } catch {
      setStatus(ui, t(ui.lang, "copyFail"));
    }
  }));
  root.querySelector("#btn-copy-link").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-copy-link"), async () => {
    const url = await dataUrl(ui);
    if (!url) {
      setStatus(ui, t(ui.lang, "tooBig"));
      return;
    }
    await navigator.clipboard.writeText(url);
    history.replaceState(null, "", `#d=${url.split("#d=")[1]}`);
    setStatus(ui, t(ui.lang, "linkCopied"));
  }));
  root.querySelector("#btn-print").addEventListener("click", () => window.print());
  root.querySelector("#btn-download-csv").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-download-csv"), async () => {
    const view = evaluate(ui.tool, ui.state, ui.locale, ui.lang);
    downloadBlob(new Blob([toCsv(view.csv || [])], { type: "text/csv;charset=utf-8" }), `${fileBase(ui)}.csv`);
    setStatus(ui, t(ui.lang, "csvDone"));
  }));
  root.querySelector("#btn-send-result").addEventListener("click", () => runBusy(ui, root.querySelector("#btn-send-result"), async () => {
    const url = await dataUrl(ui);
    const payload = { title: ui.state.title || document.title, text: ui.lastSummary || ui.state.title || "", url: url || toolUrl() };
    try {
      const png = await chartPng(ui, transparentOn());
      const file = new File([png], `${fileBase(ui)}.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) payload.files = [file];
    } catch {
      /* share the link alone */
    }
    await navigator.share(payload);
  }));
  root.querySelector("#btn-copy-tool-link").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(toolUrl());
      setStatus(ui, t(ui.lang, "toolCopied"));
    } catch {
      setStatus(ui, t(ui.lang, "copyFail"));
    }
  });
  root.querySelector("#chk-transparent").addEventListener("change", (event) => {
    ui.state.settings.background = event.target.checked ? "transparent" : "white";
    const select = document.getElementById("set-background");
    if (select) select.value = ui.state.settings.background;
    writeSaved(ui);
    renderOutput(ui);
  });
  ui.input.addEventListener("click", (event) => onInputClick(ui, event));
  ui.input.addEventListener("input", (event) => onInput(ui, event));
  ui.input.addEventListener("change", (event) => {
    const target = event.target;
    if (!target || !target.isConnected) return;
    if (target.id === "paste-area" || target.id === "word-text") return;
    if (target.id === "file-input") onFile(ui, target);
    else { readDom(ui); schedule(ui); }
  });
  ui.input.addEventListener("paste", (event) => {
    const text = event.clipboardData?.getData("text") || "";
    if (!text || event.target?.id === "paste-area" || event.target?.id === "word-text") return;
    if (text.includes("\n") || text.includes("\t")) {
      event.preventDefault();
      applyText(ui, text);
    }
  });
  ui.settings.addEventListener("input", () => { readDom(ui); readSettings(ui); writeSaved(ui); schedule(ui); });
  ui.settings.addEventListener("change", () => { readDom(ui); readSettings(ui); writeSaved(ui); schedule(ui); });
  ui.settings.addEventListener("click", (event) => {
    if (event.target.closest("#btn-reset")) {
      resetSettings(ui);
    }
  });
}

function onInputClick(ui, event) {
  const remove = event.target.closest(".btn-remove");
  if (remove) {
    const index = Number(remove.dataset.row);
    if (ui.state.rows.length > 1) ui.state.rows.splice(index, 1);
    else ui.state.rows = [ui.state.rows[0].map(() => "")];
    renderInputs(ui);
    renderOutput(ui);
    return;
  }
  if (event.target.closest("#btn-add-row")) {
    const width = ui.state.headers.length;
    ui.state.rows.push(Array.from({ length: width }, () => ""));
    ui.state.rowColors.push(null);
    renderInputs(ui);
    renderOutput(ui);
    return;
  }
  if (event.target.closest("#btn-add-series") || event.target.closest("#btn-add-group")) {
    if (ui.tool === "box") {
      if (ui.state.headers.length >= 20) return;
      ui.state.headers.push(`Group ${ui.state.headers.length + 1}`);
      ui.state.rows.forEach((row) => row.push(""));
    } else if (ui.state.headers.length < 6) {
      ui.state.headers.push(`Series ${ui.state.headers.length}`);
      ui.state.rows.forEach((row) => row.push(""));
    }
    renderInputs(ui);
    renderOutput(ui);
    return;
  }
  if (event.target.closest("#btn-add-set")) {
    if ((ui.state.sets || []).length >= 3) return;
    ui.state.sets.push({ name: "Set C", text: "" });
    renderInputs(ui);
    renderSettings(ui);
    renderOutput(ui);
    return;
  }
  if (event.target.closest("#btn-clear")) {
    clearData(ui);
    return;
  }
  if (event.target.closest("#btn-load-example")) {
    const settings = ui.state.settings;
    ui.state = exampleState(ui.tool, ui.lang);
    ui.state.settings = settings;
    renderInputs(ui);
    renderSettings(ui);
    renderOutput(ui);
    return;
  }
  if (event.target.closest("#btn-mode-text")) {
    ui.state.mode = "text";
    renderInputs(ui);
    renderOutput(ui);
  }
  if (event.target.closest("#btn-mode-list")) {
    ui.state.mode = "list";
    renderInputs(ui);
    renderOutput(ui);
  }
}

function clearData(ui) {
  if (ui.tool === "word") {
    ui.state.text = "";
    ui.state.listText = "";
  } else if (ui.tool === "venn") {
    ui.state.sets = (ui.state.sets || []).map((set) => ({ ...set, text: "" }));
  } else {
    ui.state.rows = [ui.state.headers.map(() => "")];
    ui.state.rowColors = [null];
  }
  ui.state.skippedEmpty = 0;
  ui.state.usedHeader = false;
  ui.state.cleaned = false;
  renderInputs(ui);
  renderOutput(ui);
}

function resetSettings(ui) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    delete all[ui.tool];
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
  const next = defaultSettings(ui.tool);
  ui.state.settings = next;
  renderSettings(ui);
  renderOutput(ui);
}

function applyText(ui, text) {
  const name = "";
  void name;
  if (ui.tool === "word") {
    if (ui.state.mode === "list") ui.state.listText = text;
    else ui.state.text = text;
    const area = document.getElementById("paste-area");
    if (area) area.value = text;
    renderOutput(ui);
    return;
  }
  const area = document.getElementById("paste-area");
  const keepArea = !!(area && area.isConnected && document.activeElement === area);
  const parsed = interpretPaste(ui.tool, text, ui.locale, ui.state);
  Object.assign(ui.state, parsed);
  if (!ui.state.rows?.length && ui.tool !== "venn") ui.state.rows = [["", ""]];
  if (keepArea) {
    if (ui.tool === "venn") refreshVennInputs(ui);
    else refreshEditor(ui);
  } else {
    renderInputs(ui);
    const fresh = document.getElementById("paste-area");
    if (fresh && ui.tool !== "word") fresh.value = text;
  }
  renderOutput(ui);
}

function onFile(ui, input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    setStatus(ui, t(ui.lang, "excelFile"));
    return;
  }
  const reader = new FileReader();
  reader.onload = () => applyText(ui, String(reader.result || ""));
  reader.readAsText(file);
}

function onInput(ui, event) {
  const target = event.target;
  if (target?.id === "paste-area" && ui.tool !== "word") {
    applyText(ui, target.value);
    return;
  }
  readDom(ui);
  schedule(ui);
}

function readDom(ui) {
  const title = document.getElementById("chart-title");
  if (title) ui.state.title = title.value;
  const subtitle = document.getElementById("chart-subtitle");
  if (subtitle) ui.state.subtitle = subtitle.value;
  if (ui.tool === "word") {
    const area = document.getElementById("paste-area");
    if (!area) return;
    if (ui.state.mode === "list") ui.state.listText = area.value;
    else ui.state.text = area.value;
    return;
  }
  if (ui.tool === "venn") {
    ui.input.querySelectorAll(".set-name").forEach((node) => {
      const index = Number(node.dataset.set);
      if (ui.state.sets[index]) ui.state.sets[index].name = node.value;
    });
    ui.input.querySelectorAll(".set-items").forEach((node) => {
      const index = Number(node.dataset.set);
      if (ui.state.sets[index]) ui.state.sets[index].text = node.value;
    });
    const area = document.getElementById("paste-area");
    if (area && area.value.trim() && document.activeElement === area) {
      const parsed = interpretPaste("venn", area.value, ui.locale, ui.state);
      if (parsed.sets) ui.state.sets = parsed.sets;
    }
    return;
  }
  ui.input.querySelectorAll(".header-cell").forEach((node) => {
    ui.state.headers[Number(node.dataset.header)] = node.value;
  });
  ui.input.querySelectorAll("input.cell[data-row]").forEach((node) => {
    const r = Number(node.dataset.row);
    const c = Number(node.dataset.col);
    if (!ui.state.rows[r]) return;
    ui.state.rows[r][c] = node.value;
  });
  ui.input.querySelectorAll(".cell-color").forEach((node) => {
    const r = Number(node.dataset.row);
    if (!ui.state.rowColors) ui.state.rowColors = [];
    ui.state.rowColors[r] = node.value;
  });
  ui.input.querySelectorAll(".series-color").forEach((node) => {
    const index = Number(node.dataset.series);
    if (!ui.state.seriesColors) ui.state.seriesColors = [];
    ui.state.seriesColors[index] = node.value;
  });
}

function readSettings(ui) {
  const s = ui.state.settings;
  const val = (id) => document.getElementById(id);
  if (val("set-palette")) s.palette = val("set-palette").value;
  if (val("set-font")) s.font = val("set-font").value;
  if (val("set-background")) {
    s.background = val("set-background").value;
    const check = document.getElementById("chk-transparent");
    if (check) check.checked = s.background === "transparent";
  }
  if (val("set-hole")) s.hole = Number(val("set-hole").value);
  if (val("chk-show-name")) s.showName = val("chk-show-name").checked;
  if (val("chk-show-value")) s.showValue = val("chk-show-value").checked;
  if (val("chk-show-percent")) s.showPercent = val("chk-show-percent").checked;
  if (val("set-decimals")) s.decimals = Number(val("set-decimals").value);
  if (val("chk-exact")) s.exact100 = val("chk-exact").checked;
  if (val("set-sort")) s.sort = val("set-sort").value;
  if (val("set-legend")) s.legend = val("set-legend").value;
  if (val("set-start")) s.start = Number(val("set-start").value);
  if (val("chk-other")) s.otherOn = val("chk-other").checked;
  if (val("set-other")) s.otherPct = Number(val("set-other").value);
  if (val("set-orientation")) s.orientation = val("set-orientation").value;
  if (val("set-mode")) s.mode = val("set-mode").value;
  if (val("chk-values")) s.showValues = val("chk-values").checked;
  if (val("set-axis-x")) s.axisX = val("set-axis-x").value;
  if (val("set-axis-y")) s.axisY = val("set-axis-y").value;
  if (val("chk-grid")) s.grid = val("chk-grid").checked;
  if (val("chk-points")) s.showPoints = val("chk-points").checked;
  if (val("set-ystart")) s.yStart = val("set-ystart").value;
  if (val("chk-trend")) s.trend = val("chk-trend").checked;
  if (val("chk-names")) s.showNames = val("chk-names").checked;
  if (val("set-radius")) s.maxRadius = Number(val("set-radius").value);
  if (val("chk-ignore")) s.ignoreCommon = val("chk-ignore").checked;
  if (val("stop-list")) s.stopText = val("stop-list").value;
  if (val("set-min-length")) s.minLength = Number(val("set-min-length").value);
  if (val("set-max-words")) s.maxWords = Number(val("set-max-words").value);
  if (val("chk-lower")) s.lowercase = val("chk-lower").checked;
  if (val("set-layout")) s.vertical = val("set-layout").value === "hv";
  if (val("set-venn-mode")) {
    const next = val("set-venn-mode").value;
    if (next !== s.vennMode) {
      s.vennMode = next;
      renderSettings(ui);
    }
  }
  if (val("chk-case")) s.caseFold = val("chk-case").checked;
  if (val("set-method")) s.method = val("set-method").value;
  if (val("chk-mean")) s.showMean = val("chk-mean").checked;
  if (val("chk-outliers")) s.showOutliers = val("chk-outliers").checked;
  if (val("set-bin-width")) s.binWidth = val("set-bin-width").value;
  if (val("set-bin-start")) s.start = val("set-bin-start").value;
  if (val("set-show")) s.show = val("set-show").value;
  ui.settings.querySelectorAll("input[id^='count-']").forEach((node) => {
    const key = node.id.replace("count-", "");
    ui.state.counts[key] = node.value;
  });
  const note = document.getElementById("method-note");
  if (note && ui.tool === "box") {
    note.textContent = s.method === "included" ? t(ui.lang, "methodIncludedSentence") : t(ui.lang, "methodExcludedSentence");
  }
}

function schedule(ui) {
  clearTimeout(ui.timer);
  ui.timer = setTimeout(() => renderOutput(ui), 80);
}

function renderOutput(ui) {
  const view = evaluate(ui.tool, ui.state, ui.locale, ui.lang);
  ui.lastView = view;
  const canvas = document.createElement("div");
  canvas.id = "chart-canvas";
  const noticeText = skippedLead(view.errors, ui.lang);
  const notice = document.createElement("p");
  notice.className = "chart-notice";
  if (noticeText) notice.textContent = noticeText;
  else notice.hidden = true;
  ui.chart.replaceChildren(notice, canvas);
  const cssWidth = canvas.clientWidth || ui.chart.clientWidth || 0;
  if (cssWidth > 0) canvas.dataset.cssWidth = String(cssWidth);
  const drawn = view.draw(canvas);
  if (typeof view.syncSummary === "function") {
    let info = drawn;
    if (ui.tool === "word") {
      const exported = exportSvgNode(ui);
      const count = exported ? exported.querySelectorAll(".cloud-word").length : drawn?.shown;
      info = { ...drawn, shown: count };
    }
    view.syncSummary(info);
  }
  ui.lastSummary = view.summary;
  const extra = view.afterDraw ? view.afterDraw(drawn) : [];
  const notes = document.createElement("div");
  notes.className = "notes";
  for (const line of [...view.notes, ...extra]) {
    const p = document.createElement("p");
    p.className = "note";
    p.textContent = line;
    notes.append(p);
  }
  if (view.empty) {
    const empty = document.createElement("p");
    empty.className = "empty-panel";
    empty.textContent = view.errors[0] || t(ui.lang, "fixChart");
    ui.chart.append(empty);
  }
  ui.chart.append(notes);
  const errors = document.getElementById("errors");
  if (errors) {
    errors.replaceChildren();
    if (noticeText) {
      const p = document.createElement("p");
      p.className = "error";
      p.textContent = noticeText;
      errors.append(p);
    }
  }
  markBad(ui);
  renderTable(ui, view);
  refreshShare(ui);
  const linkBtn = document.getElementById("btn-copy-link");
  if (linkBtn) {
    const snap = canonicalSnapshot(ui.tool, ui.state, ui.locale);
    const url = `${location.origin}${location.pathname}#d=${encodeHash(snap)}`;
    linkBtn.disabled = url.length > MAX_LINK_LENGTH;
    if (url.length > MAX_LINK_LENGTH) setStatus(ui, t(ui.lang, "tooBig"));
  }
  showLinkWarning(ui);
}

function showLinkWarning(ui) {
  if (!ui.linkWarning) return;
  setStatus(ui, ui.linkWarning);
  const errors = document.getElementById("errors");
  if (!errors || document.getElementById("link-note")) return;
  const note = document.createElement("p");
  note.id = "link-note";
  note.className = "error";
  note.textContent = ui.linkWarning;
  errors.prepend(note);
}

function skippedLead(errors, lang) {
  if (!errors || !errors.length) return "";
  const lead = errors.length === 1 ? t(lang, "skippedLeadOne") : t(lang, "skippedLead", { n: errors.length });
  return `${lead} ${errors.join(" ")}`;
}

function markBad(ui) {
  if (ui.tool === "word" || ui.tool === "venn") return;
  ui.input.querySelectorAll("input.cell-num").forEach((node) => {
    const raw = node.value.trim();
    if (!raw) {
      node.classList.toggle("bad", ui.tool === "pie" && node.closest("tr")?.querySelector("input.cell")?.value?.trim());
      return;
    }
    const parsed = parseNumber(raw, ui.locale);
    const negativePie = ui.tool === "pie" && parsed.ok && parsed.value < 0;
    node.classList.toggle("bad", !parsed.ok || negativePie);
  });
  ui.input.querySelectorAll("table.editor tbody tr").forEach((row) => {
    row.classList.toggle("bad-row", !!row.querySelector("input.bad"));
  });
}

function renderTable(ui, view) {
  const host = ui.table;
  host.replaceChildren();
  if (!view.table) return;
  const table = document.createElement("table");
  table.className = "results";
  const caption = document.createElement("caption");
  caption.textContent = view.table.caption;
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  for (const header of view.table.headers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = header;
    hr.append(th);
  }
  thead.append(hr);
  const tbody = document.createElement("tbody");
  for (const row of view.table.rows) {
    const tr = document.createElement("tr");
    row.forEach((cell, index) => {
      const td = document.createElement("td");
      td.dataset.label = view.table.headers[index] || "";
      td.textContent = cell == null ? "" : String(cell);
      tr.append(td);
    });
    tbody.append(tr);
  }
  const tfoot = document.createElement("tfoot");
  if (view.table.total) {
    const tr = document.createElement("tr");
    tr.className = "total-row";
    view.table.total.forEach((cell, index) => {
      const node = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) node.scope = "row";
      node.dataset.label = view.table.headers[index] || "";
      node.textContent = cell == null ? "" : String(cell);
      tr.append(node);
    });
    tfoot.append(tr);
  }
  table.append(caption, thead, tbody, tfoot);
  const summary = document.createElement("p");
  summary.className = "summary";
  summary.textContent = view.summary || "";
  host.append(table, summary);
  if (view.lists) {
    for (const list of view.lists) {
      const details = document.createElement("details");
      const summaryEl = document.createElement("summary");
      summaryEl.textContent = `${list.title} (${list.items.length})`;
      details.append(summaryEl);
      const ul = document.createElement("ul");
      for (const item of list.items) {
        const li = document.createElement("li");
        li.textContent = item;
        ul.append(li);
      }
      details.append(ul);
      host.append(details);
    }
  }
}

function pageToolTitle() {
  return document.querySelector("h1")?.textContent?.trim() || document.title;
}

function refreshShare(ui) {
  const url = toolUrl();
  const title = pageToolTitle();
  const email = document.getElementById("btn-share-email");
  const reddit = document.getElementById("btn-share-reddit");
  const ex = document.getElementById("btn-share-x");
  if (email) email.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${title}\n${url}`)}`;
  if (reddit) reddit.href = `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
  if (ex) ex.href = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
}

function toolUrl() {
  return location.origin + location.pathname;
}

async function dataUrl(ui) {
  const snap = canonicalSnapshot(ui.tool, ui.state, ui.locale);
  let payload = encodeHash(snap);
  let url = `${toolUrl()}#d=${payload}`;
  if (url.length > MAX_LINK_LENGTH) {
    payload = await encodeHashAuto(snap);
    url = `${toolUrl()}#d=${payload}`;
  }
  if (url.length > MAX_LINK_LENGTH) return "";
  return url;
}

function fileBase(ui) {
  return slugifyTitle(ui.state.title, FALLBACK[ui.tool] || "chart");
}

function transparentOn() {
  const node = document.getElementById("chk-transparent");
  return !!(node && node.checked);
}

function setStatus(ui, message) {
  if (ui.status) ui.status.textContent = message;
}

async function runBusy(ui, buttonNode, work) {
  const span = buttonNode.querySelector(".btn-label");
  const prev = span ? span.textContent : buttonNode.textContent;
  buttonNode.disabled = true;
  if (span) span.textContent = t(ui.lang, "preparing");
  try {
    await work();
  } finally {
    buttonNode.disabled = false;
    if (span) span.textContent = prev;
  }
}

function downloadBlob(blob, filename) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function liveSvg() {
  return document.querySelector("#tool-chart svg.chart-svg");
}

const WIDE_EXPORT_TOOLS = new Set(["pie", "line", "bubble"]);
// 1280 desktop chart: clientWidth is 661, which sets the font scale. The painted box is the unrounded content width.
const DESKTOP_CHART_WIDTH = "661";
const DESKTOP_CHART_BOX = "661.421875";

function exportSvgNode(ui) {
  if (!ui.lastView || typeof ui.lastView.draw !== "function") return liveSvg()?.cloneNode(true) || null;
  const wide = WIDE_EXPORT_TOOLS.has(ui.tool);
  const cssWidth = wide ? "1200" : DESKTOP_CHART_WIDTH;
  const box = wide ? "1200" : DESKTOP_CHART_BOX;
  const host = document.createElement("div");
  host.dataset.export = "1";
  host.dataset.cssWidth = cssWidth;
  host.style.cssText = `position:absolute;left:0;top:0;width:${box}px;opacity:0;pointer-events:none`;
  document.body.append(host);
  try {
    ui.lastView.draw(host);
    const svg = host.querySelector("svg.chart-svg");
    if (svg) return svg.cloneNode(true);
    return liveSvg()?.cloneNode(true) || null;
  } finally {
    host.remove();
  }
}

function svgMarkup(ui, transparent) {
  const clone = exportSvgNode(ui);
  if (!clone) return "";
  clone.querySelectorAll(".chart-bg").forEach((node) => node.remove());
  if (!transparent) {
    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("class", "chart-bg");
    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", "100%");
    rect.setAttribute("height", "100%");
    rect.setAttribute("fill", "#ffffff");
    const title = clone.querySelector("title");
    if (title) title.after(rect);
    else clone.prepend(rect);
  }
  clone.setAttribute("xmlns", NS);
  if (!clone.querySelector("title")) {
    const title = document.createElementNS(NS, "title");
    title.textContent = ui.state.title || "Chart";
    clone.prepend(title);
  } else {
    clone.querySelector("title").textContent = ui.state.title || "Chart";
  }
  return new XMLSerializer().serializeToString(clone);
}

async function chartPng(ui, transparent) {
  const xml = svgMarkup(ui, transparent);
  const parsed = new DOMParser().parseFromString(xml, "image/svg+xml");
  const root = parsed.documentElement;
  const w = Number(root.getAttribute("width")) || 800;
  const h = Number(root.getAttribute("height")) || 500;
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("png"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext("2d");
    if (!transparent) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("png");
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}

void FONT_STACKS;
