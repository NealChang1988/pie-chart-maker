/**
 * Axis ticks: 1, 2, 5 × powers of ten. At most 6 segments. Never NaN.
 */

import { round9 } from "./parse-numbers.js";

const STEPS = [];
for (let exp = -6; exp <= 12; exp++) {
  for (const mult of [1, 2, 5]) STEPS.push(mult * 10 ** exp);
}

function ceilR(n) {
  return Math.ceil(round9(n));
}

function floorR(n) {
  return Math.floor(round9(n));
}

function pack(bottom, top, step) {
  const segs = Math.max(1, Math.round(round9((top - bottom) / step)));
  const ticks = [];
  for (let i = 0; i <= segs; i++) ticks.push(round9(bottom + i * step));
  return { min: round9(bottom), max: round9(ticks[ticks.length - 1]), step, ticks };
}

function fallback() {
  return pack(0, 5, 1);
}

/**
 * @param {{min:number, max:number, zeroBase?:boolean}} spec
 * zeroBase keeps 0 on the axis (bars, or "start at 0").
 * Otherwise the bottom is step × floor(min ÷ step) ("Auto").
 */
export function niceAxis({ min, max, zeroBase = false } = {}) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return fallback();
  let lo = min;
  let hi = max;
  if (hi < lo) [lo, hi] = [hi, lo];

  if (round9(lo) === round9(hi)) {
    if (lo === 0) return fallback();
    if (zeroBase) {
      if (hi > 0) lo = 0;
      else if (hi < 0) hi = 0;
      else return fallback();
    } else {
      const mag = Math.abs(lo) || 1;
      let step = STEPS[0];
      for (const candidate of STEPS) {
        step = candidate;
        if (candidate >= mag / 5) break;
      }
      const bottom = step * floorR((lo - 2 * step) / step);
      const top = step * ceilR((lo + 2 * step) / step);
      if (Number.isFinite(bottom) && Number.isFinite(top) && top > bottom) {
        return pack(bottom, top, step);
      }
      return fallback();
    }
  }

  if (zeroBase) {
    if (lo > 0) lo = 0;
    if (hi < 0) hi = 0;
  }
  if (round9(lo) === round9(hi)) return fallback();

  for (const step of STEPS) {
    if (!(step > 0) || !Number.isFinite(step)) continue;
    const top = step * ceilR(hi / step);
    const bottom = step * floorR(lo / step);
    if (!Number.isFinite(top) || !Number.isFinite(bottom)) continue;
    if (top < hi && round9(top) < round9(hi)) continue;
    if (bottom > lo && round9(bottom) > round9(lo)) continue;
    const segs = Math.round(round9((top - bottom) / step));
    if (segs >= 1 && segs <= 6) return pack(bottom, top, step);
  }

  const span = Math.max(round9(hi - lo), 1e-6);
  const rough = span / 5;
  const exp = Math.floor(Math.log10(rough));
  const base = rough / 10 ** exp;
  const mult = base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10;
  const step = mult * 10 ** exp;
  if (!Number.isFinite(step) || step <= 0) return fallback();
  const top = step * ceilR(hi / step);
  const bottom = step * floorR(lo / step);
  if (!Number.isFinite(top) || !Number.isFinite(bottom) || top === bottom) return fallback();
  return pack(bottom, top, step);
}
