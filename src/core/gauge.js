/**
 * Gauge needle angle and range bands.
 * 180° gauge: 0 at the left, max at the right, over the top.
 * Needle angle for value 72 on 0–100 is 129.6° clockwise from the left.
 */

export const GAUGE_MAX_BANDS = 5;

export function needleRatio(value, min, max) {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) return null;
  return (value - min) / (max - min);
}

export function needleAngle(value, min, max, sweep = 180) {
  const ratio = needleRatio(value, min, max);
  if (ratio == null) return null;
  const clamped = Math.min(1, Math.max(0, ratio));
  return clamped * sweep;
}

export function bandFor(value, bands, min, max) {
  if (!Array.isArray(bands) || !bands.length) return null;
  if (value >= max) return bands[bands.length - 1];
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    const last = i === bands.length - 1;
    if (value >= band.from && (last ? value <= band.to : value < band.to)) return band;
  }
  if (value < min) return bands[0];
  return bands[bands.length - 1];
}

export function validateBands(bands, min, max) {
  const errors = [];
  if (!Array.isArray(bands) || !bands.length) {
    errors.push("Add at least one range, or turn ranges off.");
    return errors;
  }
  if (bands.length > GAUGE_MAX_BANDS) errors.push(`Use ${GAUGE_MAX_BANDS} ranges at most.`);
  const sorted = bands.slice();
  if (Math.abs(sorted[0].from - min) > 1e-9) errors.push("The first range must start at the minimum.");
  if (Math.abs(sorted[sorted.length - 1].to - max) > 1e-9) errors.push("The last range must end at the maximum.");
  for (let i = 0; i < sorted.length; i++) {
    const band = sorted[i];
    if (!(band.to > band.from)) errors.push(`Range ${i + 1} needs an end that is greater than its start.`);
    if (i > 0 && Math.abs(band.from - sorted[i - 1].to) > 1e-9) {
      errors.push(`Range ${i + 1} must start where range ${i} ends, with no gap or overlap.`);
    }
  }
  return errors;
}

export function computeGauge(input = {}) {
  const errors = [];
  const value = input.value;
  const min = input.min;
  const max = input.max;
  const decimals = Math.min(2, Math.max(0, Number(input.decimals) || 0));
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    errors.push("Enter a minimum and a maximum.");
  } else if (!(max > min)) {
    errors.push("The maximum must be greater than the minimum.");
  }
  if (!Number.isFinite(value)) errors.push("Enter a value to show on the gauge.");
  const sweep = input.style === "270" ? 270 : 180;
  let status = "";
  if (Number.isFinite(value) && Number.isFinite(min) && Number.isFinite(max) && max > min) {
    if (value > max) status = "Above maximum";
    else if (value < min) status = "Below minimum";
  }
  const bandsOn = input.bandsOn !== false;
  const bands = Array.isArray(input.bands) ? input.bands : [];
  if (bandsOn && Number.isFinite(min) && Number.isFinite(max) && max > min) {
    errors.push(...validateBands(bands, min, max));
  }
  const ratio = needleRatio(value, min, max);
  const angle = needleAngle(value, min, max, sweep);
  const target = input.target;
  const targetAngle = Number.isFinite(target) ? needleAngle(target, min, max, sweep) : null;
  return {
    ok: errors.length === 0,
    errors,
    value,
    min,
    max,
    decimals,
    sweep,
    ratio,
    angle,
    clampedRatio: ratio == null ? null : Math.min(1, Math.max(0, ratio)),
    status,
    bandsOn,
    bands,
    band: bandsOn && Number.isFinite(value) ? bandFor(value, bands, min, max) : null,
    target: Number.isFinite(target) ? target : null,
    targetAngle,
    unit: String(input.unit ?? ""),
  };
}

export function formatGaugeNumber(value, decimals) {
  if (!Number.isFinite(value)) return "";
  return value.toFixed(decimals);
}
