/**
 * Turn the editable table into chart data, using the shared core math.
 */

import { parseNumber, formatNumber, formatPercent, formatFixedTrim, formatAngle, roundDigits, canonicalNumber, parseCanonical } from "../core/parse-numbers.js";
import { parseBlock, detectHeader, hadCurrencyOrPercent } from "../core/parse-table.js";
import { computePie } from "../core/pie.js";
import { computeBar } from "../core/bar.js";
import { computeLine } from "../core/line.js";
import { computeVenn, sumCounts } from "../core/venn.js";
import { computeScatter } from "../core/scatter.js";
import { computeBox } from "../core/box.js";
import { computeHistogram } from "../core/histogram.js";
import { computeBubble, bubbleDisplayAxis } from "../core/bubble.js";
import { wordFrequencies, frequenciesFromList, STOPWORDS } from "../core/wordcloud.js";
import { cloneExample, localizeExample, wordExampleText } from "./examples.js";
import { paletteColor, textOn, FONT_STACKS } from "./palettes.js";
import { t } from "./i18n.js";
import {
  drawPie, drawBar, drawLine, drawScatter, drawBox, drawHistogram, drawBubble, drawVenn, drawWordCloud,
} from "./svg-charts.js";

export function defaultSettings(id) {
  const shared = { palette: "soft", font: "sans", background: "white" };
  if (id === "pie") {
    return { ...shared, hole: 0, showName: false, showValue: false, showPercent: true, decimals: 1, exact100: false, sort: "entered", legend: "right", start: 0, otherOn: false, otherPct: 3 };
  }
  if (id === "bar") {
    return { ...shared, orientation: "vertical", mode: "side", showValues: false, axisX: "", axisY: "", grid: true };
  }
  if (id === "line") {
    return { ...shared, showPoints: true, axisX: "", axisY: "", yStart: "0", grid: true };
  }
  if (id === "word") {
    return { ...shared, ignoreCommon: true, minLength: 1, maxWords: 100, lowercase: true, vertical: false, stopText: "" };
  }
  if (id === "venn") {
    return { ...shared, caseFold: true, showItems: true, vennMode: "items" };
  }
  if (id === "scatter") {
    return { ...shared, trend: false, axisX: "", axisY: "", yStart: "0", grid: true };
  }
  if (id === "box") {
    return { ...shared, method: "excluded", showMean: true, showOutliers: true, orientation: "vertical" };
  }
  if (id === "histogram") {
    return { ...shared, binWidth: "", start: "", show: "counts" };
  }
  return { ...shared, showNames: true, maxRadius: 40, axisX: "", axisY: "", yStart: "0", grid: true };
}

export function exampleState(id, lang = "en") {
  const example = localizeExample(cloneExample(id), id, lang);
  const settings = defaultSettings(id);
  if (id === "word") {
    return {
      title: example.title,
      subtitle: "",
      mode: "text",
      text: wordExampleText(lang),
      listText: "",
      settings,
      skippedEmpty: 0,
      usedHeader: false,
      cleaned: false,
    };
  }
  if (id === "venn") {
    return {
      title: example.title,
      subtitle: "",
      sets: example.names.map((name, index) => ({ name, text: example.items[index].join("\n") })),
      counts: { onlyA: "3", onlyB: "2", both: "2", onlyC: "0", onlyAB: "0", onlyAC: "0", onlyBC: "0", all: "0" },
      settings,
      skippedEmpty: 0,
      usedHeader: false,
      cleaned: false,
    };
  }
  return {
    title: example.title,
    subtitle: "",
    headers: example.headers.slice(),
    rows: example.rows.map((row) => row.slice()),
    rowColors: example.rows.map(() => null),
    seriesColors: [],
    settings,
    skippedEmpty: 0,
    usedHeader: false,
    cleaned: false,
  };
}

function fontOf(settings) {
  return FONT_STACKS[settings.font] || FONT_STACKS.sans;
}

function seriesColor(settings, seriesColors, index) {
  return seriesColors?.[index] || paletteColor(settings.palette, index);
}

function blankRow(row) {
  return (row || []).every((cell) => String(cell ?? "").trim() === "");
}

function numError(parsed, row, col, lang) {
  if (parsed.reason === "decimals") return t(lang, "decimalsError", { row });
  if (parsed.reason === "range") return t(lang, "rangeError", { row, col, raw: parsed.raw ?? "" });
  if (parsed.reason === "empty") return t(lang, "emptyNumber", { row, col });
  return t(lang, "notNumber", { row, col, raw: parsed.raw ?? "" });
}

function baseNotes(state, lang, extra = []) {
  const notes = [];
  if (state.skippedEmpty === 1) notes.push(t(lang, "skippedEmptyOne"));
  else if (state.skippedEmpty > 1) notes.push(t(lang, "skippedEmpty", { n: state.skippedEmpty }));
  if (state.usedHeader) notes.push(t(lang, "headerNote"));
  if (state.cleaned) notes.push(t(lang, "currencyNote"));
  notes.push(...extra);
  return notes;
}

function tableModel(caption, headers, rows, total) {
  return { caption, headers, rows, total };
}

export function interpretPaste(tool, text, locale, previous) {
  if (tool === "word") {
    return { mode: previous?.mode || "text", text, listText: text, skippedEmpty: 0, usedHeader: false, cleaned: false };
  }
  if (tool === "venn") {
    const block = parseBlock(text, { locale, multiSeries: true });
    const width = Math.max(1, ...block.rows.map((row) => row.length));
    const sets = [];
    for (let col = 0; col < Math.min(width, 3); col++) {
      const items = block.rows.map((row) => row[col]).filter((cell) => String(cell ?? "").trim() !== "");
      sets.push({ name: previous?.sets?.[col]?.name || `Set ${"ABC"[col]}`, text: items.join("\n") });
    }
    return { sets, skippedEmpty: block.skippedEmpty, usedHeader: false, cleaned: false };
  }
  const multi = ["bar", "line", "box", "scatter", "bubble"].includes(tool);
  const block = parseBlock(text, { locale, multiSeries: multi });
  let rows = block.rows.map((row) => row.slice());
  let headers = previous?.headers ? previous.headers.slice() : [];
  let usedHeader = false;
  if (tool === "histogram") {
    if (detectHeader(rows, [0], locale)) {
      headers = [rows[0][0] || t("en", "value")];
      rows = rows.slice(1);
      usedHeader = true;
    }
    rows = rows.map((row) => [row[0] ?? ""]);
  } else if (tool === "pie") {
    if (detectHeader(rows, [1], locale)) {
      usedHeader = true;
      rows = rows.slice(1);
    }
    rows = rows.map((row) => [row[0] ?? "", row[1] ?? ""]);
    headers = ["Name", "Value"];
  } else if (tool === "box") {
    const width = Math.max(1, ...rows.map((row) => row.length), 1);
    const cols = Array.from({ length: width }, (_, i) => i);
    if (detectHeader(rows, cols, locale)) {
      headers = rows[0].slice(0, width);
      rows = rows.slice(1);
      usedHeader = true;
    } else if (!headers.length) {
      headers = cols.map((_, i) => `Group ${i + 1}`);
    }
    while (headers.length < width) headers.push(`Group ${headers.length + 1}`);
    rows = rows.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ""));
  } else {
    const width = Math.max(1, ...rows.map((row) => row.length));
    const valueCols = Array.from({ length: Math.max(width - 1, 1) }, (_, i) => i + 1);
    if (rows.length && detectHeader(rows, valueCols, locale)) {
      headers = rows[0].slice();
      rows = rows.slice(1);
      usedHeader = true;
    }
    if (tool === "scatter") {
      headers = headers.length >= 2 ? headers.slice(0, 3) : ["X", "Y", "Name"];
      rows = rows.map((row) => [row[0] ?? "", row[1] ?? "", row[2] ?? ""]);
    } else if (tool === "bubble") {
      headers = headers.length >= 3 ? headers.slice(0, 4) : ["X", "Y", "Size", "Name"];
      rows = rows.map((row) => [row[0] ?? "", row[1] ?? "", row[2] ?? "", row[3] ?? ""]);
    } else {
      const series = Math.min(5, Math.max(1, width - 1));
      if (!headers.length) headers = ["Category", ...Array.from({ length: series }, (_, i) => `Series ${i + 1}`)];
      headers = headers.slice(0, series + 1);
      while (headers.length < series + 1) headers.push(`Series ${headers.length}`);
      rows = rows.map((row) => Array.from({ length: series + 1 }, (_, i) => row[i] ?? ""));
    }
  }
  return {
    headers,
    rows: rows.length ? rows : [[""]],
    rowColors: (rows.length ? rows : [[""]]).map(() => null),
    skippedEmpty: block.skippedEmpty,
    usedHeader,
    cleaned: hadCurrencyOrPercent(text),
  };
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function bubbleSummary(lang, count, radius) {
  if (lang === "en") return `${plural(count, "bubble", "bubbles")}. Largest radius ${radius} px.`;
  return t(lang, "summaryBubble", { n: count, radius });
}

function finish(partial) {
  return {
    errors: [],
    notes: [],
    summary: "",
    aria: "",
    table: null,
    csv: [],
    draw: () => {},
    empty: false,
    ...partial,
  };
}

export function evaluate(tool, state, locale, lang) {
  try {
    if (tool === "pie") return evalPie(state, locale, lang);
    if (tool === "bar") return evalBar(state, locale, lang);
    if (tool === "line") return evalLine(state, locale, lang);
    if (tool === "word") return evalWord(state, locale, lang);
    if (tool === "venn") return evalVenn(state, locale, lang);
    if (tool === "scatter") return evalScatter(state, locale, lang);
    if (tool === "box") return evalBox(state, locale, lang);
    if (tool === "histogram") return evalHistogram(state, locale, lang);
    return evalBubble(state, locale, lang);
  } catch {
    return finish({
      errors: [t(lang, "fixChart")],
      empty: true,
      summary: t(lang, "fixChart"),
      aria: state.title || "Chart",
    });
  }
}

function evalPie(state, locale, lang) {
  const errors = [];
  const entries = [];
  const col = t(lang, "value");
  state.rows.forEach((row, index) => {
    if (blankRow(row)) return;
    const raw = String(row[1] ?? "").trim();
    const parsed = raw ? parseNumber(raw, locale) : { ok: false, reason: "empty", raw: "" };
    if (!parsed.ok) {
      errors.push(numError(parsed, index + 1, col, lang));
      return;
    }
    if (parsed.value < 0) {
      errors.push(t(lang, "pieNegative", { row: index + 1 }));
      return;
    }
    entries.push({
      name: String(row[0] ?? "").trim() || t(lang, "blank"),
      value: parsed.value,
      row: index + 1,
      color: state.rowColors?.[index] || null,
    });
  });
  const decimals = Number(state.settings.decimals ?? 1);
  const result = computePie(entries, {
    decimals,
    exact100: !!state.settings.exact100,
    sort: state.settings.sort,
    otherThreshold: state.settings.otherOn ? Number(state.settings.otherPct) : null,
    otherLabel: t(lang, "other"),
  });
  if (result.errors?.some((error) => error.type === "limit")) errors.push(t(lang, "sliceLimit"));
  if (result.errors?.some((error) => error.type === "allZero")) errors.push(t(lang, "allZero"));
  const slices = (result.slices || []).map((slice, index) => {
    const color = slice.color || paletteColor(state.settings.palette, index);
    const percentText = formatPercent(slice.percent, locale, decimals);
    const parts = [];
    if (state.settings.showName) parts.push(slice.name);
    if (state.settings.showValue) parts.push(formatNumber(slice.value, locale, 2));
    if (state.settings.showPercent !== false) parts.push(percentText);
    return {
      ...slice,
      color,
      ink: textOn(color),
      label: parts.join(" "),
      legend: `${slice.name}: ${formatNumber(slice.value, locale, 2)} (${percentText})`,
      percentText,
      angleText: formatAngle(slice.angleDisplay, locale),
    };
  });
  const notes = baseNotes(state, lang, [
    ...((result.notes || []).filter((note) => note.type === "merged").map((note) => t(lang, "merged", { n: note.count, name: note.name }))),
    t(lang, "coloursNote"),
    t(lang, "percentNote"),
  ]);
  const headers = [t(lang, "name"), t(lang, "value"), t(lang, "percent"), t(lang, "angle")];
  const tableRows = slices.map((slice) => [slice.name, formatNumber(slice.value, locale, 2), slice.percentText, slice.angleText]);
  const total = result.total > 0 ? [
    t(lang, "total"),
    formatNumber(result.total, locale, 2),
    formatPercent(100, locale, decimals),
    "360°",
  ] : [t(lang, "total"), formatNumber(0, locale, 2), formatPercent(0, locale, decimals), "0°"];
  const largest = slices.slice().sort((a, b) => b.value - a.value)[0];
  const summary = slices.length && result.ok
    ? t(lang, "summaryPie", { total: formatNumber(result.total, locale, 2), name: largest.name, percent: largest.percentText })
    : "";
  const aria = `Pie chart, ${plural(slices.length, "slice", "slices")}${slices.map((slice) => `, ${slice.name} ${slice.percentText}`).join("")}`;
  const model = {
    title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
    slices, hole: state.settings.hole, start: state.settings.start, legend: state.settings.legend,
  };
  const csv = [headers, ...slices.map((slice) => [slice.name, slice.value, slice.percent, slice.angleDisplay]), [t(lang, "total"), result.total || 0, "", ""]];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionPie"), headers, tableRows, total),
    csv, empty: !result.ok || !slices.some((slice) => slice.value > 0),
    draw: (host) => drawPie(host, model),
  });
}

function readSeries(state, locale, lang, numericFrom) {
  const errors = [];
  const colName = t(lang, "value");
  const rows = [];
  state.rows.forEach((row, index) => {
    if (blankRow(row)) return;
    const values = [];
    for (let c = numericFrom; c < row.length; c++) {
      const raw = String(row[c] ?? "").trim();
      if (!raw) {
        values.push(null);
        continue;
      }
      const parsed = parseNumber(raw, locale);
      if (!parsed.ok) {
        errors.push(numError(parsed, index + 1, state.headers?.[c] || colName, lang));
        values.push(null);
        continue;
      }
      values.push(parsed.value);
    }
    rows.push({ name: String(row[0] ?? "").trim() || t(lang, "blank"), values, index });
  });
  return { errors, rows };
}

function evalBar(state, locale, lang) {
  const seriesCount = Math.max(1, (state.headers?.length || 2) - 1);
  const { errors, rows } = readSeries(state, locale, lang, 1);
  if (rows.length > 100) errors.push(t(lang, "catLimit"));
  if (seriesCount > 5) errors.push(t(lang, "seriesLimit"));
  const seriesNames = state.headers.slice(1, 1 + seriesCount);
  const computed = computeBar(rows.map((row) => ({ name: row.name, values: row.values.slice(0, seriesCount) })), {
    seriesNames,
    stacked: state.settings.mode === "stacked",
  });
  if (computed.errors?.some((error) => error.type === "stackedMix")) errors.push(t(lang, "stackedMix"));
  const colors = seriesNames.map((_, index) => seriesColor(state.settings, state.seriesColors, index));
  const drawn = (computed.rows || []).map((row) => ({ ...row, colors }));
  const headers = [state.headers[0] || t(lang, "category"), ...seriesNames];
  const tableRows = drawn.map((row) => [row.name, ...row.values.map((value) => (value == null ? t(lang, "blank") : formatNumber(value, locale, 2)))]);
  const totalVals = [t(lang, "total"), ...((computed.perSeries || []).map((series) => formatNumber(series.total, locale, 2)))];
  const high = computed.highest ? `${computed.highest.category} ${formatNumber(computed.highest.value, locale, 2)}` : t(lang, "blank");
  const low = computed.lowest ? `${computed.lowest.category} ${formatNumber(computed.lowest.value, locale, 2)}` : t(lang, "blank");
  const summary = computed.ok ? t(lang, "summaryBar", {
    total: formatNumber(computed.total, locale, 2),
    average: computed.average == null ? t(lang, "blank") : formatNumber(computed.average, locale, 2),
    high, low,
  }) : "";
  const axisNote = computed.axis ? t(lang, "axisNote", {
    min: formatNumber(computed.axis.min, locale, 2),
    max: formatNumber(computed.axis.max, locale, 2),
    step: formatFixedTrim(computed.axis.step, 4),
  }) : "";
  const notes = baseNotes(state, lang, [t(lang, "coloursNote"), t(lang, "percentNote"), axisNote].filter(Boolean));
  if (state.settings.orientation !== "horizontal" && rows.some((row) => row.name.length > 12)) notes.push(t(lang, "longNames"));
  const aria = `Bar chart, ${drawn.length} categories, total ${formatNumber(computed.total || 0, locale, 2)}`;
  const model = {
    title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
    rows: drawn, seriesNames, stacked: state.settings.mode === "stacked",
    horizontal: state.settings.orientation === "horizontal", showValues: !!state.settings.showValues,
    grid: state.settings.grid !== false, axis: computed.axis || { min: 0, max: 5, step: 1, ticks: [0, 1, 2, 3, 4, 5] },
    axisX: state.settings.axisX, axisY: state.settings.axisY, locale,
  };
  const csv = [headers, ...rows.map((row) => [row.name, ...row.values.map((value) => (value == null ? "" : value))])];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionBar"), headers, tableRows, totalVals),
    csv, empty: !computed.ok || !drawn.length,
    draw: (host) => { if (computed.ok) drawBar(host, model); },
  });
}

function evalLine(state, locale, lang) {
  const seriesCount = Math.max(1, (state.headers?.length || 2) - 1);
  const { errors, rows } = readSeries(state, locale, lang, 1);
  if (rows.length > 500) errors.push(t(lang, "pointLimit", { n: 500 }));
  const seriesNames = state.headers.slice(1, 1 + seriesCount);
  const computed = computeLine(rows.map((row) => ({ x: row.name, values: row.values.slice(0, seriesCount) })), {
    seriesNames, auto: state.settings.yStart === "auto",
  });
  const colors = seriesNames.map((_, index) => seriesColor(state.settings, state.seriesColors, index));
  const headers = [state.headers[0] || "X", ...seriesNames];
  const tableRows = (computed.series ? rows : []).map((row) => [row.name, ...row.values.slice(0, seriesCount).map((value) => (value == null ? t(lang, "blank") : formatNumber(value, locale, 2)))]);
  const summary = (computed.series || []).map((series) => t(lang, "summaryLine", {
    name: series.name,
    min: series.min == null ? t(lang, "blank") : formatNumber(series.min, locale, 2),
    max: series.max == null ? t(lang, "blank") : formatNumber(series.max, locale, 2),
    average: series.average == null ? t(lang, "blank") : formatNumber(series.average, locale, 2),
    change: series.change == null ? t(lang, "blank") : `${series.change > 0 ? "+" : ""}${formatNumber(series.change, locale, 2)}`,
  })).join(" ");
  const axisNote = computed.axis ? t(lang, "axisNote", {
    min: formatNumber(computed.axis.min, locale, 2),
    max: formatNumber(computed.axis.max, locale, 2),
    step: formatFixedTrim(computed.axis.step, 4),
  }) : "";
  const notes = baseNotes(state, lang, [axisNote].filter(Boolean));
  const aria = `Line chart, ${plural(rows.length, "point", "points")}`;
  const model = {
    title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
    labels: rows.map((row) => row.name),
    series: (computed.series || []).map((series, index) => ({ ...series, color: colors[index] })),
    showPoints: state.settings.showPoints !== false, grid: state.settings.grid !== false,
    axis: computed.axis, axisX: state.settings.axisX, axisY: state.settings.axisY,
  };
  const csv = [headers, ...rows.map((row) => [row.name, ...row.values.map((value) => (value == null ? "" : value))])];
  const total = [t(lang, "total"), ...(computed.series || []).map((series) => formatNumber(series.values.filter((value) => value != null).reduce((sum, value) => sum + value, 0), locale, 2))];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionLine"), headers, tableRows, total),
    csv, empty: !computed.ok || !rows.length,
    draw: (host) => { if (computed.ok) drawLine(host, model); },
  });
}

function evalWord(state, locale, lang) {
  const errors = [];
  const stopExtra = String(state.settings.stopText || "").split(/\n/).map((word) => word.trim()).filter(Boolean);
  const builtin = new Set(STOPWORDS[lang] || STOPWORDS.en);
  const extraIgnore = [];
  const unignore = [];
  if (stopExtra.length) {
    const chosen = new Set(stopExtra.map((word) => state.settings.lowercase === false ? word : word.toLocaleLowerCase()));
    for (const word of chosen) if (!builtin.has(word)) extraIgnore.push(word);
    for (const word of builtin) if (!chosen.has(word)) unignore.push(word);
  }
  const source = state.mode === "list" ? frequenciesFromList(state.listText || "", { locale, lowercase: state.settings.lowercase !== false })
    : wordFrequencies(state.text || "", {
      lang, ignoreCommon: state.settings.ignoreCommon !== false, minLength: Number(state.settings.minLength) || 1,
      lowercase: state.settings.lowercase !== false, extraIgnore, unignore,
    });
  if (!source.ok) errors.push(...(source.errors || []).map((error) => error.message));
  const words = source.words || [];
  const maxWords = Math.min(300, Math.max(1, Number(state.settings.maxWords) || 100));
  const colors = Array.from({ length: 12 }, (_, i) => paletteColor(state.settings.palette, i));
  const notes = baseNotes(state, lang, [t(lang, "coloursNote")]);
  const headers = [t(lang, "word"), t(lang, "count")];
  const tableRows = words.map((word) => [word.word, formatNumber(word.count, locale, 2)]);
  const totalCount = words.reduce((sum, word) => sum + word.count, 0);
  const top = words[0];
  const summary = top ? t(lang, "summaryWord", { n: words.length, word: top.word, count: formatNumber(top.count, locale, 2) }) : "";
  const shownWords = Math.min(words.length, maxWords);
  const aria = `Word cloud, ${plural(shownWords, "word", "words")}`;
  const csv = [headers, ...words.map((word) => [word.word, word.count])];
  let shown = Math.min(words.length, maxWords);
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionWord"), headers, tableRows, [t(lang, "total"), formatNumber(totalCount, locale, 2)]),
    csv, empty: !words.length,
    draw(host) {
      const info = drawWordCloud(host, {
        title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
        words, colors, vertical: !!state.settings.vertical, maxWords,
      });
      shown = info.shown;
      return info;
    },
    syncSummary(info) {
      if (!top || !info || !Number.isFinite(info.shown)) return;
      this.summary = t(lang, "summaryWord", { n: info.shown, word: top.word, count: formatNumber(top.count, locale, 2) });
    },
    afterDraw(info) {
      if (info && info.shown < info.total) return [t(lang, "showing", { x: info.shown, y: info.total })];
      return [];
    },
  });
}

function linesOf(text) {
  return String(text ?? "").split(/\n/).map((line) => line.trim()).filter(Boolean);
}

function evalVenn(state, locale, lang) {
  const errors = [];
  const settings = state.settings;
  if (settings.vennMode === "counts") {
    const keys = (state.sets || []).length >= 3
      ? ["onlyA", "onlyB", "onlyC", "onlyAB", "onlyAC", "onlyBC", "all"]
      : ["onlyA", "onlyB", "both"];
    const countValues = {};
    const numeric = [];
    keys.forEach((key) => {
      const raw = String(state.counts?.[key] ?? "").trim();
      const parsed = raw ? parseNumber(raw, locale) : { ok: true, value: 0 };
      if (!parsed.ok) errors.push(numError(parsed, key, t(lang, "count"), lang));
      countValues[key] = parsed.ok ? parsed.value : 0;
      numeric.push(countValues[key]);
    });
    const names = (state.sets || []).map((set) => set.name);
    const union = sumCounts(numeric);
    const headers = [t(lang, "region"), t(lang, "count")];
    const labels = regionLabels(names, lang);
    const tableRows = keys.map((key) => [labels[key] || key, formatNumber(countValues[key], locale, 2)]);
    const colors = [0, 1, 2].map((i) => paletteColor(settings.palette, i));
    const aria = `Venn diagram, union ${union}`;
    return finish({
      errors, notes: baseNotes(state, lang), summary: t(lang, "summaryVenn", { n: formatNumber(union, locale, 2) }), aria,
      table: tableModel(t(lang, "captionVenn"), headers, tableRows, [t(lang, "union"), formatNumber(union, locale, 2)]),
      csv: [headers, ...keys.map((key) => [labels[key] || key, countValues[key]])],
      regions: null,
      draw: (host) => drawVenn(host, { title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(settings), background: settings.background, names, colors, setCount: names.length, regions: {}, counts: true, countValues }),
    });
  }
  const sets = (state.sets || []).slice(0, 3).map((set) => ({ name: set.name || "Set", items: linesOf(set.text) }));
  const computed = computeVenn(sets, { caseInsensitive: settings.caseFold !== false });
  if (!computed.ok) errors.push(...(computed.errors || []).map((error) => error.message || t(lang, "setLimit")));
  const names = computed.names || sets.map((set) => set.name);
  const regions = computed.regions || {};
  const labels = regionLabels(names, lang);
  const keys = Object.keys(regions);
  const headers = [t(lang, "region"), t(lang, "count"), t(lang, "items")];
  const tableRows = keys.map((key) => [labels[key] || key, String(regions[key].length), regions[key].join(", ")]);
  const colors = [0, 1, 2].map((i) => paletteColor(settings.palette, i));
  const aria = `Venn diagram, union ${computed.union || 0}`;
  return finish({
    errors, notes: baseNotes(state, lang), summary: t(lang, "summaryVenn", { n: String(computed.union || 0) }), aria,
    table: tableModel(t(lang, "captionVenn"), headers, tableRows, [t(lang, "union"), String(computed.union || 0), ""]),
    csv: [headers, ...keys.map((key) => [labels[key] || key, regions[key].length, regions[key].join("; ")])],
    lists: keys.map((key) => ({ title: labels[key] || key, items: regions[key] })),
    draw: (host) => drawVenn(host, {
      title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(settings), background: settings.background,
      names, colors, setCount: computed.setCount || sets.length, regions, counts: false,
    }),
  });
}

function regionLabels(names, lang) {
  const [a, b, c] = names;
  return {
    onlyA: t(lang, "onlyA", { a }),
    onlyB: t(lang, "onlyB", { b }),
    onlyC: t(lang, "onlyC", { c }),
    both: t(lang, "both", { a, b }),
    onlyAB: t(lang, "onlyAB", { a, b }),
    onlyAC: t(lang, "onlyAC", { a, c }),
    onlyBC: t(lang, "onlyBC", { b, c }),
    all: t(lang, "allThree"),
  };
}

function evalScatter(state, locale, lang) {
  const errors = [];
  let skipped = 0;
  const points = [];
  state.rows.forEach((row, index) => {
    if (blankRow(row)) return;
    const xs = String(row[0] ?? "").trim();
    const ys = String(row[1] ?? "").trim();
    if (!xs || !ys) { skipped += 1; return; }
    const x = parseNumber(xs, locale);
    const y = parseNumber(ys, locale);
    if (!x.ok || !y.ok) {
      if (!x.ok && x.reason !== "text" && x.reason !== "empty") errors.push(numError(x, index + 1, "X", lang));
      else if (!y.ok && y.reason !== "text" && y.reason !== "empty") errors.push(numError(y, index + 1, "Y", lang));
      else skipped += 1;
      return;
    }
    points.push({ x: x.value, y: y.value, name: String(row[2] ?? "").trim() });
  });
  if (points.length > 2000) errors.push(t(lang, "pointLimit", { n: 2000 }));
  const computed = computeScatter(points, { auto: state.settings.yStart === "auto" });
  const notes = baseNotes(state, lang);
  if (skipped === 1) notes.push(t(lang, "skippedRow", { n: 1 }));
  else if (skipped > 1) notes.push(t(lang, "skippedRows", { n: skipped }));
  if (state.settings.trend && computed.line?.message) errors.push(computed.line.message);
  if (state.settings.trend && computed.line?.r2Message) notes.push(computed.line.r2Message);
  const color = paletteColor(state.settings.palette, 0);
  const headers = [state.headers?.[0] || "X", state.headers?.[1] || "Y", state.headers?.[2] || t(lang, "name")];
  const tableRows = points.map((point) => [formatNumber(point.x, locale, 3), formatNumber(point.y, locale, 3), point.name || t(lang, "blank")]);
  const summary = [
    t(lang, "summaryScatter", { n: points.length, mx: formatNumber(computed.meanX || 0, locale, 3), my: formatNumber(computed.meanY || 0, locale, 3) }),
    state.settings.trend && computed.line?.ok ? computed.line.equation : "",
    state.settings.trend && computed.line?.r2Text ? `R² = ${computed.line.r2Text}` : "",
  ].filter(Boolean).join(" ");
  const aria = `Scatter plot, ${plural(points.length, "point", "points")}`;
  const model = {
    title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
    points, xAxis: computed.xAxis, yAxis: computed.yAxis, color, grid: state.settings.grid !== false,
    line: state.settings.trend ? computed.line : null,
    axisX: state.settings.axisX, axisY: state.settings.axisY,
  };
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionScatter"), headers, tableRows, [t(lang, "total"), String(points.length), ""]),
    csv: [headers, ...points.map((point) => [point.x, point.y, point.name || ""])],
    empty: !points.length,
    draw: (host) => drawScatter(host, model),
  });
}

function evalBox(state, locale, lang) {
  const errors = [];
  const width = Math.max(1, state.headers?.length || 1);
  let skipped = 0;
  const groups = [];
  for (let col = 0; col < width; col++) {
    const values = [];
    state.rows.forEach((row) => {
      const raw = String(row[col] ?? "").trim();
      if (!raw) return;
      const parsed = parseNumber(raw, locale);
      if (!parsed.ok) {
        if (parsed.reason === "text") skipped += 1;
        else errors.push(numError(parsed, values.length + 1, state.headers[col] || t(lang, "value"), lang));
        return;
      }
      values.push(parsed.value);
    });
    groups.push({ name: state.headers[col] || `Group ${col + 1}`, values, skipped });
  }
  const computed = computeBox(groups, { method: state.settings.method });
  for (const error of computed.errors || []) {
    if (error.type === "need2") errors.push(t(lang, "needGroup", { name: error.group || "" }));
    else if (error.message) errors.push(error.message);
  }
  const notes = baseNotes(state, lang);
  if (skipped) notes.push(t(lang, "skippedCells", { n: skipped }));
  const headers = [t(lang, "name"), t(lang, "min"), t(lang, "q1"), t(lang, "median"), t(lang, "q3"), t(lang, "max"), t(lang, "mean"), t(lang, "outlier")];
  const good = (computed.groups || []).filter((group) => group.ok);
  const tableRows = good.map((group) => [
    group.name,
    formatNumber(group.min, locale, 3),
    formatNumber(group.q1, locale, 3),
    formatNumber(group.median, locale, 3),
    formatNumber(group.q3, locale, 3),
    formatNumber(group.max, locale, 3),
    formatNumber(group.mean, locale, 3),
    group.outliers?.length ? group.outliers.map((value) => formatNumber(value, locale, 3)).join(", ") : t(lang, "blank"),
  ]);
  const summary = good.map((group) => t(lang, "summaryBox", {
    name: group.name,
    min: formatNumber(group.min, locale, 3),
    q1: formatNumber(group.q1, locale, 3),
    median: formatNumber(group.median, locale, 3),
    q3: formatNumber(group.q3, locale, 3),
    max: formatNumber(group.max, locale, 3),
    mean: formatNumber(group.mean, locale, 3),
  })).join(" ");
  const colors = good.map((_, index) => seriesColor(state.settings, state.seriesColors, index));
  const aria = `Box plot, ${good.length} groups`;
  const csv = [headers, ...good.map((group) => [group.name, group.min, group.q1, group.median, group.q3, group.max, group.mean, (group.outliers || []).join("; ")])];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionBox"), headers, tableRows, [t(lang, "total"), String(good.reduce((sum, group) => sum + group.n, 0)), "", "", "", "", "", ""]),
    csv, empty: !good.length,
    draw: (host) => drawBox(host, {
      title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
      groups: good, colors, showMean: state.settings.showMean !== false, showOutliers: state.settings.showOutliers !== false,
      horizontal: state.settings.orientation === "horizontal",
    }),
  });
}

function evalHistogram(state, locale, lang) {
  const errors = [];
  let skipped = 0;
  const values = [];
  state.rows.forEach((row, index) => {
    const raw = String(row[0] ?? "").trim();
    if (!raw) return;
    const parsed = parseNumber(raw, locale);
    if (!parsed.ok) {
      if (parsed.reason === "text") skipped += 1;
      else errors.push(numError(parsed, index + 1, state.headers?.[0] || t(lang, "value"), lang));
      return;
    }
    values.push(parsed.value);
  });
  const widthRaw = String(state.settings.binWidth ?? "").trim();
  const startRaw = String(state.settings.start ?? "").trim();
  const options = {};
  if (widthRaw) {
    const parsed = parseNumber(widthRaw, locale);
    if (!parsed.ok || !(parsed.value > 0)) errors.push(t(lang, "widthError"));
    else options.binWidth = parsed.value;
  }
  if (startRaw) {
    const parsed = parseNumber(startRaw, locale);
    if (parsed.ok) options.start = parsed.value;
    else errors.push(numError(parsed, 1, t(lang, "binStart"), lang));
  }
  const computed = values.length ? computeHistogram(values, options) : { ok: false, bins: [], errors: [] };
  if (computed.errors?.some((error) => error.type === "bins")) errors.push(t(lang, "binLimit"));
  const notes = baseNotes(state, lang, [t(lang, "percentNote")]);
  if (skipped) notes.push(t(lang, "skippedCells", { n: skipped }));
  if (computed.below) notes.push(t(lang, "belowStart", { n: computed.below }));
  const bins = computed.bins || [];
  const headers = [t(lang, "range"), t(lang, "count"), t(lang, "percent")];
  const tableRows = bins.map((bin) => {
    const range = bin.equal ? formatNumber(bin.lo, locale, 2) : `${formatNumber(bin.lo, locale, 2)} – ${formatNumber(bin.hi, locale, 2)}`;
    return [range, String(bin.count), formatPercent(bin.percent || 0, locale, 1)];
  });
  const summary = computed.ok ? t(lang, "summaryHist", { n: computed.n, bins: bins.length }) : "";
  const color = paletteColor(state.settings.palette, 0);
  const aria = `Histogram, ${computed.n || 0} numbers, ${bins.length} bins`;
  const csv = [headers, ...bins.map((bin) => [`${bin.lo} to ${bin.hi}`, bin.count, roundDigits(bin.percent || 0, 1)])];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionHist"), headers, tableRows, [t(lang, "total"), String(computed.included || computed.n || 0), "100%"]),
    csv, empty: !computed.ok,
    draw: (host) => { if (computed.ok) drawHistogram(host, { title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background, bins, color, locale, show: state.settings.show || "counts" }); },
  });
}

function evalBubble(state, locale, lang) {
  const errors = [];
  let skipped = 0;
  const points = [];
  state.rows.forEach((row, index) => {
    if (blankRow(row)) { return; }
    const xs = String(row[0] ?? "").trim();
    const ys = String(row[1] ?? "").trim();
    const ss = String(row[2] ?? "").trim();
    if (!xs && !ys && !ss) return;
    if (!xs || !ys || !ss) { skipped += 1; return; }
    const x = parseNumber(xs, locale);
    const y = parseNumber(ys, locale);
    const size = parseNumber(ss, locale);
    if (!x.ok) { errors.push(numError(x, index + 1, "X", lang)); return; }
    if (!y.ok) { errors.push(numError(y, index + 1, "Y", lang)); return; }
    if (!size.ok) { errors.push(numError(size, index + 1, t(lang, "size"), lang)); return; }
    if (!(size.value > 0)) { errors.push(t(lang, "sizeError", { row: index + 1 })); return; }
    points.push({ x: x.value, y: y.value, size: size.value, name: String(row[3] ?? "").trim(), row: index + 1 });
  });
  if (points.length > 200) errors.push(t(lang, "pointLimit", { n: 200 }));
  const maxRadius = Math.max(8, Math.min(120, Number(state.settings.maxRadius) || 40));
  const computed = points.length ? computeBubble(points, { maxRadius, auto: state.settings.yStart === "auto" }) : { ok: false, points: [], errors: [] };
  for (const error of computed.errors || []) if (error.message) errors.push(error.message);
  const notes = baseNotes(state, lang);
  if (skipped) notes.push(t(lang, "skippedRows", { n: skipped }));
  const drawn = (computed.points || []).map((point, index) => {
    const color = paletteColor(state.settings.palette, index);
    return { ...point, color, ink: textOn(color) };
  });
  const headers = ["X", "Y", t(lang, "size"), t(lang, "name"), t(lang, "radius")];
  const tableRows = drawn.map((point) => [
    formatNumber(point.x, locale, 2),
    formatNumber(point.y, locale, 2),
    formatNumber(point.size, locale, 2),
    point.name || t(lang, "blank"),
    formatFixedTrim(point.radius, 2),
  ]);
  const summary = drawn.length ? bubbleSummary(lang, drawn.length, formatFixedTrim(Math.max(...drawn.map((point) => point.radius)), 2)) : "";
  const xAxis = bubbleDisplayAxis(drawn.map((point) => point.x), maxRadius);
  const yAxis = bubbleDisplayAxis(drawn.map((point) => point.y), maxRadius);
  const axisLine = (axis) => t(lang, "axisNote", {
    min: formatNumber(axis.min, locale, 2),
    max: formatNumber(axis.max, locale, 2),
    step: formatFixedTrim(axis.step, 4),
  });
  const axisNote = xAxis && yAxis
    ? (xAxis.min === yAxis.min && xAxis.max === yAxis.max && xAxis.step === yAxis.step ? axisLine(xAxis) : `${axisLine(xAxis)} ${axisLine(yAxis)}`)
    : "";
  if (axisNote) notes.push(axisNote);
  const aria = `Bubble chart, ${plural(drawn.length, "bubble", "bubbles")}`;
  const csv = [headers, ...drawn.map((point) => [point.x, point.y, point.size, point.name || "", point.radius])];
  return finish({
    errors, notes, summary, aria,
    table: tableModel(t(lang, "captionBubble"), headers, tableRows, [t(lang, "total"), String(drawn.length), "", "", ""]),
    csv, empty: !computed.ok || !drawn.length,
    draw: (host) => {
      if (!computed.ok) return;
      drawBubble(host, {
        title: state.title, subtitle: state.subtitle, aria, fontFamily: fontOf(state.settings), background: state.settings.background,
        points: drawn, xAxis, yAxis, showNames: state.settings.showNames !== false,
        grid: state.settings.grid !== false, axisX: state.settings.axisX, axisY: state.settings.axisY,
        zeroBase: state.settings.yStart !== "auto",
      });
    },
  });
}

export function canonicalSnapshot(tool, state, locale) {
  const snap = {
    v: 1,
    tool,
    title: state.title || "",
    subtitle: state.subtitle || "",
    settings: { ...state.settings },
  };
  if (tool === "word") {
    snap.mode = state.mode;
    snap.text = state.text || "";
    snap.listText = state.listText || "";
    return snap;
  }
  if (tool === "venn") {
    snap.sets = (state.sets || []).map((set) => ({ name: set.name, text: set.text }));
    snap.counts = { ...state.counts };
    return snap;
  }
  const numericCols = numericColumns(tool, state.headers?.length || 0);
  snap.headers = (state.headers || []).slice();
  snap.rows = (state.rows || []).map((row) => row.map((cell, index) => {
    if (!numericCols.has(index)) return String(cell ?? "");
    const raw = String(cell ?? "").trim();
    if (!raw) return "";
    const parsed = parseNumber(raw, locale);
    return parsed.ok ? canonicalNumber(parsed.value) : raw;
  }));
  snap.rowColors = (state.rowColors || []).slice();
  snap.seriesColors = (state.seriesColors || []).slice();
  return snap;
}

function numericColumns(tool, width) {
  if (tool === "pie") return new Set([1]);
  if (tool === "scatter") return new Set([0, 1]);
  if (tool === "bubble") return new Set([0, 1, 2]);
  if (tool === "histogram" || tool === "box") return new Set(Array.from({ length: width }, (_, i) => i));
  const set = new Set();
  for (let i = 1; i < width; i++) set.add(i);
  return set;
}

function cellFromSnapshot(cell, numeric, locale) {
  const text = String(cell ?? "");
  if (!numeric) return text;
  const value = parseCanonical(text.trim());
  if (value == null) return text;
  return formatNumber(value, locale === "de" ? "de" : "en", 6);
}

export function applySnapshot(tool, data, locale = "en") {
  const next = exampleState(tool);
  next.title = data.title ?? next.title;
  next.subtitle = data.subtitle ?? "";
  next.settings = { ...defaultSettings(tool), ...(data.settings || {}) };
  if (tool === "word") {
    next.mode = data.mode === "list" ? "list" : "text";
    next.text = data.text || "";
    next.listText = data.listText || "";
    return next;
  }
  if (tool === "venn") {
    if (Array.isArray(data.sets)) next.sets = data.sets.map((set) => ({ name: set.name || "", text: set.text || "" }));
    if (data.counts) next.counts = { ...next.counts, ...data.counts };
    return next;
  }
  if (Array.isArray(data.headers)) next.headers = data.headers.map((cell) => String(cell ?? ""));
  if (Array.isArray(data.rows)) {
    const width = Math.max(next.headers.length, ...data.rows.map((row) => (Array.isArray(row) ? row.length : 0)), 0);
    const numeric = numericColumns(tool, width);
    next.rows = data.rows.map((row) => (Array.isArray(row)
      ? row.map((cell, index) => cellFromSnapshot(cell, numeric.has(index), locale))
      : []));
  }
  next.rowColors = Array.isArray(data.rowColors) ? data.rowColors.slice() : next.rows.map(() => null);
  next.seriesColors = Array.isArray(data.seriesColors) ? data.seriesColors.slice() : [];
  return next;
}
