/**
 * Organization chart from ID / name / reports-to rows.
 * Flags duplicate IDs, missing managers, and reporting cycles.
 */

export const ORG_MAX_NODES = 150;

export function computeOrgChart(rows, options = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const errors = [];
  if (list.length > ORG_MAX_NODES) {
    errors.push({ type: "limit", message: `Org charts can show ${ORG_MAX_NODES} roles at most.` });
  }
  const nodes = [];
  const byId = new Map();
  list.forEach((row, index) => {
    const id = String(row?.id ?? "").trim();
    const name = String(row?.name ?? "").trim();
    const reportsTo = String(row?.reportsTo ?? "").trim();
    const department = String(row?.department ?? "").trim();
    if (!id && !name && !reportsTo && !department) return;
    const rowNumber = index + 1;
    if (!id) {
      errors.push({ type: "id", row: rowNumber, message: `Row ${rowNumber} needs an ID.` });
      return;
    }
    if (!name) {
      errors.push({ type: "name", row: rowNumber, message: `Row ${rowNumber} needs a name or role.` });
    }
    if (byId.has(id)) {
      errors.push({ type: "duplicate", row: rowNumber, message: `Row ${rowNumber} repeats ID ${id}. Each ID must be unique.` });
    }
    const node = { id, name: name || id, reportsTo, department, row: rowNumber, children: [] };
    nodes.push(node);
    if (!byId.has(id)) byId.set(id, node);
  });

  for (const node of nodes) {
    if (!node.reportsTo) continue;
    if (!byId.has(node.reportsTo)) {
      errors.push({
        type: "missing",
        row: node.row,
        message: `Row ${node.row} reports to ID ${node.reportsTo}, which is not in the list.`,
      });
    } else if (node.reportsTo === node.id) {
      errors.push({ type: "cycle", row: node.row, message: `Row ${node.row} cannot report to itself.` });
    }
  }

  const visiting = new Set();
  const visited = new Set();
  function walk(id, stack) {
    if (visiting.has(id)) {
      const node = byId.get(id);
      errors.push({
        type: "cycle",
        row: node?.row || 0,
        message: `Row ${node?.row || "?"} is part of a reporting cycle (${[...stack, id].join(" → ")}).`,
      });
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const node = byId.get(id);
    if (node?.reportsTo && byId.has(node.reportsTo) && node.reportsTo !== node.id) {
      walk(node.reportsTo, [...stack, id]);
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const node of nodes) walk(node.id, []);

  const uniqueErrors = [];
  const seen = new Set();
  for (const error of errors) {
    const key = `${error.type}:${error.row}:${error.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueErrors.push(error);
  }

  if (uniqueErrors.length) {
    return { ok: false, errors: uniqueErrors, nodes, roots: [], levels: 0 };
  }

  for (const node of nodes) {
    node.children = [];
  }
  const roots = [];
  for (const node of nodes) {
    if (!node.reportsTo) roots.push(node);
    else byId.get(node.reportsTo)?.children.push(node);
  }

  const collapsed = new Set(options.collapsed || []);
  function depth(node, level) {
    node.level = level;
    if (collapsed.has(node.id)) return level;
    let max = level;
    for (const child of node.children) max = Math.max(max, depth(child, level + 1));
    return max;
  }
  let levels = 0;
  for (const root of roots) levels = Math.max(levels, depth(root, 1));

  return {
    ok: roots.length > 0,
    errors: roots.length ? [] : [{ type: "empty", message: "Add at least one role with a blank Reports to cell." }],
    nodes,
    roots,
    levels,
    collapsed: [...collapsed],
  };
}
