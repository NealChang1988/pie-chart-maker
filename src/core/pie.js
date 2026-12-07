/**
 * Pie slices: merge duplicate names, percentages, angles, optional "Other".
 */

import { round9, roundDigits } from "./parse-numbers.js";

function largestRemainder(values, decimals) {
  const total = values.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return values.map(() => 0);
  const scale = 100 * 10 ** decimals;
  const raw = values.map((v) => (v / total) * scale);
  const floors = raw.map((r) => Math.floor(round9(r) + 1e-9));
  let left = Math.round(scale - floors.reduce((s, v) => s + v, 0));
  const order = raw.map((r, i) => ({ i, frac: round9(r) - floors[i] }));
  order.sort((a, b) => b.frac - a.frac || a.i - b.i);
  const units = floors.slice();
  let guard = 0;
  while (left > 0 && guard < scale + 5) {
    units[order[guard % order.length].i] += 1;
    left -= 1;
    guard += 1;
  }
  const div = 10 ** decimals;
  return units.map((u) => u / div);
}

export function computePie(rows, options = {}) {
  const decimals = options.decimals ?? 1;
  const otherLabel = options.otherLabel || "Other";
  const errors = [];
  const notes = [];
  const list = Array.isArray(rows) ? rows : [];

  for (const row of list) {
    if (typeof row.value === "number" && row.value < 0) {
      errors.push({
        type: "negative",
        row: row.row,
        message: `Pie charts can't show negative numbers. Row ${row.row} is negative.`,
      });
    }
  }
  if (errors.length) {
    return { ok: false, errors, notes, slices: [], total: 0, decimals };
  }

  const groups = new Map();
  const order = [];
  for (const row of list) {
    const name = String(row.name ?? "").trim();
    const key = name.toLowerCase();
    if (!groups.has(key)) {
      groups.set(key, { name, value: 0, count: 0 });
      order.push(key);
    }
    const group = groups.get(key);
    group.value += Number(row.value) || 0;
    group.count += 1;
  }
  for (const group of groups.values()) {
    if (group.count >= 2) {
      notes.push({
        type: "merged",
        count: group.count,
        name: group.name,
        message: `Merged ${group.count} rows named ${group.name}`,
      });
    }
  }

  let slices = order.map((key) => ({ ...groups.get(key) }));
  if (slices.length > 50) {
    return {
      ok: false,
      errors: [{
        type: "limit",
        limit: 50,
        count: slices.length,
        message: `This pie chart can show 50 slices at most. You have ${slices.length}. Remove ${slices.length - 50}.`,
      }],
      notes,
      slices: [],
      total: 0,
      decimals,
    };
  }

  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (!(total > 0)) {
    return {
      ok: false,
      errors: [{
        type: "allZero",
        message: "Enter at least one number greater than 0.",
      }],
      notes,
      slices: slices.map((slice) => ({
        ...slice,
        percent: 0,
        percentExact: 0,
        angle: 0,
        angleDisplay: 0,
      })),
      total: 0,
      decimals,
    };
  }

  if (options.otherThreshold != null && options.otherThreshold !== false) {
    const threshold = Number(options.otherThreshold);
    const small = slices.filter((slice) => slice.value > 0 && (slice.value / total) * 100 < threshold);
    if (small.length >= 2) {
      const keep = slices.filter((slice) => !small.includes(slice));
      const otherValue = small.reduce((sum, slice) => sum + slice.value, 0);
      keep.push({
        name: otherLabel,
        value: otherValue,
        count: small.length,
        isOther: true,
      });
      slices = keep;
      notes.push({ type: "other", count: small.length, message: `Combined ${small.length} small slices into ${otherLabel}` });
    }
  }

  if (options.sort === "largest") {
    slices = slices.map((slice, index) => ({ slice, index }))
      .sort((a, b) => b.slice.value - a.slice.value || a.index - b.index)
      .map((item) => item.slice);
  }

  const grand = slices.reduce((sum, slice) => sum + slice.value, 0);
  for (const slice of slices) {
    slice.percentExact = grand > 0 ? (slice.value / grand) * 100 : 0;
    slice.angle = grand > 0 ? (slice.value / grand) * 360 : 0;
    slice.angleDisplay = roundDigits(slice.angle, 1);
  }

  const percents = options.exact100
    ? largestRemainder(slices.map((slice) => slice.value), decimals)
    : slices.map((slice) => roundDigits(slice.percentExact, decimals));
  slices.forEach((slice, index) => {
    slice.percent = percents[index];
  });

  return { ok: true, errors: [], notes, slices, total: round9(grand), decimals };
}
