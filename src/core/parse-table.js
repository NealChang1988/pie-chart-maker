/**
 * Turn pasted spreadsheet text into a rectangular array of strings.
 */

import { parseNumber } from "./parse-numbers.js";
import { parseCsv, parseCsvLine } from "./csv.js";

function splitLines(text) {
  const normalized = String(text ?? "")
    .replace(/[\u00a0\u3000]/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  let body = normalized;
  if (body.endsWith("\n")) body = body.slice(0, -1);
  if (!body) return { lines: [], skippedEmpty: 0 };
  const parts = body.split("\n");
  const lines = [];
  let skippedEmpty = 0;
  for (const part of parts) {
    if (part.trim() === "") skippedEmpty += 1;
    else lines.push(part.trim());
  }
  return { lines, skippedEmpty };
}

function cleanName(s) {
  return s.trim().replace(/^["'`]+|["'`]+$/g, "").trim();
}

function splitEarliest(line, locale) {
  const trimmed = line.trim();
  const whole = parseNumber(trimmed, locale);
  if (whole.ok) return [trimmed];
  const re = /[,;:]|\s+/g;
  let match;
  while ((match = re.exec(line))) {
    const rest = line.slice(match.index + match[0].length).trim();
    if (!rest) continue;
    const parsed = parseNumber(rest, locale);
    if (parsed.ok || parsed.reason === "decimals" || parsed.reason === "range") {
      const name = cleanName(line.slice(0, match.index));
      return name ? [name, rest] : [rest];
    }
  }
  const fallback = line.match(/^([^,;:]+?)\s*[,;:]\s*(\S(?:.*\S)?)\s*$/);
  if (fallback) return [cleanName(fallback[1]), fallback[2].trim()];
  return [cleanName(line)];
}

function numericWhitespace(lines, locale) {
  const rows = whitespaceTable(lines);
  if (!rows) return null;
  if (!rows.every((row) => row.every((cell) => parseNumber(cell, locale).ok))) return null;
  return rows;
}

function whitespaceTable(lines) {
  const rows = lines.map((line) => line.trim().split(/\s+/));
  if (!rows.length) return null;
  const width = rows[0].length;
  if (width < 2) return null;
  if (!rows.every((row) => row.length === width)) return null;
  return rows;
}

/** Space-separated rows whose first line is labels, such as "Name Value". */
function headerWhitespace(lines, locale) {
  if (lines.some((line) => /[,;:]/.test(line))) return null;
  const rows = whitespaceTable(lines);
  if (!rows) return null;
  const valueCols = [];
  for (let i = 1; i < rows[0].length; i++) valueCols.push(i);
  if (!detectHeader(rows, valueCols, locale)) return null;
  return rows;
}

function consistentCsv(lines, delimiter) {
  const parsed = lines.map((line) => parseCsvLine(line, delimiter));
  if (!parsed.length) return null;
  const width = parsed[0].length;
  if (width < 2) return null;
  if (parsed.every((row) => row.length === width)) return parsed;
  return null;
}

/**
 * @param {string} text
 * @param {{locale?: string, multiSeries?: boolean}} [options]
 * @returns {{rows: string[][], skippedEmpty: number, mode: string}}
 */
function quotedTable(text) {
  const raw = String(text ?? "");
  const tabular = raw.includes("\t") || raw.includes(";") || raw.includes('"');
  if (!tabular) return null;
  const rows = parseCsv(raw);
  if (rows.length < 1) return null;
  const width = rows[0].length;
  if (width < 2) return null;
  if (!rows.every((row) => row.length === width)) return null;
  const sample = raw.split(/\r?\n/).slice(0, 8).join("\n");
  const commas = (sample.match(/,/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const tabs = (sample.match(/\t/g) || []).length;
  const mode = tabs > commas && tabs > semis ? "tab" : semis > commas ? "csv-semi" : "csv";
  return { rows, mode };
}

export function parseBlock(text, options = {}) {
  const locale = options.locale === "de" ? "de" : "en";
  const quoted = quotedTable(text);
  const { lines, skippedEmpty } = splitLines(text);
  if (quoted) return { rows: quoted.rows, skippedEmpty, mode: quoted.mode };
  if (!lines.length) return { rows: [], skippedEmpty, mode: "empty" };

  if (lines.some((line) => line.includes("\t"))) {
    return {
      rows: lines.map((line) => line.split("\t").map((cell) => cell.trim())),
      skippedEmpty,
      mode: "tab",
    };
  }

  if (options.multiSeries) {
    const comma = consistentCsv(lines, ",");
    const semi = consistentCsv(lines, ";");
    if (comma && (!semi || comma[0].length >= semi[0].length)) {
      return { rows: comma, skippedEmpty, mode: "csv" };
    }
    if (semi) return { rows: semi, skippedEmpty, mode: "csv-semi" };
    const spaced = numericWhitespace(lines, locale);
    if (spaced) return { rows: spaced, skippedEmpty, mode: "space" };
  }

  const headed = headerWhitespace(lines, locale);
  if (headed) return { rows: headed, skippedEmpty, mode: "space-header" };

  return {
    rows: lines.map((line) => splitEarliest(line, locale)),
    skippedEmpty,
    mode: "earliest",
  };
}

function countsAsNumber(parsed) {
  return parsed.ok || parsed.reason === "decimals" || parsed.reason === "range";
}

/**
 * The first row is a header when its value cells are not numbers at all and a
 * later row has a number in one of those columns. Too many decimal places or
 * a value past the size limit is still a number, so that row stays as data.
 */
export function detectHeader(rows, valueColumns, locale = "en") {
  if (!rows || rows.length < 2) return false;
  const loc = locale === "de" ? "de" : "en";
  const first = rows[0];
  const rest = rows.slice(1);
  let sawText = false;
  let sawLaterNumber = false;
  for (const col of valueColumns) {
    const head = (first[col] ?? "").trim();
    if (head) {
      const parsed = parseNumber(head, loc);
      if (countsAsNumber(parsed)) return false;
      sawText = true;
    }
    if (rest.some((row) => {
      const cell = (row[col] ?? "").trim();
      return cell && parseNumber(cell, loc).ok;
    })) sawLaterNumber = true;
  }
  return sawText && sawLaterNumber;
}

export function valueColumnsForWidth(width, firstIsName) {
  const start = firstIsName ? 1 : 0;
  const cols = [];
  for (let i = start; i < width; i++) cols.push(i);
  return cols;
}

export function hadCurrencyOrPercent(text) {
  return /[$€£¥￥％%]|円|\b(?:USD|EUR|GBP|JPY|CNY)\b/i.test(String(text ?? ""));
}
