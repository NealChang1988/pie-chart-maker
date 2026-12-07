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
