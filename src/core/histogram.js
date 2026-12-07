/**
 * Left-closed bins. The last bin also includes its right end.
 */

import { round9 } from "./parse-numbers.js";

function ceilDiv(span, width) {
  return Math.ceil(round9(span / width));
}

export function computeHistogram(values, options = {}) {
  const nums = (Array.isArray(values) ? values : []).filter((value) => Number.isFinite(value));
  if (nums.length > 20000) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Histograms can show 20,000 numbers at most." }],
    };
  }
  if (!nums.length) {
    return { ok: false, errors: [{ type: "empty", message: "Enter at least one number." }], bins: [], n: 0 };
  }
  const sorted = nums.slice().sort((a, b) => a - b);
  const dataMin = sorted[0];
  const dataMax = sorted[sorted.length - 1];
  const auto = options.binWidth == null || options.binWidth === "auto" || options.auto !== false && options.binWidth == null;

  let start = options.start == null || options.autoStart ? dataMin : Number(options.start);
  if (!Number.isFinite(start)) start = dataMin;

  if (round9(dataMin) === round9(dataMax) && (options.binWidth == null || options.autoStart || options.start == null)) {
    return {
      ok: true,
      errors: [],
      bins: [{ lo: dataMin, hi: dataMax, count: nums.length, last: true, equal: true }],
      width: 0,
      start: dataMin,
      n: nums.length,
      below: 0,
      auto: true,
    };
  }

  let width;
  let binCount;
  let usedAuto = options.binWidth == null || options.binWidth === "auto";
  if (usedAuto) {
    binCount = Math.max(1, Math.ceil(Math.sqrt(nums.length)));
    width = (dataMax - dataMin) / binCount;
    start = dataMin;
    if (!(width > 0)) {
      return {
        ok: true,
        errors: [],
        bins: [{ lo: dataMin, hi: dataMax, count: nums.length, last: true, equal: true }],
        width: 0,
        start: dataMin,
        n: nums.length,
        below: 0,
        auto: true,
      };
    }
  } else {
    width = Number(options.binWidth);
    if (!(width > 0) || !Number.isFinite(width)) {
      return {
        ok: false,
        errors: [{ type: "width", message: "Bin width must be a number greater than 0." }],
        bins: [],
      };
    }
    const span = dataMax - start;
    binCount = Math.max(1, ceilDiv(Math.max(span, 0), width));
  }

  if (binCount > 100) {
    return {
      ok: false,
      errors: [{
        type: "bins",
        message: "This would make more than 100 bins. Use a wider bin width.",
      }],
      bins: [],
      binCount,
    };
  }

  const bins = [];
  for (let i = 0; i < binCount; i++) {
    const lo = round9(start + i * width);
    const hi = round9(start + (i + 1) * width);
    bins.push({ lo, hi, count: 0, last: i === binCount - 1 });
  }

  let below = 0;
  for (const value of nums) {
    if (value < start && round9(value) < round9(start)) {
      below += 1;
      continue;
    }
    let index = Math.floor(round9((value - start) / width));
    if (index >= binCount) index = binCount - 1;
    if (index < 0) index = 0;
    bins[index].count += 1;
  }

  const included = bins.reduce((sum, bin) => sum + bin.count, 0);
  for (const bin of bins) {
    bin.percent = included ? (bin.count / included) * 100 : 0;
  }

  return {
    ok: true,
    errors: [],
    bins,
    width,
    start,
    n: nums.length,
    included,
    below,
    auto: usedAuto,
    min: dataMin,
    max: dataMax,
  };
}
