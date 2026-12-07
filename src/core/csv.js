/**
 * CSV parse and export. Exports use UTF-8 BOM, CRLF, and a formula guard.
 */

export function parseCsvLine(line, delimiter) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delimiter) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/** Split CSV text into rows. Quoted fields may contain commas and line breaks. */
export function parseCsv(text, delimiter) {
  let s = String(text ?? "");
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  if (!s.trim()) return [];
  const rows = [];
  let cur = "";
  let row = [];
  let inQuotes = false;
  const delim = delimiter || detectDelimiter(s);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += c;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      continue;
    }
    if (c === delim) {
      row.push(cur.trim());
      cur = "";
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cur.trim());
      cur = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      continue;
    }
    cur += c;
  }
  row.push(cur.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}

function detectDelimiter(s) {
  const sample = s.split(/\r?\n/).slice(0, 8).join("\n");
  const commas = (sample.match(/,/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const tabs = (sample.match(/\t/g) || []).length;
  if (tabs > commas && tabs > semis) return "\t";
  if (semis > commas) return ";";
  return ",";
}

function guardText(value) {
  const s = value == null ? "" : String(value);
  if (/^[=+\-@\t]/.test(s)) return `'${s}`;
  return s;
}

function quoteCell(value, { text }) {
  let s = text ? guardText(value) : value == null ? "" : String(value);
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {Array<Array<string|number|null|{value:any, text?:boolean}>>} matrix
 */
export function toCsv(matrix) {
  const lines = matrix.map((row) => row.map((cell) => {
    if (cell && typeof cell === "object" && "value" in cell) {
      const text = cell.text != null ? cell.text : typeof cell.value !== "number";
      return quoteCell(cell.value, { text });
    }
    const text = typeof cell !== "number";
    return quoteCell(cell, { text });
  }).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function slugifyTitle(title, fallback) {
  const raw = String(title ?? "").trim().toLowerCase();
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || fallback;
}
