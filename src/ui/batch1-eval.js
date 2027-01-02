/**
 * Turn Batch 1 editor state into chart models, tables, and copy text.
 */

import { parseNumber, formatNumber, normalizeNumberText } from "../core/parse-numbers.js";
import { parseBlock } from "../core/parse-table.js";
import { computePareto } from "../core/pareto.js";
import { computeTChart } from "../core/tchart.js";
import { computeRaci } from "../core/raci.js";
import { computeComparison } from "../core/comparison.js";
import { computeGauge, formatGaugeNumber } from "../core/gauge.js";
import { computeRunChart } from "../core/runchart.js";
import { computeOrgChart } from "../core/orgchart.js";
import { computeSipoc, SIPOC_COLUMNS, SIPOC_DEFINITIONS } from "../core/sipoc.js";
import { FONT_STACKS } from "./palettes.js";
import { drawBatch1 } from "./batch1-draw.js";

function finish(partial) {
  return {
    errors: [],
    notes: [],
    summary: "",
    aria: "",
    table: null,
    copyText: "",
    empty: false,
    pauseExport: false,
    draw: () => {},
    ...partial,
  };
}

function num(raw, locale) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, reason: "empty", raw: "" };
  return parseNumber(text, locale);
}

function table(caption, headers, rows, total) {
  return { caption, headers, rows, total };
}

export function evaluateBatch1(tool, state, locale = "en") {
  try {
    if (tool === "pareto") return evalPareto(state, locale);
    if (tool === "tchart") return evalTChart(state);
    if (tool === "raci") return evalRaci(state);
    if (tool === "comparison") return evalComparison(state);
    if (tool === "gauge") return evalGauge(state, locale);
    if (tool === "runchart") return evalRun(state, locale);
    if (tool === "orgchart") return evalOrg(state);
    return evalSipoc(state);
  } catch {
    return finish({
      errors: ["Fix the highlighted fields to draw this chart."],
      empty: true,
      pauseExport: true,
      summary: "Fix the highlighted fields to draw this chart.",
      aria: state.title || "Chart",
    });
  }
}

function evalPareto(state, locale) {
  const errors = [];
  const entries = [];
  (state.rows || []).forEach((row, index) => {
    const name = String(row[0] ?? "").trim();
    const raw = String(row[1] ?? "").trim();
    if (!name && !raw) return;
    const parsed = num(raw, locale);
    if (!parsed.ok) {
      errors.push(`Row ${index + 1} needs a number in Value.`);
      return;
    }
    entries.push({ name: name || `Row ${index + 1}`, value: parsed.value, row: index + 1 });
  });
  const result = computePareto(entries, {
    merge: !!state.settings.merge,
    groupOther: !!state.settings.groupOther,
    topN: Number(state.settings.topN) || 3,
  });
  errors.push(...result.errors.map((error) => error.message));
  if (result.duplicates.length && !state.settings.merge) {
    errors.push(`The same category appears more than once (${result.duplicates.join(", ")}). Turn on merge, or rename the rows.`);
  }
  const headers = ["Category", "Value", "Percent", "Cumulative %"];
  const rows = result.bars.map((bar) => [
    bar.other ? `Other (${(bar.grouped || []).join(", ")})` : bar.name,
    formatNumber(bar.value, locale, 2),
    `${formatNumber(bar.percent, locale, 1)}%`,
    `${formatNumber(bar.cumulative, locale, 1)}%`,
  ]);
  const summary = result.ok
    ? `Total ${formatNumber(result.total, locale, 2)}. ${result.bars[0].name} is ${formatNumber(result.bars[0].percent, locale, 1)}%. Cumulative reaches ${formatNumber(result.bars[result.bars.length - 1].cumulative, locale, 1)}%.`
    : "";
  const copyText = result.ok
    ? [`Pareto chart: ${state.title || "Untitled"}`, headers.join("\t"), ...rows.map((row) => row.join("\t")), `Total\t${result.total}`].join("\n")
    : "";
  const pause = errors.length > 0 || !result.ok;
  return finish({
    errors,
    notes: result.grouped.length ? [`Other includes: ${result.grouped.join(", ")}.`] : [],
    summary,
    aria: `Pareto chart, ${result.bars.length} categories, total ${result.total || 0}`,
    table: table("Pareto values", headers, rows, ["Total", formatNumber(result.total || 0, locale, 2), "100%", "100%"]),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      drawBatch1("pareto", host, {
        title: state.title, aria: `Pareto chart, ${result.bars.length} categories`,
        background: state.settings.background, settings: state.settings, bars: result.bars,
      });
    },
  });
}

function evalTChart(state) {
  const result = computeTChart(state.left, state.right, {
    leftHeader: state.leftHeader, rightHeader: state.rightHeader,
  });
  const errors = result.errors.map((error) => error.message);
  const rows = result.pairs.map((pair) => [pair.left || "—", pair.right || "—"]);
  const copyText = [
    `T chart: ${state.title || "Untitled"}`,
    `${result.leftHeader}\t${result.rightHeader}`,
    ...result.pairs.map((pair) => `${pair.left}\t${pair.right}`),
  ].join("\n");
  return finish({
    errors,
    summary: `${result.left.length} items on the left and ${result.right.length} on the right.`,
    aria: `T chart, ${result.leftHeader} and ${result.rightHeader}`,
    table: table("T chart items", [result.leftHeader, result.rightHeader], rows, ["Items", String(result.left.length + result.right.length)]),
    copyText,
    empty: false,
    pauseExport: errors.length > 0,
    draw: (host) => {
      if (errors.length) return;
      drawBatch1("tchart", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        left: result.left, right: result.right, leftHeader: result.leftHeader, rightHeader: result.rightHeader,
        aria: `T chart, ${result.leftHeader} and ${result.rightHeader}`,
      });
    },
  });
}

function evalRaci(state) {
  const result = computeRaci(state.tasks, state.roles, state.grid, {
    blockOnA: state.settings.blockOnA !== false,
    hideEmpty: !!state.settings.hideEmpty,
  });
  const errors = result.errors.map((error) => error.message);
  const warnings = result.warnings.map((error) => error.message);
  const headers = ["Task", ...result.visibleRoles.map((role) => role.name)];
  const rows = result.rows.map((row) => [row.task || "—", ...result.visibleRoles.map((role) => row.cells[role.index]?.value || "—")]);
  const pause = errors.length > 0;
  const copyText = pause ? "" : [`RACI chart: ${state.title || "Untitled"}`, headers.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n");
  return finish({
    errors,
    notes: warnings,
    summary: `${result.rows.filter((row) => row.task).length} tasks and ${result.roles.length} roles.`,
    aria: `RACI chart, ${result.tasks.length} tasks`,
    table: table("RACI matrix", headers, rows, ["Tasks", String(result.rows.filter((row) => row.task).length), ...result.visibleRoles.map(() => "")]),
    copyText,
    empty: pause,
    pauseExport: pause,
    flags: result.rows,
    draw: (host) => {
      if (pause) return;
      drawBatch1("raci", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        rows: result.rows, visibleRoles: result.visibleRoles, aria: `RACI chart, ${result.tasks.length} tasks`,
      });
    },
  });
}

function evalComparison(state) {
  const result = computeComparison(state.features, state.items, state.grid, { yesNoMode: state.settings.yesNoMode });
  const errors = result.errors.map((error) => error.message);
  const headers = ["Feature", ...result.items];
  const rows = result.rows.map((row) => [row.feature || "—", ...row.display]);
  const pause = errors.length > 0 || !result.ok;
  const copyText = pause ? "" : [`Comparison chart: ${state.title || "Untitled"}`, headers.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n");
  return finish({
    errors,
    summary: `${result.features.filter(Boolean).length} features compared across ${result.items.filter(Boolean).length} items.`,
    aria: `Comparison chart, ${result.items.length} items`,
    table: table("Comparison", headers, rows, ["Features", String(result.features.filter(Boolean).length), ...result.items.map(() => "")]),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      drawBatch1("comparison", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        items: result.items, rows: result.rows, highlights: state.highlights || [],
        aria: `Comparison chart, ${result.items.length} items`,
      });
    },
  });
}

function evalGauge(state, locale) {
  const errors = [];
  const value = num(state.value, locale);
  const min = num(state.min, locale);
  const max = num(state.max, locale);
  if (!value.ok) errors.push("Value needs a number.");
  if (!min.ok) errors.push("Minimum needs a number.");
  if (!max.ok) errors.push("Maximum needs a number.");
  let target = null;
  if (String(state.target ?? "").trim()) {
    const parsed = num(state.target, locale);
    if (!parsed.ok) errors.push("Target needs a number, or leave it blank.");
    else target = parsed.value;
  }
  const result = computeGauge({
    value: value.ok ? value.value : NaN,
    min: min.ok ? min.value : NaN,
    max: max.ok ? max.value : NaN,
    unit: state.unit,
    decimals: state.settings.decimals,
    style: state.settings.style,
    bandsOn: state.settings.bandsOn,
    bands: state.settings.bands,
    target,
  });
  errors.push(...result.errors);
  const pause = errors.length > 0 || !result.ok;
  const shown = value.ok ? formatGaugeNumber(value.value, result.decimals) : "";
  const summary = pause ? "" : `${shown}${state.unit ? ` ${state.unit}` : ""} on a scale from ${formatGaugeNumber(result.min, result.decimals)} to ${formatGaugeNumber(result.max, result.decimals)}.${result.status ? ` ${result.status}.` : ""}`;
  const headers = ["Field", "Value"];
  const rows = [
    ["Value", shown || "—"],
    ["Minimum", min.ok ? formatGaugeNumber(min.value, result.decimals) : "—"],
    ["Maximum", max.ok ? formatGaugeNumber(max.value, result.decimals) : "—"],
    ["Unit", state.unit || "—"],
    ["Needle angle", result.angle == null ? "—" : `${formatNumber(result.angle, locale, 1)}°`],
  ];
  const copyText = pause ? "" : [`Gauge chart: ${state.title || "Untitled"}`, ...rows.map((row) => row.join(": ")), result.status].filter(Boolean).join("\n");
  return finish({
    errors,
    notes: result.status ? [result.status] : [],
    summary,
    aria: `Gauge chart, ${shown}`,
    table: table("Gauge reading", headers, rows, ["Reading", shown || "—"]),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      drawBatch1("gauge", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        ...result, unit: state.unit, aria: `Gauge chart, ${shown}`,
      });
    },
  });
}

function evalRun(state, locale) {
  const errors = [];
  const rows = [];
  (state.rows || []).forEach((row, index) => {
    const period = String(row[0] ?? "").trim();
    const raw = String(row[1] ?? "").trim();
    const note = String(row[2] ?? "").trim();
    if (!period && !raw && !note) return;
    if (!raw) {
      rows.push({ period: period || `Point ${index + 1}`, value: null, missing: true, note });
      return;
    }
    const parsed = num(raw, locale);
    if (!parsed.ok) {
      errors.push(`Row ${index + 1} needs a number in Value, or leave Value blank to mark a gap.`);
      rows.push({ period: period || `Point ${index + 1}`, value: null, missing: true, note });
      return;
    }
    rows.push({ period: period || `Point ${index + 1}`, value: parsed.value, missing: false, note });
  });
  const splitRaw = String(state.settings.splitAt ?? "").trim();
  let splitAt = null;
  if (splitRaw) {
    const parsed = Number(splitRaw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed >= rows.length) {
      errors.push("Split after must be a whole number between 1 and one less than the number of rows.");
    } else splitAt = parsed;
  }
  const result = computeRunChart(rows, { center: state.settings.center, splitAt });
  errors.push(...result.errors.map((error) => error.message));
  const pause = errors.length > 0 || !result.ok;
  const headers = ["Period", "Value", "Note"];
  const tableRows = result.points.map((point) => [point.period, point.missing ? "—" : formatNumber(point.value, locale, 2), point.note || "—"]);
  const centerLabel = result.centerMode === "off" ? "off" : `${result.centerMode} ${result.overall == null ? "—" : formatNumber(result.overall, locale, 2)}`;
  const summary = pause ? "" : `${result.present.length} points. Centerline ${centerLabel}.${result.splitAt ? ` First half ${formatNumber(result.firstCenter, locale, 2)}, second half ${formatNumber(result.secondCenter, locale, 2)}.` : ""}`;
  const copyText = pause ? "" : [`Run chart: ${state.title || "Untitled"}`, headers.join("\t"), ...tableRows.map((row) => row.join("\t")), summary].join("\n");
  return finish({
    errors,
    summary,
    aria: `Run chart, ${result.present.length} points`,
    table: table("Run chart values", headers, tableRows, ["Points", String(result.present.length), ""]),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      drawBatch1("runchart", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        ...result, unit: state.settings.unit, aria: `Run chart, ${result.present.length} points`,
      });
    },
  });
}

function evalOrg(state) {
  const rows = (state.rows || []).map((row) => ({
    id: row[0], name: row[1], reportsTo: row[2], department: row[3],
  }));
  const result = computeOrgChart(rows, {
    collapsed: state.settings.exportCollapsed ? state.collapsed : [],
  });
  const errors = result.errors.map((error) => error.message);
  const pause = errors.length > 0 || !result.ok;
  const headers = ["ID", "Name or role", "Reports to", "Department"];
  const tableRows = (state.rows || []).filter((row) => row.some((cell) => String(cell ?? "").trim())).map((row) => row.map((cell) => String(cell ?? "") || "—"));
  const summary = pause ? "" : `${result.nodes.length} roles, ${result.roots.length} top-level, ${result.levels} levels.`;
  const copyText = pause ? "" : [`Org chart: ${state.title || "Untitled"}`, headers.join("\t"), ...tableRows.map((row) => row.join("\t"))].join("\n");
  return finish({
    errors,
    notes: state.settings.exportCollapsed ? ["Export uses the branches that are visible now."] : ["Export uses the full chart, including collapsed branches."],
    summary,
    aria: `Org chart, ${result.nodes.length} roles`,
    table: table("Roles", headers, tableRows, ["Roles", String(result.nodes.length), "", ""]),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      const exporting = host?.dataset?.export === "1";
      const collapsed = exporting && !state.settings.exportCollapsed ? [] : (state.collapsed || []);
      const drawn = computeOrgChart(rows, { collapsed });
      drawBatch1("orgchart", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        roots: drawn.roots, collapsed, aria: `Org chart, ${drawn.nodes.length} roles`,
      });
    },
  });
}

function evalSipoc(state) {
  const result = computeSipoc(state.columns, {
    numberProcess: state.settings.numberProcess !== false,
    showDefinitions: state.settings.showDefinitions !== false,
    showArrows: state.settings.showArrows !== false,
    start: state.start,
    end: state.end,
  });
  const errors = result.errors.map((error) => error.message);
  const pause = errors.length > 0;
  const max = Math.max(1, ...SIPOC_COLUMNS.map((name) => result.columns[name].length));
  const rows = [];
  for (let i = 0; i < max; i++) {
    rows.push(SIPOC_COLUMNS.map((name) => {
      if (name === "Process") return result.process[i] || "—";
      return result.columns[name][i] || "—";
    }));
  }
  const copyText = pause ? "" : [`SIPOC: ${state.title || "Untitled"}`, SIPOC_COLUMNS.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n");
  return finish({
    errors,
    notes: result.notes,
    summary: SIPOC_COLUMNS.map((name) => `${name} ${result.columns[name].length}`).join(". ") + ".",
    aria: `SIPOC diagram, ${state.title || "process"}`,
    table: table("SIPOC", SIPOC_COLUMNS, rows, SIPOC_COLUMNS.map((name) => String(result.columns[name].length))),
    copyText,
    empty: pause,
    pauseExport: pause,
    draw: (host) => {
      if (pause) return;
      drawBatch1("sipoc", host, {
        title: state.title, background: state.settings.background, settings: state.settings,
        ...result, definitions: SIPOC_DEFINITIONS, aria: `SIPOC diagram, ${state.title || "process"}`,
      });
    },
  });
}

export function pasteBatch1(tool, text, state) {
  const block = parseBlock(text, { locale: "en", multiSeries: true });
  let rows = block.rows.map((row) => row.slice());
  if (!rows.length) return { hint: "" };
  if (tool === "pareto") {
    if (rows[0] && /category|name/i.test(rows[0][0] || "") && /value|count/i.test(rows[0][1] || "")) rows = rows.slice(1);
    return { rows: rows.map((row) => [row[0] ?? "", row[1] ?? ""]), hint: "" };
  }
  if (tool === "tchart") {
    const width = Math.max(...rows.map((row) => row.length));
    if (width > 2) return { hint: "This paste has more than two columns. Use Comparison Chart Maker for three or more items." };
    if (rows[0] && rows[0].length >= 2 && !rows[0][0]?.match(/^\d/)) {
      const maybeHeader = rows[0];
      if (maybeHeader[0] && maybeHeader[1] && rows.length > 1) {
        return {
          leftHeader: maybeHeader[0],
          rightHeader: maybeHeader[1],
          left: rows.slice(1).map((row) => row[0] || "").filter(Boolean),
          right: rows.slice(1).map((row) => row[1] || "").filter(Boolean),
          hint: "",
        };
      }
    }
    return {
      left: rows.map((row) => row[0] || "").filter(Boolean),
      right: rows.map((row) => row[1] || "").filter(Boolean),
      hint: "",
    };
  }
  if (tool === "raci") {
    let headers = state.roles.slice();
    if (rows[0] && /task/i.test(rows[0][0] || "")) {
      headers = rows[0].slice(1);
      rows = rows.slice(1);
    }
    return {
      tasks: rows.map((row) => row[0] || ""),
      roles: headers.length ? headers : rows[0].slice(1).map((_, i) => `Role ${i + 1}`),
      grid: rows.map((row) => (headers.length ? headers : row.slice(1)).map((_, i) => String(row[i + 1] ?? "").toUpperCase())),
      hint: "",
    };
  }
  if (tool === "comparison") {
    let items = state.items.slice();
    if (rows[0] && /feature/i.test(rows[0][0] || "")) {
      items = rows[0].slice(1);
      rows = rows.slice(1);
    }
    return {
      features: rows.map((row) => row[0] || ""),
      items,
      grid: rows.map((row) => items.map((_, i) => row[i + 1] ?? "")),
      hint: "",
    };
  }
  if (tool === "runchart") {
    if (rows[0] && /period|week|time/i.test(rows[0][0] || "")) rows = rows.slice(1);
    return { rows: rows.map((row) => [row[0] ?? "", row[1] ?? "", row[2] ?? ""]), hint: "" };
  }
  if (tool === "orgchart") {
    if (rows[0] && /^id$/i.test(rows[0][0] || "")) rows = rows.slice(1);
    return { rows: rows.map((row) => [row[0] ?? "", row[1] ?? "", row[2] ?? "", row[3] ?? ""]).slice(0, 150), hint: "" };
  }
  if (tool === "gauge") {
    return parseGaugePaste(text);
  }
  if (tool === "sipoc") {
    if (rows[0] && /supplier/i.test(rows[0][0] || "")) rows = rows.slice(1);
    const columns = { Suppliers: [], Inputs: [], Process: [], Outputs: [], Customers: [] };
    rows.forEach((row) => {
      SIPOC_COLUMNS.forEach((name, index) => {
        if (String(row[index] ?? "").trim()) columns[name].push(String(row[index]).trim());
      });
    });
    return { columns, hint: "" };
  }
  return { hint: "" };
}

function parseGaugePaste(text) {
  const raw = normalizeNumberText(String(text ?? "").replace(/^\uFEFF/, "")).trim();
  if (!raw) return { hint: "" };
  const found = {};
  for (const line of raw.split(/\n/)) {
    const match = line.match(/^\s*(value|min|minimum|max|maximum|unit|target)\s*[:=]\s*(.+?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === "minimum") found.min = match[2];
    else if (key === "maximum") found.max = match[2];
    else found[key] = match[2];
  }
  if (found.value || found.min || found.max || found.unit || found.target) {
    return { ...found, hint: "" };
  }
  const lines = raw.split(/\n/).map((line) => line.trim()).filter(Boolean);
  const header = lines[0] && /value/i.test(lines[0]) && /min/i.test(lines[0]) && /max/i.test(lines[0]);
  const dataLine = header ? (lines[1] || "") : lines.join(",");
  const parts = dataLine.split(/[,\t]/).map((part) => part.trim()).filter(Boolean);
  const numeric = (part) => part != null && /^[-+]?\d*\.?\d+$/.test(part);
  if (parts.length >= 1 && parts.length <= 5 && numeric(parts[0]) && (parts[1] == null || numeric(parts[1])) && (parts[2] == null || numeric(parts[2]))) {
    const next = { value: parts[0], hint: "" };
    if (parts[1] != null) next.min = parts[1];
    if (parts[2] != null) next.max = parts[2];
    if (parts[3] != null) next.unit = parts[3];
    if (parts[4] != null) next.target = parts[4];
    return next;
  }
  return { hint: "Paste gauge values as value, min, max, unit or as lines like value: 72." };
}

export function rescaleGaugeBands(bands, oldMin, oldMax, newMin, newMax) {
  const fromMin = Number(oldMin);
  const fromMax = Number(oldMax);
  const toMin = Number(newMin);
  const toMax = Number(newMax);
  if (![fromMin, fromMax, toMin, toMax].every(Number.isFinite) || !(fromMax > fromMin) || !(toMax > toMin)) {
    return bands;
  }
  const spanFrom = fromMax - fromMin;
  const spanTo = toMax - toMin;
  return (bands || []).map((band, index, list) => {
    const from = index === 0 ? toMin : toMin + ((Number(band.from) - fromMin) / spanFrom) * spanTo;
    const to = index === list.length - 1 ? toMax : toMin + ((Number(band.to) - fromMin) / spanFrom) * spanTo;
    return { ...band, from, to };
  });
}

void FONT_STACKS;
