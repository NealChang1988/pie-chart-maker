/**
 * RACI matrix checks. A/R counts as one A and one R. Exactly one A per task.
 */

export const RACI_VALUES = ["", "R", "A", "C", "I", "A/R"];
export const RACI_MAX_TASKS = 30;
export const RACI_MAX_ROLES = 12;

export function normalizeRaci(value) {
  const raw = String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return "";
  if (raw === "AR" || raw === "A/R" || raw === "R/A" || raw === "RA") return "A/R";
  if (raw === "R" || raw === "A" || raw === "C" || raw === "I") return raw;
  return null;
}

export function countMarks(cell) {
  const value = normalizeRaci(cell);
  if (value === "A/R") return { r: 1, a: 1, c: 0, i: 0 };
  if (value === "R") return { r: 1, a: 0, c: 0, i: 0 };
  if (value === "A") return { r: 0, a: 1, c: 0, i: 0 };
  if (value === "C") return { r: 0, a: 0, c: 1, i: 0 };
  if (value === "I") return { r: 0, a: 0, c: 0, i: 1 };
  return { r: 0, a: 0, c: 0, i: 0 };
}

export function computeRaci(tasks, roles, grid, options = {}) {
  const taskList = (Array.isArray(tasks) ? tasks : []).map((task) => String(task ?? "").trim());
  const roleList = (Array.isArray(roles) ? roles : []).map((role) => String(role ?? "").trim());
  const errors = [];
  const warnings = [];
  if (taskList.length > RACI_MAX_TASKS) {
    errors.push({ type: "limit", message: `RACI charts can show ${RACI_MAX_TASKS} tasks at most.` });
  }
  if (roleList.length > RACI_MAX_ROLES) {
    errors.push({ type: "limit", message: `RACI charts can show ${RACI_MAX_ROLES} roles at most.` });
  }

  const rows = taskList.map((task, r) => {
    const cells = roleList.map((_, c) => {
      const raw = grid?.[r]?.[c] ?? "";
      const value = normalizeRaci(raw);
      if (value == null) {
        errors.push({ type: "cell", row: r + 1, message: `Row ${r + 1} has a mark that is not R, A, C, I, A/R, or blank.` });
        return { raw: String(raw), value: "", invalid: true };
      }
      return { raw: String(raw), value, invalid: false };
    });
    const accountable = cells.reduce((sum, cell) => sum + countMarks(cell.value).a, 0);
    const responsible = cells.reduce((sum, cell) => sum + countMarks(cell.value).r, 0);
    const flag = accountable === 1 ? "" : `${accountable} accountable role${accountable === 1 ? "" : "s"}`;
    if (task && accountable !== 1) {
      const message = `Row ${r + 1} (${task}) has ${accountable} accountable role${accountable === 1 ? "" : "s"}. Each task needs exactly 1 A.`;
      if (options.blockOnA === false) warnings.push({ type: "accountable", row: r + 1, message, accountable });
      else errors.push({ type: "accountable", row: r + 1, message, accountable });
    }
    return { task, cells, accountable, responsible, flag };
  });

  let visibleRoles = roleList.map((name, index) => ({ name, index }));
  if (options.hideEmpty) {
    visibleRoles = visibleRoles.filter((role) => rows.some((row) => row.cells[role.index]?.value));
  }

  return {
    ok: errors.length === 0 && rows.some((row) => row.task),
    errors,
    warnings,
    tasks: taskList,
    roles: roleList,
    rows,
    visibleRoles,
  };
}
