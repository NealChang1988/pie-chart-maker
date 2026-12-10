/**
 * Bubble area follows Size. radius = maxRadius × √(Size ÷ maxSize).
 */

import { roundDigits } from "./parse-numbers.js";
import { niceAxis } from "./ticks.js";

export function computeBubble(points, options = {}) {
  const list = Array.isArray(points) ? points : [];
  if (list.length > 200) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Bubble charts can show 200 bubbles at most. Remove extra rows." }],
    };
  }
  const errors = [];
  list.forEach((point, index) => {
    if (!Number.isFinite(point.size) || !(point.size > 0)) {
      errors.push({
        type: "size",
        row: point.row ?? index + 1,
        message: `Row ${point.row ?? index + 1}, Size: enter a number greater than 0.`,
      });
    }
  });
  if (errors.length) return { ok: false, errors, points: [] };

  const maxRadius = Number.isFinite(options.maxRadius) ? options.maxRadius : 40;
  const maxSize = Math.max(...list.map((point) => point.size));
  const drawn = list.map((point) => {
    const exact = maxSize > 0 ? maxRadius * Math.sqrt(point.size / maxSize) : 0;
    const radius = roundDigits(exact, 2);
    return { ...point, radius, radiusExact: exact };
  });

  const xs = drawn.map((point) => point.x);
  const ys = drawn.map((point) => point.y);
  const zeroBase = !options.auto;
  const xAxis = niceAxis({
    min: xs.length ? Math.min(...xs) : 0,
    max: xs.length ? Math.max(...xs) : 0,
    zeroBase,
  });
  const yAxis = niceAxis({
    min: ys.length ? Math.min(...ys) : 0,
    max: ys.length ? Math.max(...ys) : 0,
    zeroBase,
  });

  return { ok: true, errors: [], points: drawn, xAxis, yAxis, maxRadius, maxSize };
}

/** Axis drawn on the chart. Same mapping for ticks and bubble centers, with room for the radius. */
export function bubbleDisplayAxis(values, radius) {
  const nums = (Array.isArray(values) ? values : []).filter((value) => Number.isFinite(value));
  if (!nums.length) return niceAxis({ min: 0, max: 1, zeroBase: true });
  const nonNeg = nums.every((value) => value >= 0);
  const dataMin = Math.min(...nums);
  const dataMax = Math.max(...nums);
  const rad = Math.max(0, Number(radius) || 0);
  const guess = 400;
  let result = niceAxis({ min: nonNeg ? 0 : dataMin, max: dataMax, zeroBase: nonNeg });
  for (let pass = 0; pass < 6; pass++) {
    const span = Math.max(result.max - result.min, 1e-6);
    const pad = (rad + 8) * span / guess;
    result = niceAxis({
      min: nonNeg ? 0 : dataMin - pad,
      max: dataMax + pad,
      zeroBase: nonNeg,
    });
  }
  if (nonNeg && result.min < 0) {
    result = niceAxis({ min: 0, max: Math.max(result.max, dataMax, 0), zeroBase: true });
  }
  return result;
}
