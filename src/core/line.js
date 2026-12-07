/**
 * Line series in input order. Blank cells break the line.
 */

import { niceAxis } from "./ticks.js";

export function lineSegments(values) {
  const segments = [];
  let current = [];
  values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) {
      if (current.length) segments.push(current);
      current = [];
    } else current.push({ index, value });
  });
  if (current.length) segments.push(current);
  return segments;
}

export function computeLine(rows, options = {}) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length > 500) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Line graphs can show 500 points at most. Remove extra rows." }],
    };
  }
  const seriesNames = options.seriesNames?.slice() || [];
  const seriesCount = Math.max(0, ...list.map((row) => row.values?.length || 0), seriesNames.length);
  while (seriesNames.length < seriesCount) seriesNames.push(`Series ${seriesNames.length + 1}`);
  if (seriesCount > 5) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Line graphs can show 5 lines at most. Remove an extra column." }],
    };
  }

  const series = [];
  const samples = [];
  for (let i = 0; i < seriesCount; i++) {
    const values = list.map((row) => {
      const raw = row.values?.[i];
      return raw == null || raw === "" || !Number.isFinite(raw) ? null : raw;
    });
    const present = values.filter((value) => value != null);
    const first = present.length ? present[0] : null;
    const last = present.length ? present[present.length - 1] : null;
    for (const value of present) samples.push(value);
    series.push({
      name: seriesNames[i],
      values,
      segments: lineSegments(values),
      min: present.length ? Math.min(...present) : null,
      max: present.length ? Math.max(...present) : null,
      average: present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null,
      change: first != null && last != null ? last - first : null,
    });
  }

  const axis = niceAxis({
    min: samples.length ? Math.min(...samples) : 0,
    max: samples.length ? Math.max(...samples) : 0,
    zeroBase: !options.auto,
  });

  return {
    ok: true,
    errors: [],
    rows: list.map((row) => ({ x: row.x })),
    series,
    seriesNames: seriesNames.slice(0, seriesCount),
    axis,
  };
}
