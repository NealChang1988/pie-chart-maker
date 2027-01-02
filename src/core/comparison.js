/**
 * Comparison table. Blank cells stay distinct from No. Transpose swaps axes.
 */

export const COMPARE_MAX_FEATURES = 20;
export const COMPARE_MAX_ITEMS = 8;

export function displayCell(value, yesNoMode = "text") {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  const key = raw.toLocaleLowerCase();
  if (yesNoMode === "marks" && (key === "yes" || key === "y" || key === "true")) return "✓ Yes";
  if (yesNoMode === "marks" && (key === "no" || key === "n" || key === "false")) return "✗ No";
  return raw;
}

export function rowDiffers(values) {
  const shown = values.map((value) => String(value ?? "").trim());
  if (shown.length < 2) return false;
  return shown.some((value) => value !== shown[0]);
}

export function computeComparison(features, items, grid, options = {}) {
  const featureList = (Array.isArray(features) ? features : []).map((item) => String(item ?? "").trim());
  const itemList = (Array.isArray(items) ? items : []).map((item) => String(item ?? "").trim());
  const errors = [];
  if (featureList.length > COMPARE_MAX_FEATURES) {
    errors.push({ type: "limit", message: `Comparison charts can show ${COMPARE_MAX_FEATURES} features at most.` });
  }
  if (itemList.length > COMPARE_MAX_ITEMS) {
    errors.push({ type: "limit", message: `Comparison charts can show ${COMPARE_MAX_ITEMS} items at most.` });
  }
  const rows = featureList.map((feature, r) => {
    const values = itemList.map((_, c) => String(grid?.[r]?.[c] ?? ""));
    const display = values.map((value) => displayCell(value, options.yesNoMode || "text"));
    return {
      feature,
      values,
      display,
      differs: rowDiffers(values),
    };
  });
  return {
    ok: errors.length === 0 && featureList.some(Boolean) && itemList.some(Boolean),
    errors,
    features: featureList,
    items: itemList,
    rows,
  };
}

export function transposeComparison(features, items, grid) {
  const nextFeatures = items.slice();
  const nextItems = features.slice();
  const nextGrid = nextFeatures.map((_, r) => nextItems.map((__, c) => String(grid?.[c]?.[r] ?? "")));
  return { features: nextFeatures, items: nextItems, grid: nextGrid };
}

export function moveIndex(list, from, to) {
  const next = list.slice();
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
