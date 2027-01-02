/**
 * Run chart: keep input order, skip blanks, plot explicit zeros.
 * Points equal to the centerline do not count toward runs.
 */

export const RUN_MAX_ROWS = 200;

export function median(values) {
  const list = (Array.isArray(values) ? values : []).filter((value) => Number.isFinite(value)).slice().sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = Math.floor(list.length / 2);
  if (list.length % 2) return list[mid];
  return (list[mid - 1] + list[mid]) / 2;
}

export function mean(values) {
  const list = (Array.isArray(values) ? values : []).filter((value) => Number.isFinite(value));
  if (!list.length) return null;
  return list.reduce((sum, value) => sum + value, 0) / list.length;
}

export function countRuns(values, center) {
  if (!Number.isFinite(center)) return 0;
  let runs = 0;
  let side = 0;
  for (const value of values) {
    if (!Number.isFinite(value) || value === center) continue;
    const next = value > center ? 1 : -1;
    if (next !== side) {
      runs += 1;
      side = next;
    }
  }
  return runs;
}

export function computeRunChart(rows, options = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const errors = [];
  if (list.length > RUN_MAX_ROWS) {
    errors.push({ type: "limit", message: `Run charts can show ${RUN_MAX_ROWS} rows at most. Remove extra rows.` });
  }
  const points = list.map((row, index) => ({
    period: String(row?.period ?? "").trim() || `Point ${index + 1}`,
    value: row?.value,
    note: String(row?.note ?? "").trim(),
    missing: row?.value == null || row?.missing === true,
    row: index + 1,
  }));
  const present = points.filter((point) => !point.missing && Number.isFinite(point.value)).map((point) => point.value);
  const centerMode = options.center || "median";
  const overall = centerMode === "mean" ? mean(present) : centerMode === "off" ? null : median(present);
  const splitAt = Number(options.splitAt);
  const hasSplit = Number.isInteger(splitAt) && splitAt > 0 && splitAt < points.length;
  let firstCenter = null;
  let secondCenter = null;
  if (hasSplit && centerMode !== "off") {
    const firstVals = points.slice(0, splitAt).filter((point) => !point.missing).map((point) => point.value);
    const secondVals = points.slice(splitAt).filter((point) => !point.missing).map((point) => point.value);
    firstCenter = centerMode === "mean" ? mean(firstVals) : median(firstVals);
    secondCenter = centerMode === "mean" ? mean(secondVals) : median(secondVals);
  }
  const runs = overall == null ? 0 : countRuns(points.map((point) => (point.missing ? null : point.value)), overall);
  return {
    ok: errors.length === 0 && present.length > 0,
    errors,
    points,
    present,
    centerMode,
    overall,
    splitAt: hasSplit ? splitAt : null,
    firstCenter,
    secondCenter,
    runs,
    min: present.length ? Math.min(...present) : null,
    max: present.length ? Math.max(...present) : null,
  };
}
