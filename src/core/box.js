/**
 * Quartiles, whiskers and outliers.
 * "excluded": for an odd count, the median is left out of both halves.
 * "included": for an odd count, the median belongs to both halves.
 * Even counts are the same either way.
 */

export function median(sorted) {
  const n = sorted.length;
  if (!n) return null;
  const mid = Math.floor(n / 2);
  if (n % 2) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function quartiles(values, method = "excluded") {
  const sorted = (Array.isArray(values) ? values : [])
    .filter((value) => Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b);
  const n = sorted.length;
  if (n < 2) {
    return { ok: false, reason: "need2", n, message: "Each group needs at least 2 numbers." };
  }
  const med = median(sorted);
  let lower;
  let upper;
  if (n % 2 === 0) {
    lower = sorted.slice(0, n / 2);
    upper = sorted.slice(n / 2);
  } else if (method === "included") {
    const mid = Math.floor(n / 2);
    lower = sorted.slice(0, mid + 1);
    upper = sorted.slice(mid);
  } else {
    const mid = Math.floor(n / 2);
    lower = sorted.slice(0, mid);
    upper = sorted.slice(mid + 1);
  }
  const q1 = median(lower);
  const q3 = median(upper);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const inside = sorted.filter((value) => value >= lowerFence && value <= upperFence);
  const outliers = sorted.filter((value) => value < lowerFence || value > upperFence);
  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  return {
    ok: true,
    n,
    min: sorted[0],
    q1,
    median: med,
    q3,
    max: sorted[n - 1],
    iqr,
    lowerFence,
    upperFence,
    whiskerLow: inside.length ? inside[0] : q1,
    whiskerHigh: inside.length ? inside[inside.length - 1] : q3,
    outliers,
    mean,
    method: method === "included" ? "included" : "excluded",
  };
}

export function computeBox(groups, options = {}) {
  const list = Array.isArray(groups) ? groups : [];
  if (list.length > 20) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Box plots can show 20 groups at most. Remove a group." }],
    };
  }
  const method = options.method === "included" ? "included" : "excluded";
  const errors = [];
  const result = list.map((group, index) => {
    const numbers = (group.values || []).filter((value) => Number.isFinite(value));
    if ((group.values || []).length > 5000) {
      errors.push({
        type: "limit",
        group: group.name,
        message: `Group ${index + 1} can hold 5,000 numbers at most.`,
      });
    }
    const stats = quartiles(numbers, method);
    if (!stats.ok) {
      errors.push({
        type: "need2",
        group: group.name,
        row: index + 1,
        message: `${group.name || `Group ${index + 1}`}: each group needs at least 2 numbers.`,
      });
    }
    return { name: group.name || `Group ${index + 1}`, ...stats, skipped: group.skipped || 0 };
  });
  return { ok: errors.length === 0, errors, groups: result, method };
}
