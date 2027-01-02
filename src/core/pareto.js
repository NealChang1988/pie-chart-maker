/**
 * Pareto chart: sort categories, running total, and cumulative percent.
 * Ties keep the original input order. Other, when used, is always last.
 */

export function computePareto(entries, options = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const errors = [];
  const mergeOn = !!options.merge;
  const topN = Number(options.topN);
  const groupOther = !!options.groupOther && Number.isFinite(topN) && topN > 0;

  const cleaned = [];
  list.forEach((entry, index) => {
    const name = String(entry?.name ?? "").trim();
    const value = entry?.value;
    const row = entry?.row ?? index + 1;
    if (!name && (value == null || value === "")) return;
    if (!Number.isFinite(value)) {
      errors.push({ type: "value", row, message: `Row ${row} needs a number that is 0 or greater.` });
      return;
    }
    if (value < 0) {
      errors.push({ type: "negative", row, message: `Row ${row} is negative. Pareto charts need values that are 0 or greater.` });
      return;
    }
    cleaned.push({ name: name || `Row ${row}`, value, row, order: cleaned.length });
  });

  if (cleaned.length > 50) {
    errors.push({ type: "limit", message: "Pareto charts can show 50 categories at most. Remove extra rows." });
  }

  let items = cleaned;
  const duplicates = [];
  if (mergeOn) {
    const map = new Map();
    for (const item of cleaned) {
      const key = item.name.toLocaleLowerCase();
      if (map.has(key)) {
        const prev = map.get(key);
        prev.value += item.value;
        prev.merged = (prev.merged || 1) + 1;
        duplicates.push(item.name);
      } else {
        map.set(key, { ...item });
      }
    }
    items = [...map.values()];
  } else {
    const seen = new Map();
    for (const item of cleaned) {
      const key = item.name.toLocaleLowerCase();
      seen.set(key, (seen.get(key) || 0) + 1);
    }
    for (const [key, count] of seen) {
      if (count > 1) duplicates.push(cleaned.find((item) => item.name.toLocaleLowerCase() === key).name);
    }
  }

  items = items.slice().sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    return a.order - b.order;
  });

  let grouped = [];
  if (groupOther && items.length > topN) {
    const keep = items.slice(0, topN);
    const rest = items.slice(topN);
    const otherValue = rest.reduce((sum, item) => sum + item.value, 0);
    grouped = rest.map((item) => item.name);
    items = [...keep, { name: "Other", value: otherValue, row: 0, order: 9999, other: true, grouped }];
  }

  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!(total > 0) && cleaned.length && !errors.length) {
    errors.push({ type: "allZero", message: "The total is 0, so a Pareto chart cannot be drawn. Enter at least one value greater than 0." });
  }

  let running = 0;
  const bars = items.map((item) => {
    running += item.value;
    const percent = total > 0 ? (item.value / total) * 100 : 0;
    const cumulative = total > 0 ? (running / total) * 100 : 0;
    return { ...item, percent, cumulative, running };
  });

  const first80 = bars.findIndex((bar) => bar.cumulative >= 80 - 1e-9);
  return {
    ok: errors.length === 0 && total > 0 && bars.length > 0,
    errors,
    bars,
    total,
    duplicates: [...new Set(duplicates)],
    first80: first80 >= 0 ? first80 : null,
    grouped,
  };
}
