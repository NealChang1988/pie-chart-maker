/**
 * Two independent T-chart columns. Shorter columns keep blank space.
 */

export const TCHART_MAX_ITEMS = 20;
export const TCHART_MAX_CHARS = 120;

export function computeTChart(leftItems, rightItems, options = {}) {
  const leftHeader = String(options.leftHeader ?? "Advantages");
  const rightHeader = String(options.rightHeader ?? "Disadvantages");
  const left = normalizeColumn(leftItems);
  const right = normalizeColumn(rightItems);
  const errors = [];
  if (left.overflow) errors.push({ type: "limit", message: `The left column can hold ${TCHART_MAX_ITEMS} items at most.` });
  if (right.overflow) errors.push({ type: "limit", message: `The right column can hold ${TCHART_MAX_ITEMS} items at most.` });
  for (const item of [...left.items, ...right.items]) {
    if (item.length > TCHART_MAX_CHARS) {
      errors.push({ type: "length", message: `Each item can be ${TCHART_MAX_CHARS} characters at most.` });
      break;
    }
  }
  const rows = Math.max(left.items.length, right.items.length, 1);
  const pairs = [];
  for (let i = 0; i < rows; i++) {
    pairs.push({ left: left.items[i] || "", right: right.items[i] || "" });
  }
  return {
    ok: errors.length === 0,
    errors,
    leftHeader,
    rightHeader,
    left: left.items,
    right: right.items,
    pairs,
    empty: left.items.length === 0 && right.items.length === 0,
  };
}

function normalizeColumn(items) {
  const list = (Array.isArray(items) ? items : [])
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
  return { items: list.slice(0, TCHART_MAX_ITEMS), overflow: list.length > TCHART_MAX_ITEMS };
}

export function swapColumns(state) {
  return {
    ...state,
    leftHeader: state.rightHeader,
    rightHeader: state.leftHeader,
    left: (state.right || []).slice(),
    right: (state.left || []).slice(),
  };
}
