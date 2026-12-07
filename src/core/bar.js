/**
 * Bar summaries and the value used to size the axis.
 */

import { niceAxis } from "./ticks.js";

export function computeBar(categories, options = {}) {
  const cats = Array.isArray(categories) ? categories : [];
  const seriesNames = options.seriesNames?.length
    ? options.seriesNames.slice()
    : [];
  if (cats.length > 100) {
    return {
      ok: false,
      errors: [{
        type: "limit",
        message: "Bar graphs can show 100 categories at most. Remove extra rows.",
      }],
    };
  }
  const seriesCount = Math.max(0, ...cats.map((cat) => cat.values?.length || 0), seriesNames.length);
  while (seriesNames.length < seriesCount) seriesNames.push(`Series ${seriesNames.length + 1}`);
  if (seriesCount > 5) {
    return {
      ok: false,
      errors: [{
        type: "limit",
        message: "Bar graphs can show 5 series at most. Remove an extra column.",
      }],
    };
  }

  let hasPos = false;
  let hasNeg = false;
  let total = 0;
  let count = 0;
  let highest = null;
  let lowest = null;
  const per = seriesNames.slice(0, seriesCount).map((name) => ({ name, total: 0, count: 0 }));

  const rows = cats.map((cat) => {
    const values = [];
    let stack = 0;
    let any = false;
    for (let i = 0; i < seriesCount; i++) {
      const raw = cat.values?.[i];
      const value = raw == null || raw === "" ? null : raw;
      values.push(value);
      if (value == null || !Number.isFinite(value)) continue;
      any = true;
      stack += value;
      total += value;
      count += 1;
      per[i].total += value;
      per[i].count += 1;
      if (value > 0) hasPos = true;
      if (value < 0) hasNeg = true;
      const cell = { category: cat.name, series: seriesNames[i], value };
      if (!highest || value > highest.value) highest = cell;
      if (!lowest || value < lowest.value) lowest = cell;
    }
    return { name: cat.name, values, stack: any ? stack : null };
  });

  if (options.stacked && hasPos && hasNeg) {
    return {
      ok: false,
      errors: [{
        type: "stackedMix",
        message: "Stacked bars can't mix positive and negative numbers. Switch to Side by side.",
      }],
      rows,
      seriesNames: seriesNames.slice(0, seriesCount),
    };
  }

  const samples = [];
  if (options.stacked) {
    for (const row of rows) if (row.stack != null) samples.push(row.stack);
  } else {
    for (const row of rows) {
      for (const value of row.values) if (value != null && Number.isFinite(value)) samples.push(value);
    }
  }
  const dataMin = samples.length ? Math.min(...samples) : 0;
  const dataMax = samples.length ? Math.max(...samples) : 0;
  const axis = niceAxis({ min: dataMin, max: dataMax, zeroBase: true });

  return {
    ok: true,
    errors: [],
    rows,
    seriesNames: seriesNames.slice(0, seriesCount),
    total,
    average: count ? total / count : null,
    perSeries: per.map((item) => ({
      name: item.name,
      total: item.total,
      average: item.count ? item.total / item.count : null,
    })),
    highest,
    lowest,
    axis,
    count,
  };
}
