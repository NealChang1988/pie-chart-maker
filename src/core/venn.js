/**
 * Two- and three-set region counts. Circles are not sized from the data.
 */

const REGION_ORDER = {
  2: [1, 2, 3],
  3: [1, 2, 4, 3, 5, 6, 7],
};

export const REGION_KEYS = {
  2: { 1: "onlyA", 2: "onlyB", 3: "both" },
  3: {
    1: "onlyA",
    2: "onlyB",
    4: "onlyC",
    3: "onlyAB",
    5: "onlyAC",
    6: "onlyBC",
    7: "all",
  },
};

function sortLabels(labels) {
  return labels.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

export function computeVenn(sets, options = {}) {
  const caseInsensitive = options.caseInsensitive !== false;
  const list = (Array.isArray(sets) ? sets : []).slice(0, 3);
  if (list.length < 2) {
    return { ok: false, errors: [{ type: "sets", message: "Enter 2 or 3 sets." }] };
  }
  for (const set of list) {
    const filled = (set.items || []).map((item) => String(item).trim()).filter(Boolean);
    if (filled.length > 500) {
      return {
        ok: false,
        errors: [{
          type: "limit",
          message: "Each set can hold 500 items at most. Shorten a list.",
        }],
      };
    }
  }

  const normalized = list.map((set) => {
    const seen = new Set();
    const items = [];
    for (const raw of set.items || []) {
      const label = String(raw).replace(/[\u00a0\u3000]/g, " ").trim();
      if (!label) continue;
      const key = caseInsensitive ? label.toLocaleLowerCase() : label;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ key, label });
    }
    return { name: set.name, items };
  });

  const universe = new Map();
  normalized.forEach((set, index) => {
    for (const item of set.items) {
      if (!universe.has(item.key)) universe.set(item.key, { label: item.label, bits: 0 });
      universe.get(item.key).bits |= 1 << index;
    }
  });

  const count = normalized.length;
  const regions = {};
  for (const mask of REGION_ORDER[count]) {
    regions[REGION_KEYS[count][mask]] = [];
  }
  for (const item of universe.values()) {
    const key = REGION_KEYS[count][item.bits];
    if (key) regions[key].push(item.label);
  }
  for (const key of Object.keys(regions)) regions[key] = sortLabels(regions[key]);

  return {
    ok: true,
    errors: [],
    setCount: count,
    names: normalized.map((set) => set.name),
    regions,
    union: universe.size,
  };
}

export function sumCounts(counts) {
  return (Array.isArray(counts) ? counts : []).reduce((sum, value) => {
    const n = Number(value);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
}
