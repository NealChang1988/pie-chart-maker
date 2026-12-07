/**
 * Straight least-squares line. No conclusions about the points.
 */

import { formatFixedTrim, roundDigits } from "./parse-numbers.js";
import { niceAxis } from "./ticks.js";

export function formatCoeff(n) {
  if (!Number.isFinite(n)) return "";
  return formatFixedTrim(roundDigits(n, 3), 3);
}

export function formatEquation(slope, intercept) {
  const s = formatCoeff(slope);
  const rounded = roundDigits(intercept, 3);
  if (Math.abs(rounded) < 0.0005) return `y = ${s}x`;
  const mag = formatCoeff(Math.abs(rounded));
  return rounded < 0 ? `y = ${s}x - ${mag}` : `y = ${s}x + ${mag}`;
}

export function computeScatter(points, options = {}) {
  const list = (Array.isArray(points) ? points : []).filter((point) =>
    Number.isFinite(point.x) && Number.isFinite(point.y));
  if (list.length > 2000) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Scatter plots can show 2,000 points at most. Remove extra rows." }],
    };
  }
  const n = list.length;
  const meanX = n ? list.reduce((sum, point) => sum + point.x, 0) / n : 0;
  const meanY = n ? list.reduce((sum, point) => sum + point.y, 0) / n : 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const point of list) {
    const dx = point.x - meanX;
    const dy = point.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const allXEqual = n > 0 && list.every((point) => point.x === list[0].x);
  const allYEqual = n > 0 && list.every((point) => point.y === list[0].y);

  let line = { ok: false, reason: "need2" };
  if (n >= 2 && allXEqual) {
    line = {
      ok: false,
      reason: "xEqual",
      message: "A straight line can't be drawn because every X value is the same.",
    };
  } else if (n >= 2) {
    const slope = sxy / sxx;
    const intercept = meanY - slope * meanX;
    let r2 = null;
    let r2Message = "";
    if (allYEqual || syy === 0) {
      r2Message = "R² isn't defined when every Y value is the same.";
    } else {
      r2 = (sxy * sxy) / (sxx * syy);
    }
    line = {
      ok: true,
      slope,
      intercept,
      r2,
      r2Message,
      equation: formatEquation(slope, intercept),
      slopeText: formatCoeff(slope),
      interceptText: formatCoeff(intercept),
      r2Text: r2 == null ? "" : formatCoeff(r2),
    };
  }

  const xs = list.map((point) => point.x);
  const ys = list.map((point) => point.y);
  const xAxis = niceAxis({
    min: xs.length ? Math.min(...xs) : 0,
    max: xs.length ? Math.max(...xs) : 0,
    zeroBase: !options.auto,
  });
  const yAxis = niceAxis({
    min: ys.length ? Math.min(...ys) : 0,
    max: ys.length ? Math.max(...ys) : 0,
    zeroBase: !options.auto,
  });

  return {
    ok: true,
    errors: [],
    points: list,
    n,
    meanX,
    meanY,
    sxx,
    syy,
    sxy,
    allXEqual,
    allYEqual,
    line,
    xAxis,
    yAxis,
  };
}
