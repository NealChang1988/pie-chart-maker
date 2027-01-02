/**
 * Batch 1 tool pages: live table, preview, exports, and local save.
 * Typing updates state in place so inputs keep keyboard focus.
 */

import { slugifyTitle } from "../core/csv.js";
import { swapColumns } from "../core/tchart.js";
import { transposeComparison, moveIndex } from "../core/comparison.js";
import { SIPOC_COLUMNS } from "../core/sipoc.js";
import { paletteColor } from "./palettes.js";
import { batch1Defaults, batch1Example, emptyBatch1 } from "./batch1-examples.js";
import { evaluateBatch1, pasteBatch1, rescaleGaugeBands } from "./batch1-eval.js";

const SETTINGS_KEY = "chartword.settings.v1";
const DATA_KEY = "chartword.data.v1";
const SAVE_KEY = "chartword.saveData.v1";
const PASTE_LIMIT = 200 * 1024;
const NS = "http://www.w3.org/2000/svg";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function button(id, label) {
  const node = document.createElement("button");
  node.type = "button";
  node.id = id;
  node.className = "btn";
  const span = document.createElement("span");
  span.className = "btn-label";
  span.textContent = label;
  node.append(span);
  return node;
}

function field(label, control) {
  const wrap = document.createElement("label");
  wrap.className = "field";
  const span = document.createElement("span");
  span.textContent = label;
  wrap.append(span, control);
  return wrap;
}

function input(attrs) {
  const node = document.createElement("input");
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  node.setAttribute("autocomplete", "off");
  return node;
}

function area() {
  const node = document.createElement("textarea");
  node.setAttribute("autocomplete", "off");
  return node;
}

function check(id, label, checked) {
  const wrap = document.createElement("label");
  wrap.className = "check";
  const box = input({ id, type: "checkbox" });
  box.checked = !!checked;
  const span = document.createElement("span");
  span.textContent = label;
  wrap.append(box, span);
  return wrap;
}

function select(id, label, options, value) {
  const node = document.createElement("select");
  node.id = id;
  for (const [val, text] of options) {
    const option = document.createElement("option");
    option.value = val;
    option.textContent = text;
    if (String(val) === String(value)) option.selected = true;
    node.append(option);
  }
  return field(label, node);
}

export function mountBatch1() {
  const tool = document.body.dataset.tool;
  if (!tool) return;
  const ui = {
    tool,
    input: document.getElementById("tool-input"),
    chart: document.getElementById("tool-chart"),
    actions: document.getElementById("tool-actions"),
    settings: document.getElementById("tool-settings"),
    table: document.getElementById("tool-table"),
    status: document.getElementById("status"),
    state: batch1Example(tool),
    timer: 0,
    hydrating: true,
    hint: "",
    pasteText: "",
  };
  const savedSettings = readJson(SETTINGS_KEY)?.[tool];
  if (savedSettings) ui.state.settings = { ...batch1Defaults(tool), ...savedSettings };
  if (readSaveFlag(tool)) {
    const savedData = readJson(DATA_KEY)?.[tool];
    if (savedData) ui.state = { ...ui.state, ...savedData, settings: { ...ui.state.settings, ...(savedData.settings || {}) } };
  }
  if (tool === "gauge") syncGaugeBands(ui, ui.state.settings.bands?.[0]?.from, ui.state.settings.bands?.at(-1)?.to);
  renderAll(ui);
  ui.hydrating = false;
}

function renderAll(ui) {
  renderInputs(ui);
  renderSettings(ui);
  renderActions(ui);
  renderOutput(ui);
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readSaveFlag(tool) {
  return !!readJson(SAVE_KEY)?.[tool];
}

function writeSaveFlag(tool, on) {
  const all = readJson(SAVE_KEY) || {};
  all[tool] = !!on;
  writeJson(SAVE_KEY, all);
}

function writeSettings(ui) {
  if (ui.hydrating) return;
  const all = readJson(SETTINGS_KEY) || {};
  all[ui.tool] = ui.state.settings;
  writeJson(SETTINGS_KEY, all);
}

function writeData(ui) {
  if (ui.hydrating || !readSaveFlag(ui.tool)) return;
  const all = readJson(DATA_KEY) || {};
  all[ui.tool] = clone(ui.state);
  writeJson(DATA_KEY, all);
}

function persist(ui) {
  writeSettings(ui);
  writeData(ui);
}

function setStatus(ui, message) {
  if (ui.status) ui.status.textContent = message;
}

function renderInputs(ui) {
  const root = ui.input;
  root.replaceChildren();
  const paste = area();
  paste.id = "paste-area";
  paste.rows = 3;
  paste.value = ui.pasteText || "";
  const file = input({ id: "file-input", type: "file", accept: ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" });
  const note = document.createElement("p");
  note.className = "fine";
  note.textContent = ui.tool === "gauge"
    ? "Paste up to 200 KB. Use value, min, max, unit or lines like value: 72. The file is read in this browser and is not uploaded."
    : "Paste up to 200 KB. The file is read in this browser and is not uploaded.";
  root.append(field("Paste from a spreadsheet (Tab or comma separated)", paste), field("Open a UTF-8 CSV file", file), note);
  root.append(buildEditor(ui));
  const row = document.createElement("div");
  row.className = "btn-row";
  row.append(
    button("btn-load-example", "Load example"),
    button("btn-clear", "Clear and start over"),
    button("btn-reset", "Reset defaults"),
  );
  if (ui.tool === "tchart") row.append(button("btn-swap", "Swap columns"));
  if (ui.tool === "comparison") row.append(button("btn-transpose", "Transpose"));
  if (ui.tool === "orgchart") {
    row.append(button("btn-zoom-in", "Zoom in"), button("btn-zoom-out", "Zoom out"), button("btn-fit", "Fit to screen"));
  }
  root.append(row);
  const save = check("chk-save-data", "Save on this device", readSaveFlag(ui.tool));
  root.append(save);
  const saveNote = document.createElement("p");
  saveNote.className = "fine";
  saveNote.id = "save-note";
  saveNote.textContent = "User data stays on this page unless you check Save on this device.";
  root.append(saveNote);
}

function wrapEditor(table) {
  const wrap = document.createElement("div");
  wrap.className = "editor-scroll";
  wrap.append(table);
  return wrap;
}

function buildEditor(ui) {
  if (ui.tool === "tchart") return wrapEditor(buildTwoCol(ui));
  if (ui.tool === "raci") return wrapEditor(buildRaci(ui));
  if (ui.tool === "comparison") return wrapEditor(buildComparison(ui));
  if (ui.tool === "gauge") return buildGauge(ui);
  if (ui.tool === "sipoc") return wrapEditor(buildSipoc(ui));
  return wrapEditor(buildGrid(ui));
}

function buildGrid(ui) {
  const table = document.createElement("table");
  table.className = "editor keep-head";
  const headers = ui.state.headers || [];
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header;
    hr.append(th);
  });
  const extra = document.createElement("th");
  extra.textContent = "Row";
  hr.append(extra);
  thead.append(hr);
  const tbody = document.createElement("tbody");
  (ui.state.rows || []).forEach((row, r) => {
    const tr = document.createElement("tr");
    row.forEach((cell, c) => {
      const td = document.createElement("td");
      const box = input({ class: `cell cell-col-${c}`, type: "text", "data-row": String(r), "data-col": String(c) });
      box.value = cell ?? "";
      td.append(box);
      tr.append(td);
    });
    const td = document.createElement("td");
    const remove = mini("btn-remove-row", ui.tool === "orgchart" ? "Del" : "Remove", r);
    if (ui.tool === "orgchart") remove.setAttribute("aria-label", "Remove");
    td.append(remove);
    tr.append(td);
    tbody.append(tr);
  });
  table.append(thead, tbody);
  const add = button("btn-add-row", "Add row");
  const holder = document.createElement("div");
  holder.append(table, add);
  return holder;
}

function mini(cls, label, index) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = `btn btn-icon ${cls}`;
  node.dataset.index = String(index);
  node.textContent = label;
  return node;
}

function buildTwoCol(ui) {
  const holder = document.createElement("div");
  holder.className = "two-col-editor";
  const leftHead = input({ id: "left-header", type: "text" });
  leftHead.value = ui.state.leftHeader || "";
  const rightHead = input({ id: "right-header", type: "text" });
  rightHead.value = ui.state.rightHeader || "";
  holder.append(field("Left header", leftHead), field("Right header", rightHead));
  holder.append(columnEditor("left", ui.state.left || []), columnEditor("right", ui.state.right || []));
  return holder;
}

function columnEditor(side, items) {
  const block = document.createElement("div");
  block.className = "col-block";
  block.dataset.side = side;
  items.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "col-item";
    const box = input({ class: "cell", type: "text", "data-side": side, "data-index": String(index) });
    box.value = item ?? "";
    row.append(box, mini("btn-col-up", "Up", index), mini("btn-col-down", "Down", index), mini("btn-col-del", "Remove", index));
    block.append(row);
  });
  const add = button(`btn-add-${side}`, `Add ${side} item`);
  block.append(add);
  return block;
}

function buildRaci(ui) {
  const table = document.createElement("table");
  table.className = "editor raci-editor keep-head";
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  const taskTh = document.createElement("th");
  taskTh.textContent = "Task";
  hr.append(taskTh);
  (ui.state.roles || []).forEach((role, index) => {
    const th = document.createElement("th");
    const box = input({ class: "cell header-cell", type: "text", "data-role": String(index) });
    box.value = role;
    th.append(box);
    hr.append(th);
  });
  thead.append(hr);
  const tbody = document.createElement("tbody");
  (ui.state.tasks || []).forEach((task, r) => {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    const box = input({ class: "cell", type: "text", "data-task": String(r) });
    box.value = task;
    td.append(box);
    tr.append(td);
    (ui.state.roles || []).forEach((_, c) => {
      const cell = document.createElement("td");
      const sel = document.createElement("select");
      sel.className = "cell raci-cell";
      sel.dataset.row = String(r);
      sel.dataset.col = String(c);
      for (const value of ["", "R", "A", "C", "I", "A/R"]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value || "—";
        if ((ui.state.grid?.[r]?.[c] || "") === value) option.selected = true;
        sel.append(option);
      }
      cell.append(sel);
      tr.append(cell);
    });
    tbody.append(tr);
  });
  table.append(thead, tbody);
  const holder = document.createElement("div");
  holder.append(table, button("btn-add-row", "Add task"), button("btn-add-role", "Add role"));
  return holder;
}

function buildComparison(ui) {
  const table = document.createElement("table");
  table.className = "editor compare-editor keep-head";
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  const featureTh = document.createElement("th");
  featureTh.textContent = "Feature";
  hr.append(featureTh);
  (ui.state.items || []).forEach((item, index) => {
    const th = document.createElement("th");
    const box = input({ class: "cell header-cell", type: "text", "data-item": String(index) });
    box.value = item;
    th.append(box, mini("btn-item-left", "Left", index), mini("btn-item-right", "Right", index));
    hr.append(th);
  });
  thead.append(hr);
  const tbody = document.createElement("tbody");
  (ui.state.features || []).forEach((feature, r) => {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    const box = input({ class: "cell", type: "text", "data-feature": String(r) });
    box.value = feature;
    td.append(box, mini("btn-up-row", "Up", r), mini("btn-down-row", "Down", r), mini("btn-highlight", "Highlight", r));
    tr.append(td);
    (ui.state.items || []).forEach((_, c) => {
      const cell = document.createElement("td");
      const inputBox = input({ class: "cell", type: "text", "data-row": String(r), "data-col": String(c) });
      inputBox.value = ui.state.grid?.[r]?.[c] ?? "";
      cell.append(inputBox);
      tr.append(cell);
    });
    tbody.append(tr);
  });
  table.append(thead, tbody);
  const holder = document.createElement("div");
  holder.append(table, button("btn-add-row", "Add feature"), button("btn-add-item", "Add item"));
  return holder;
}

function buildGauge(ui) {
  const holder = document.createElement("div");
  holder.className = "gauge-editor";
  const value = input({ id: "gauge-value", type: "text", inputmode: "decimal" });
  value.value = ui.state.value ?? "";
  const min = input({ id: "gauge-min", type: "text", inputmode: "decimal" });
  min.value = ui.state.min ?? "";
  const max = input({ id: "gauge-max", type: "text", inputmode: "decimal" });
  max.value = ui.state.max ?? "";
  const unit = input({ id: "gauge-unit", type: "text" });
  unit.value = ui.state.unit ?? "";
  const target = input({ id: "gauge-target", type: "text", inputmode: "decimal" });
  target.value = ui.state.target ?? "";
  holder.append(
    field("Value", value),
    field("Minimum", min),
    field("Maximum", max),
    field("Unit", unit),
    field("Target (optional)", target),
  );
  return holder;
}

function buildSipoc(ui) {
  const holder = document.createElement("div");
  holder.className = "sipoc-editor";
  const start = input({ id: "sipoc-start", type: "text" });
  start.value = ui.state.start || "";
  const end = input({ id: "sipoc-end", type: "text" });
  end.value = ui.state.end || "";
  holder.append(field("Process start (optional)", start), field("Process end (optional)", end));
  for (const name of SIPOC_COLUMNS) {
    holder.append(columnEditor(name, ui.state.columns?.[name] || [""]));
  }
  return holder;
}

function renderSettings(ui) {
  const root = ui.settings;
  root.replaceChildren();
  const title = input({ id: "chart-title", type: "text" });
  title.value = ui.state.title || "";
  root.append(field("Chart title", title));
  root.append(select("set-palette", "Color palette", [["soft", "Soft"], ["muted", "Muted"], ["contrast", "High contrast"]], ui.state.settings.palette));
  root.append(select("set-font", "Font", [["sans", "Sans"], ["serif", "Serif"], ["mono", "Mono"]], ui.state.settings.font));
  root.append(select("set-background", "Background", [["white", "White"], ["transparent", "Transparent"]], ui.state.settings.background));
  if (ui.tool !== "tchart" && ui.tool !== "comparison") {
    root.append(check("chk-legend", "Show legend", ui.state.settings.legend !== false));
  }
  if (ui.tool === "pareto") {
    root.append(check("chk-merge", "Merge duplicate categories", ui.state.settings.merge));
    root.append(check("chk-other", "Group categories beyond top N into Other", ui.state.settings.groupOther));
    const topN = input({ id: "set-topn", type: "text", inputmode: "numeric" });
    topN.value = String(ui.state.settings.topN ?? 3);
    root.append(field("Top N", topN));
    root.append(check("chk-80", "Show 80% reference line", ui.state.settings.show80 !== false));
    root.append(check("chk-rotate", "Rotate X-axis labels", ui.state.settings.rotateLabels));
  }
  if (ui.tool === "tchart") {
    root.append(select("set-line", "Line style", [["t", "T-shape"], ["grid", "Full grid"]], ui.state.settings.lineStyle));
    root.append(select("set-align", "Text align", [["left", "Left"], ["center", "Center"]], ui.state.settings.align));
  }
  if (ui.tool === "raci") {
    root.append(select("set-acheck", "Accountable check", [["block", "Block export"], ["warn", "Warning only"]], ui.state.settings.blockOnA === false ? "warn" : "block"));
    root.append(check("chk-hide-empty", "Hide all-empty role columns", ui.state.settings.hideEmpty));
  }
  if (ui.tool === "comparison") {
    root.append(select("set-yesno", "Yes/No display", [["text", "Yes / No text"], ["marks", "Checkmark / cross + text"]], ui.state.settings.yesNoMode));
    root.append(check("chk-diff", "Highlight differences", ui.state.settings.highlightDiff));
  }
  if (ui.tool === "gauge") {
    root.append(select("set-style", "Style", [["180", "180°"], ["270", "270°"]], ui.state.settings.style));
    root.append(select("set-decimals", "Decimals", [["0", "0"], ["1", "1"], ["2", "2"]], String(ui.state.settings.decimals ?? 0)));
    root.append(check("chk-bands", "Show ranges", ui.state.settings.bandsOn !== false));
    (ui.state.settings.bands || []).forEach((band, index) => {
      const from = input({ class: "band-from", type: "text", "data-band": String(index) });
      from.value = String(band.from);
      const to = input({ class: "band-to", type: "text", "data-band": String(index) });
      to.value = String(band.to);
      const label = input({ class: "band-label", type: "text", "data-band": String(index) });
      label.value = band.label || "";
      const color = input({ class: "band-color", type: "color", "data-band": String(index) });
      color.value = band.color || paletteColor(ui.state.settings.palette, index);
      root.append(field(`Range ${index + 1} from`, from), field(`Range ${index + 1} to`, to), field(`Range ${index + 1} label`, label), field(`Range ${index + 1} color`, color));
    });
  }
  if (ui.tool === "runchart") {
    root.append(select("set-center", "Centerline", [["median", "Median"], ["mean", "Mean"], ["off", "Off"]], ui.state.settings.center));
    const split = input({ id: "set-split", type: "text", inputmode: "numeric" });
    split.value = ui.state.settings.splitAt ?? "";
    root.append(field("Split after row (optional)", split));
    root.append(check("chk-notes", "Show event notes", ui.state.settings.showNotes !== false));
    root.append(check("chk-values", "Show data point values", ui.state.settings.showValues));
    const unit = input({ id: "set-unit", type: "text" });
    unit.value = ui.state.settings.unit || "";
    root.append(field("Unit", unit));
  }
  if (ui.tool === "orgchart") {
    root.append(select("set-orient", "Orientation", [["tb", "Top to bottom"], ["lr", "Left to right"]], ui.state.settings.orientation));
    root.append(check("chk-export-collapsed", "Export visible/collapsed branches only", ui.state.settings.exportCollapsed));
  }
  if (ui.tool === "sipoc") {
    root.append(check("chk-number", "Number process steps", ui.state.settings.numberProcess !== false));
    root.append(check("chk-arrows", "Show arrows between columns", ui.state.settings.showArrows !== false));
    root.append(check("chk-defs", "Show column definitions", ui.state.settings.showDefinitions !== false));
  }
}

function renderActions(ui) {
  const root = ui.actions;
  root.replaceChildren();
  const take = document.createElement("section");
  take.dataset.group = "take";
  const takeH = document.createElement("h2");
  takeH.textContent = "Take it with you";
  const row = document.createElement("div");
  row.className = "btn-row";
  row.append(
    button("btn-copy-result", "Copy result"),
    button("btn-download-png", "Download PNG"),
    button("btn-download-svg", "Download SVG"),
    button("btn-print", "Print"),
    button("btn-send-result", "Share file"),
  );
  take.append(takeH, row, check("chk-transparent", "Transparent background", ui.state.settings.background === "transparent"));
  take.querySelector("#btn-send-result").hidden = typeof navigator.share !== "function";
  const share = document.createElement("section");
  share.dataset.group = "share";
  const shareH = document.createElement("h2");
  shareH.textContent = "Share this tool";
  const shareRow = document.createElement("div");
  shareRow.className = "btn-row";
  const email = document.createElement("a");
  email.id = "btn-share-email";
  email.className = "btn";
  email.target = "_blank";
  email.rel = "noopener noreferrer";
  email.append(label("Email"));
  const reddit = document.createElement("a");
  reddit.id = "btn-share-reddit";
  reddit.className = "btn";
  reddit.target = "_blank";
  reddit.rel = "noopener noreferrer";
  reddit.append(label("Reddit"));
  const ex = document.createElement("a");
  ex.id = "btn-share-x";
  ex.className = "btn";
  ex.target = "_blank";
  ex.rel = "noopener noreferrer";
  ex.append(label("X"));
  shareRow.append(email, reddit, ex, button("btn-copy-tool-link", "Copy tool URL"));
  share.append(shareH, shareRow);
  root.append(take, share);
  bind(ui);
}

function label(text) {
  const span = document.createElement("span");
  span.className = "btn-label";
  span.textContent = text;
  return span;
}

function trackAction(name) {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
  const cleanUrl = window.location.origin + window.location.pathname;
  let cleanRef = "";
  if (document.referrer) {
    try {
      const referrerUrl = new URL(document.referrer);
      cleanRef = referrerUrl.origin + referrerUrl.pathname;
    } catch {
      cleanRef = "";
    }
  }
  window.gtag("event", name, {
    page_location: cleanUrl,
    page_referrer: cleanRef,
  });
}

function bind(ui) {
  ui.input.oninput = (event) => onInput(ui, event);
  ui.input.onchange = (event) => {
    if (event.target && !event.target.isConnected) return;
    if (event.target?.id === "file-input") onFile(ui, event.target);
    else if (event.target?.id === "chk-save-data") {
      writeSaveFlag(ui.tool, event.target.checked);
      if (event.target.checked) persist(ui);
      else {
        const all = readJson(DATA_KEY) || {};
        delete all[ui.tool];
        writeJson(DATA_KEY, all);
      }
    } else onInput(ui, event);
  };
  ui.input.onclick = (event) => onClick(ui, event);
  ui.chart.onclick = (event) => onClick(ui, event);
  ui.settings.oninput = () => {
    readSettings(ui);
    persist(ui);
    schedule(ui);
  };
  ui.settings.onchange = () => {
    readSettings(ui);
    persist(ui);
    schedule(ui);
  };
  ui.actions.querySelector("#btn-copy-result").onclick = async () => {
    const view = evaluateBatch1(ui.tool, ui.state);
    if (view.pauseExport || !view.copyText || (ui.tool === "gauge" && ui.hint)) return;
    try {
      await navigator.clipboard.writeText(view.copyText);
      trackAction("copy_result");
      setStatus(ui, "Copied the result table.");
    } catch {
      setStatus(ui, "Copy failed. Select the table and copy it yourself.");
    }
  };
  ui.actions.querySelector("#btn-download-png").onclick = async () => {
    const view = evaluateBatch1(ui.tool, ui.state);
    if (view.pauseExport || (ui.tool === "gauge" && ui.hint)) return;
    const png = await chartPng(ui);
    downloadBlob(png, `${fileBase(ui)}.png`);
    trackAction("download_png");
    setStatus(ui, "PNG downloaded.");
  };
  ui.actions.querySelector("#btn-download-svg").onclick = () => {
    const view = evaluateBatch1(ui.tool, ui.state);
    if (view.pauseExport || (ui.tool === "gauge" && ui.hint)) return;
    downloadBlob(new Blob([svgMarkup(ui)], { type: "image/svg+xml" }), `${fileBase(ui)}.svg`);
    trackAction("download_svg");
    setStatus(ui, "SVG downloaded.");
  };
  ui.actions.querySelector("#btn-print").onclick = () => window.print();
  ui.actions.querySelector("#btn-send-result").onclick = async () => {
    const view = evaluateBatch1(ui.tool, ui.state);
    if (view.pauseExport) return;
    const png = await chartPng(ui);
    const file = new File([png], `${fileBase(ui)}.png`, { type: "image/png" });
    const payload = { title: ui.state.title || document.title, text: view.copyText, url: toolUrl() };
    if (navigator.canShare?.({ files: [file] })) payload.files = [file];
    await navigator.share(payload);
  };
  ui.actions.querySelector("#btn-copy-tool-link").onclick = async () => {
    try {
      await navigator.clipboard.writeText(toolUrl());
      setStatus(ui, "Copied the tool URL.");
    } catch {
      setStatus(ui, "Copy failed.");
    }
  };
  ui.actions.querySelector("#chk-transparent").onchange = (event) => {
    ui.state.settings.background = event.target.checked ? "transparent" : "white";
    writeSettings(ui);
    renderOutput(ui);
  };
}

function onInput(ui, event) {
  const target = event.target;
  if (target && !target.isConnected) return;
  if (target?.id === "paste-area") {
    applyPaste(ui, target.value);
    return;
  }
  const oldMin = ui.state.min;
  const oldMax = ui.state.max;
  readDom(ui);
  if (ui.tool === "gauge") ui.hint = "";
  if (ui.tool === "gauge" && (ui.state.min !== oldMin || ui.state.max !== oldMax)) {
    syncGaugeBands(ui, oldMin, oldMax);
    renderSettings(ui);
  }
  persist(ui);
  schedule(ui);
}

function syncGaugeBands(ui, oldMin, oldMax) {
  const bands = ui.state.settings.bands || [];
  if (!bands.length) return;
  const fromMin = oldMin ?? bands[0].from;
  const fromMax = oldMax ?? bands[bands.length - 1].to;
  if (String(fromMin) === String(ui.state.min) && String(fromMax) === String(ui.state.max)) return;
  ui.state.settings.bands = rescaleGaugeBands(bands, fromMin, fromMax, ui.state.min, ui.state.max);
}

function readDom(ui) {
  const title = document.getElementById("chart-title");
  if (title) ui.state.title = title.value;
  if (ui.tool === "gauge") {
    ui.state.value = document.getElementById("gauge-value")?.value ?? ui.state.value;
    ui.state.min = document.getElementById("gauge-min")?.value ?? ui.state.min;
    ui.state.max = document.getElementById("gauge-max")?.value ?? ui.state.max;
    ui.state.unit = document.getElementById("gauge-unit")?.value ?? ui.state.unit;
    ui.state.target = document.getElementById("gauge-target")?.value ?? ui.state.target;
    return;
  }
  if (ui.tool === "tchart") {
    ui.state.leftHeader = document.getElementById("left-header")?.value ?? ui.state.leftHeader;
    ui.state.rightHeader = document.getElementById("right-header")?.value ?? ui.state.rightHeader;
    ui.input.querySelectorAll("input[data-side]").forEach((node) => {
      const side = node.dataset.side;
      const index = Number(node.dataset.index);
      if (ui.state[side]) ui.state[side][index] = node.value;
    });
    return;
  }
  if (ui.tool === "sipoc") {
    ui.state.start = document.getElementById("sipoc-start")?.value ?? "";
    ui.state.end = document.getElementById("sipoc-end")?.value ?? "";
    ui.input.querySelectorAll("input[data-side]").forEach((node) => {
      const side = node.dataset.side;
      const index = Number(node.dataset.index);
      if (!ui.state.columns[side]) ui.state.columns[side] = [];
      ui.state.columns[side][index] = node.value;
    });
    return;
  }
  if (ui.tool === "raci") {
    ui.input.querySelectorAll("[data-task]").forEach((node) => {
      ui.state.tasks[Number(node.dataset.task)] = node.value;
    });
    ui.input.querySelectorAll("[data-role]").forEach((node) => {
      ui.state.roles[Number(node.dataset.role)] = node.value;
    });
    ui.input.querySelectorAll(".raci-cell").forEach((node) => {
      const r = Number(node.dataset.row);
      const c = Number(node.dataset.col);
      if (!ui.state.grid[r]) ui.state.grid[r] = [];
      ui.state.grid[r][c] = node.value;
    });
    return;
  }
  if (ui.tool === "comparison") {
    ui.input.querySelectorAll("[data-feature]").forEach((node) => {
      ui.state.features[Number(node.dataset.feature)] = node.value;
    });
    ui.input.querySelectorAll("[data-item]").forEach((node) => {
      ui.state.items[Number(node.dataset.item)] = node.value;
    });
    ui.input.querySelectorAll("input.cell[data-row]").forEach((node) => {
      const r = Number(node.dataset.row);
      const c = Number(node.dataset.col);
      if (!ui.state.grid[r]) ui.state.grid[r] = [];
      ui.state.grid[r][c] = node.value;
    });
    return;
  }
  ui.input.querySelectorAll("input.cell[data-row]").forEach((node) => {
    const r = Number(node.dataset.row);
    const c = Number(node.dataset.col);
    if (ui.state.rows[r]) ui.state.rows[r][c] = node.value;
  });
}

function readSettings(ui) {
  const s = ui.state.settings;
  const val = (id) => document.getElementById(id);
  if (val("chart-title")) ui.state.title = val("chart-title").value;
  if (val("set-palette")) s.palette = val("set-palette").value;
  if (val("set-font")) s.font = val("set-font").value;
  if (val("set-background")) s.background = val("set-background").value;
  if (val("chk-legend")) s.legend = val("chk-legend").checked;
  if (val("chk-merge")) s.merge = val("chk-merge").checked;
  if (val("chk-other")) s.groupOther = val("chk-other").checked;
  if (val("set-topn")) {
    const raw = val("set-topn").value.trim();
    if (raw === "" || raw === "-" ) s.topNDraft = raw;
    else if (/^\d+$/.test(raw)) s.topN = Number(raw);
  }
  if (val("chk-80")) s.show80 = val("chk-80").checked;
  if (val("chk-rotate")) s.rotateLabels = val("chk-rotate").checked;
  if (val("set-line")) s.lineStyle = val("set-line").value;
  if (val("set-align")) s.align = val("set-align").value;
  if (val("set-acheck")) s.blockOnA = val("set-acheck").value !== "warn";
  if (val("chk-hide-empty")) s.hideEmpty = val("chk-hide-empty").checked;
  if (val("set-yesno")) s.yesNoMode = val("set-yesno").value;
  if (val("chk-diff")) s.highlightDiff = val("chk-diff").checked;
  if (val("set-style")) s.style = val("set-style").value;
  if (val("set-decimals")) s.decimals = Number(val("set-decimals").value);
  if (val("chk-bands")) s.bandsOn = val("chk-bands").checked;
  ui.settings.querySelectorAll(".band-from").forEach((node) => {
    const band = s.bands[Number(node.dataset.band)];
    const parsed = Number(node.value);
    if (band && Number.isFinite(parsed)) band.from = parsed;
  });
  ui.settings.querySelectorAll(".band-to").forEach((node) => {
    const band = s.bands[Number(node.dataset.band)];
    const parsed = Number(node.value);
    if (band && Number.isFinite(parsed)) band.to = parsed;
  });
  ui.settings.querySelectorAll(".band-label").forEach((node) => {
    const band = s.bands[Number(node.dataset.band)];
    if (band) band.label = node.value;
  });
  ui.settings.querySelectorAll(".band-color").forEach((node) => {
    const band = s.bands[Number(node.dataset.band)];
    if (band) band.color = node.value;
  });
  if (val("set-center")) s.center = val("set-center").value;
  if (val("set-split")) s.splitAt = val("set-split").value;
  if (val("chk-notes")) s.showNotes = val("chk-notes").checked;
  if (val("chk-values")) s.showValues = val("chk-values").checked;
  if (val("set-unit")) s.unit = val("set-unit").value;
  if (val("set-orient")) s.orientation = val("set-orient").value;
  if (val("chk-export-collapsed")) s.exportCollapsed = val("chk-export-collapsed").checked;
  if (val("chk-number")) s.numberProcess = val("chk-number").checked;
  if (val("chk-arrows")) s.showArrows = val("chk-arrows").checked;
  if (val("chk-defs")) s.showDefinitions = val("chk-defs").checked;
}

function onClick(ui, event) {
  if (ui.tool === "orgchart" && event.target.closest?.(".org-node")) {
    const node = event.target.closest(".org-node");
    const id = node?.getAttribute("data-org-id");
    if (id && node.getAttribute("data-org-parent") === "1") {
      const set = new Set(ui.state.collapsed || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      ui.state.collapsed = [...set];
      renderOutput(ui);
      persist(ui);
    }
    return;
  }
  const target = event.target.closest("button");
  if (!target) return;
  if (target.id === "btn-load-example") {
    const settings = ui.state.settings;
    ui.state = batch1Example(ui.tool);
    ui.state.settings = settings;
    ui.hint = "";
    ui.pasteText = "";
    renderAll(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-clear") {
    const settings = ui.state.settings;
    ui.state = emptyBatch1(ui.tool);
    ui.state.settings = settings;
    ui.hint = "";
    ui.pasteText = "";
    ui.ignorePaste = true;
    renderAll(ui);
    persist(ui);
    ui.ignorePaste = false;
    return;
  }
  if (target.id === "btn-reset") {
    ui.state.settings = batch1Defaults(ui.tool);
    const all = readJson(SETTINGS_KEY) || {};
    delete all[ui.tool];
    writeJson(SETTINGS_KEY, all);
    renderSettings(ui);
    renderOutput(ui);
    return;
  }
  if (target.id === "btn-swap") {
    const next = swapColumns(ui.state);
    ui.state.left = next.left;
    ui.state.right = next.right;
    ui.state.leftHeader = next.leftHeader;
    ui.state.rightHeader = next.rightHeader;
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-transpose") {
    const next = transposeComparison(ui.state.features, ui.state.items, ui.state.grid);
    ui.state.features = next.features;
    ui.state.items = next.items;
    ui.state.grid = next.grid;
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-add-row") {
    addRow(ui);
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-add-role" && ui.state.roles.length < 12) {
    ui.state.roles.push(`Role ${ui.state.roles.length + 1}`);
    ui.state.grid.forEach((row) => row.push(""));
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-add-item" && ui.state.items.length < 8) {
    ui.state.items.push(`Item ${ui.state.items.length + 1}`);
    ui.state.grid.forEach((row) => row.push(""));
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-add-left" || target.id === "btn-add-right") {
    const side = target.id === "btn-add-left" ? "left" : "right";
    if ((ui.state[side] || []).length < 20) ui.state[side].push("");
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id?.startsWith("btn-add-") && SIPOC_COLUMNS.includes(target.id.slice(8))) {
    const name = target.id.slice(8);
    if ((ui.state.columns[name] || []).length < 10) ui.state.columns[name].push("");
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    const added = ui.input.querySelector(`.col-block[data-side="${name}"] input[data-index="${ui.state.columns[name].length - 1}"]`);
    added?.scrollIntoView({ block: "nearest", inline: "nearest" });
    added?.focus();
    return;
  }
  if (target.classList.contains("btn-remove-row")) {
    const index = Number(target.dataset.index);
    if (ui.state.rows.length > 1) ui.state.rows.splice(index, 1);
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.classList.contains("btn-up-row") || target.classList.contains("btn-down-row")) {
    const index = Number(target.dataset.index);
    const to = target.classList.contains("btn-up-row") ? index - 1 : index + 1;
    if (ui.tool === "comparison") {
      ui.state.features = moveIndex(ui.state.features, index, to);
      ui.state.grid = moveIndex(ui.state.grid, index, to);
    } else if (ui.state.rows) ui.state.rows = moveIndex(ui.state.rows, index, to);
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.classList.contains("btn-item-left") || target.classList.contains("btn-item-right")) {
    const index = Number(target.dataset.index);
    const to = target.classList.contains("btn-item-left") ? index - 1 : index + 1;
    ui.state.items = moveIndex(ui.state.items, index, to);
    ui.state.grid = ui.state.grid.map((row) => moveIndex(row, index, to));
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.classList.contains("btn-highlight")) {
    const index = Number(target.dataset.index);
    const set = new Set(ui.state.highlights || []);
    if (set.has(index)) set.delete(index);
    else set.add(index);
    ui.state.highlights = [...set];
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.classList.contains("btn-col-del") || target.classList.contains("btn-col-up") || target.classList.contains("btn-col-down")) {
    const block = target.closest(".col-block");
    const side = block?.dataset.side;
    const index = Number(target.dataset.index);
    const list = ui.tool === "sipoc" ? ui.state.columns[side] : ui.state[side];
    if (!list) return;
    if (target.classList.contains("btn-col-del")) list.splice(index, 1);
    else moveIndexInPlace(list, index, target.classList.contains("btn-col-up") ? index - 1 : index + 1);
    renderInputs(ui);
    renderOutput(ui);
    persist(ui);
    return;
  }
  if (target.id === "btn-zoom-in") {
    ui.state.settings.zoom = Math.min(2, (ui.state.settings.zoom || 1) + 0.1);
    applyZoom(ui);
    return;
  }
  if (target.id === "btn-zoom-out") {
    ui.state.settings.zoom = Math.max(0.5, (ui.state.settings.zoom || 1) - 0.1);
    applyZoom(ui);
    return;
  }
  if (target.id === "btn-fit") {
    ui.state.settings.zoom = 1;
    applyZoom(ui);
    return;
  }
}

function moveIndexInPlace(list, from, to) {
  if (to < 0 || to >= list.length) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
}

function addRow(ui) {
  if (ui.tool === "pareto" && ui.state.rows.length < 50) ui.state.rows.push(["", ""]);
  if (ui.tool === "runchart" && ui.state.rows.length < 200) ui.state.rows.push(["", "", ""]);
  if (ui.tool === "orgchart" && ui.state.rows.length < 150) ui.state.rows.push(["", "", "", ""]);
  if (ui.tool === "raci" && ui.state.tasks.length < 30) {
    ui.state.tasks.push("");
    ui.state.grid.push(ui.state.roles.map(() => ""));
  }
  if (ui.tool === "comparison" && ui.state.features.length < 20) {
    ui.state.features.push("");
    ui.state.grid.push(ui.state.items.map(() => ""));
  }
}

function pasteHasData(parsed) {
  return ["rows", "left", "right", "tasks", "roles", "features", "items", "columns", "value", "min", "max", "unit", "target", "leftHeader", "rightHeader"].some((key) => parsed[key] != null);
}

function applyPaste(ui, text) {
  if (ui.ignorePaste) return;
  ui.pasteText = text;
  if (new Blob([text]).size > PASTE_LIMIT) {
    ui.hint = "That paste is larger than 200 KB. Paste a smaller table.";
    renderOutput(ui);
    return;
  }
  const parsed = pasteBatch1(ui.tool, text, ui.state);
  ui.hint = parsed.hint || "";
  if (parsed.hint && !pasteHasData(parsed)) {
    renderOutput(ui);
    return;
  }
  const next = { ...parsed };
  delete next.hint;
  if (ui.tool === "gauge") {
    const oldMin = ui.state.min;
    const oldMax = ui.state.max;
    Object.assign(ui.state, next);
    if ((next.min != null && next.min !== oldMin) || (next.max != null && next.max !== oldMax)) {
      ui.state.settings.bands = rescaleGaugeBands(ui.state.settings.bands, oldMin, oldMax, ui.state.min, ui.state.max);
    }
  } else Object.assign(ui.state, next);
  const editor = ui.input.querySelector(".editor-scroll, .two-col-editor, .sipoc-editor, #gauge-value")?.closest(".editor-scroll")
    || ui.input.querySelector(".editor-scroll, .two-col-editor, .sipoc-editor");
  const fresh = buildEditor(ui);
  if (ui.tool === "gauge") {
    const current = ui.input.querySelector(".gauge-editor");
    if (current) current.replaceWith(fresh);
    else ui.input.querySelector(".btn-row")?.before(fresh);
  } else if (editor) editor.replaceWith(fresh);
  persist(ui);
  if (ui.tool === "gauge") renderSettings(ui);
  renderOutput(ui);
}

function onFile(ui, inputNode) {
  const file = inputNode.files && inputNode.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => applyPaste(ui, String(reader.result || ""));
  reader.readAsText(file, "UTF-8");
}

function schedule(ui) {
  clearTimeout(ui.timer);
  ui.timer = setTimeout(() => renderOutput(ui), 60);
}

function renderOutput(ui) {
  const view = evaluateBatch1(ui.tool, ui.state);
  ui.lastView = view;
  const scroll = document.createElement("div");
  scroll.className = "chart-scroll";
  const canvas = document.createElement("div");
  canvas.id = "chart-canvas";
  scroll.append(canvas);
  ui.chart.replaceChildren(scroll);
  if (!view.pauseExport) view.draw(canvas);
  applyZoom(ui);
  const notes = document.createElement("div");
  notes.className = "notes";
  for (const line of [...(ui.hint ? [ui.hint] : []), ...view.errors, ...view.notes]) {
    const p = document.createElement("p");
    p.className = view.errors.includes(line) || line === ui.hint ? "error" : "note";
    p.textContent = line;
    notes.append(p);
  }
  if (view.empty && ui.tool !== "tchart") {
    const empty = document.createElement("p");
    empty.className = "empty-panel";
    empty.textContent = view.errors[0] || "Add data to draw this chart.";
    ui.chart.append(empty);
  }
  ui.chart.append(notes);
  const errors = document.getElementById("errors");
  if (errors) {
    errors.replaceChildren();
    for (const line of view.errors) {
      const p = document.createElement("p");
      p.className = "error";
      p.textContent = line;
      errors.append(p);
    }
  }
  renderTable(ui, view);
  const pause = !!view.pauseExport || (ui.tool === "gauge" && !!ui.hint);
  for (const id of ["btn-copy-result", "btn-download-png", "btn-download-svg", "btn-send-result"]) {
    const node = document.getElementById(id);
    if (node) node.disabled = pause;
  }
  refreshShare();
}

function applyZoom(ui) {
  const svg = ui.chart.querySelector("svg.chart-svg");
  if (!svg || ui.tool !== "orgchart") return;
  const zoom = ui.state.settings.zoom || 1;
  svg.style.transform = `scale(${zoom})`;
  svg.style.transformOrigin = "top left";
}

function renderTable(ui, view) {
  const host = ui.table;
  host.replaceChildren();
  if (!view.table) return;
  const wrap = document.createElement("div");
  wrap.className = "editor-scroll";
  const table = document.createElement("table");
  table.className = "results keep-head";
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
  wrap.append(table);
  const summary = document.createElement("p");
  summary.className = "summary";
  summary.textContent = view.summary || "";
  host.append(wrap, summary);
}

function refreshShare() {
  const url = toolUrl();
  const title = document.querySelector("h1")?.textContent?.trim() || document.title;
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

function fileBase(ui) {
  return slugifyTitle(ui.state.title, ui.tool);
}

function liveSvg() {
  return document.querySelector("#tool-chart svg.chart-svg");
}

function exportSvgNode(ui) {
  const host = document.createElement("div");
  host.dataset.export = "1";
  const exportWidth = ui.tool === "sipoc" ? 980 : 661;
  host.dataset.cssWidth = String(exportWidth);
  host.style.cssText = `position:absolute;left:0;top:0;width:${exportWidth}px;opacity:0;pointer-events:none`;
  document.body.append(host);
  try {
    ui.lastView?.draw(host);
    const svg = host.querySelector("svg.chart-svg");
    return svg ? svg.cloneNode(true) : liveSvg()?.cloneNode(true) || null;
  } finally {
    host.remove();
  }
}

function svgMarkup(ui) {
  const cloneNode = exportSvgNode(ui);
  if (!cloneNode) return "";
  cloneNode.querySelectorAll(".chart-bg").forEach((node) => node.remove());
  if (ui.state.settings.background !== "transparent") {
    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("class", "chart-bg");
    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", "100%");
    rect.setAttribute("height", "100%");
    rect.setAttribute("fill", "#ffffff");
    cloneNode.prepend(rect);
  }
  cloneNode.setAttribute("xmlns", NS);
  cloneNode.style.transform = "";
  return new XMLSerializer().serializeToString(cloneNode);
}

async function chartPng(ui) {
  const xml = svgMarkup(ui);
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
    if (ui.state.settings.background !== "transparent") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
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
