import test from "node:test";
import assert from "node:assert/strict";
import { computePareto } from "../src/core/pareto.js";
import { computeTChart, swapColumns } from "../src/core/tchart.js";
import { computeRaci, normalizeRaci } from "../src/core/raci.js";
import { computeComparison, displayCell, transposeComparison } from "../src/core/comparison.js";
import { computeGauge, needleAngle } from "../src/core/gauge.js";
import { computeRunChart, median } from "../src/core/runchart.js";
import { computeOrgChart } from "../src/core/orgchart.js";
import { computeSipoc } from "../src/core/sipoc.js";
import { batch1Example } from "../src/ui/batch1-examples.js";
import { evaluateBatch1, pasteBatch1, rescaleGaugeBands } from "../src/ui/batch1-eval.js";

test("pareto sorts, keeps ties, computes cumulative percent, and flags negatives", () => {
  const result = computePareto([
    { name: "Late delivery", value: 50, row: 1 },
    { name: "Damaged box", value: 30, row: 2 },
    { name: "Wrong item", value: 15, row: 3 },
    { name: "Other issues", value: 5, row: 4 },
  ]);
  assert.equal(result.ok, true);
  assert.equal(result.total, 100);
  assert.deepEqual(result.bars.map((bar) => bar.cumulative), [50, 80, 95, 100]);
  assert.equal(result.first80, 1);

  const ties = computePareto([
    { name: "B", value: 10, row: 1 },
    { name: "A", value: 10, row: 2 },
    { name: "C", value: 20, row: 3 },
  ]);
  assert.deepEqual(ties.bars.map((bar) => bar.name), ["C", "B", "A"]);

  const negative = computePareto([{ name: "Bad", value: -1, row: 1 }, { name: "Ok", value: 2, row: 2 }]);
  assert.equal(negative.ok, false);
  assert.match(negative.errors[0].message, /Row 1/);

  const zero = computePareto([{ name: "A", value: 0, row: 1 }]);
  assert.equal(zero.ok, false);

  const grouped = computePareto([
    { name: "A", value: 5, row: 1 },
    { name: "B", value: 4, row: 2 },
    { name: "C", value: 3, row: 3 },
    { name: "D", value: 2, row: 4 },
  ], { groupOther: true, topN: 2 });
  assert.equal(grouped.bars.at(-1).name, "Other");
  assert.equal(grouped.bars.at(-1).value, 5);
});

test("t chart swap, empty columns, and independent lists", () => {
  const swapped = swapColumns({
    leftHeader: "Advantages",
    rightHeader: "Disadvantages",
    left: ["No commute"],
    right: ["Distractions at home", "Fewer casual conversations"],
  });
  assert.equal(swapped.leftHeader, "Disadvantages");
  assert.deepEqual(swapped.left, ["Distractions at home", "Fewer casual conversations"]);
  const empty = computeTChart([], []);
  assert.equal(empty.empty, true);
  assert.equal(empty.ok, true);
  const uneven = computeTChart(["A", "B", "C"], ["D"]);
  assert.equal(uneven.pairs.length, 3);
  assert.equal(uneven.pairs[2].right, "");
});

test("raci A/R counts and two A marks are flagged", () => {
  assert.equal(normalizeRaci("a/r"), "A/R");
  const ok = computeRaci(
    ["Book venue"],
    ["Coordinator", "Events Lead", "Treasurer", "Volunteers"],
    [["A", "R", "C", "I"]],
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.rows[0].accountable, 1);
  const both = computeRaci(["Book venue"], ["Coordinator", "Events Lead"], [["A/R", "C"]]);
  assert.equal(both.rows[0].accountable, 1);
  assert.equal(both.rows[0].responsible, 1);
  const two = computeRaci(["Book venue"], ["Coordinator", "Events Lead"], [["A", "A"]]);
  assert.equal(two.ok, false);
  assert.match(two.errors[0].message, /2 accountable/);
  assert.equal(two.rows[0].flag, "2 accountable roles");
});

test("comparison transpose, blank versus No, and highlight differences", () => {
  assert.equal(displayCell(""), "—");
  assert.equal(displayCell("No"), "No");
  assert.equal(displayCell("Yes", "marks"), "✓ Yes");
  const sample = batch1Example("comparison");
  const result = computeComparison(sample.features, sample.items, sample.grid);
  assert.equal(result.rows[1].differs, true);
  const flipped = transposeComparison(sample.features, sample.items, sample.grid);
  assert.deepEqual(flipped.features, ["Bus", "Bike", "Train"]);
  assert.equal(flipped.grid[0][0], "40 min");
});

test("gauge 129.6 degrees, out of range, and min >= max", () => {
  assert.equal(needleAngle(72, 0, 100, 180), 129.6);
  const over = computeGauge({ value: 120, min: 0, max: 100, decimals: 0, style: "180", bandsOn: true, bands: batch1Example("gauge").settings.bands });
  assert.equal(over.ok, true);
  assert.equal(over.status, "Above maximum");
  assert.equal(over.value, 120);
  assert.equal(over.angle, 180);
  const bad = computeGauge({ value: 10, min: 5, max: 5, decimals: 0 });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(" "), /maximum must be greater/);
});

test("run chart median 9.5, split 11.5 and 8.5, and missing values", () => {
  assert.equal(median([12, 10, 11, 13, 9, 8, 9, 7]), 9.5);
  const rows = [12, 10, 11, 13, 9, 8, 9, 7].map((value, index) => ({ period: `Week ${index + 1}`, value }));
  const overall = computeRunChart(rows, { center: "median" });
  assert.equal(overall.overall, 9.5);
  const split = computeRunChart(rows, { center: "median", splitAt: 4 });
  assert.equal(split.firstCenter, 11.5);
  assert.equal(split.secondCenter, 8.5);
  const missing = computeRunChart([
    { period: "Week 1", value: 12 },
    { period: "Week 2", value: null, missing: true },
    { period: "Week 3", value: 0 },
  ], { center: "median" });
  assert.equal(missing.present.length, 2);
  assert.equal(missing.points[1].missing, true);
  assert.equal(missing.points[2].value, 0);
});

test("org chart cycles, duplicate IDs, and multiple roots", () => {
  const sample = batch1Example("orgchart");
  const rows = sample.rows.map((row) => ({ id: row[0], name: row[1], reportsTo: row[2], department: row[3] }));
  const ok = computeOrgChart(rows);
  assert.equal(ok.ok, true);
  assert.equal(ok.levels, 3);
  const dup = computeOrgChart([...rows, { id: "1", name: "Copy", reportsTo: "", department: "" }]);
  assert.equal(dup.ok, false);
  assert.match(dup.errors.map((error) => error.message).join(" "), /repeats ID 1/);
  const missing = computeOrgChart([{ id: "1", name: "A", reportsTo: "9" }]);
  assert.match(missing.errors[0].message, /not in the list/);
  const cycle = computeOrgChart([
    { id: "1", name: "A", reportsTo: "2" },
    { id: "2", name: "B", reportsTo: "1" },
  ]);
  assert.equal(cycle.ok, false);
  assert.match(cycle.errors.map((error) => error.message).join(" "), /cycle/);
  const roots = computeOrgChart([
    { id: "1", name: "A", reportsTo: "" },
    { id: "2", name: "B", reportsTo: "" },
  ]);
  assert.equal(roots.roots.length, 2);
});

test("sipoc numbering and empty columns", () => {
  const sample = batch1Example("sipoc");
  const numbered = computeSipoc(sample.columns, { numberProcess: true });
  assert.equal(numbered.process[0], "1. Receive order");
  const plain = computeSipoc(sample.columns, { numberProcess: false });
  assert.equal(plain.process[0], "Receive order");
  const empty = computeSipoc({ ...sample.columns, Customers: [] });
  assert.ok(empty.notes.some((note) => /Customers is empty/.test(note)));
});

test("pareto and run chart paste keep rows past the limit so evaluation can reject them", () => {
  const pareto = pasteBatch1("pareto", Array.from({ length: 51 }, (_, i) => `Cat ${i + 1},${i + 1}`).join("\n"), {});
  assert.equal(pareto.rows.length, 51);
  const paretoView = evaluateBatch1("pareto", { title: "Over", rows: pareto.rows, settings: batch1Example("pareto").settings });
  assert.equal(paretoView.pauseExport, true);
  assert.match(paretoView.errors.join(" "), /50 categories/);
  const run = pasteBatch1("runchart", Array.from({ length: 201 }, (_, i) => `P${i + 1},${i + 1},`).join("\n"), {});
  assert.equal(run.rows.length, 201);
  const runView = evaluateBatch1("runchart", { title: "Over", rows: run.rows, settings: batch1Example("runchart").settings });
  assert.equal(runView.pauseExport, true);
  assert.match(runView.errors.join(" "), /200 rows/);
  const gauge = pasteBatch1("gauge", "７２，０，１００，boxes", {});
  assert.equal(gauge.value, "72");
  assert.equal(gauge.max, "100");
  assert.equal(gauge.unit, "boxes");
});

test("gauge paste accepts a header row and rejects unrecognized text", () => {
  const headed = pasteBatch1("gauge", "value, min, max, unit\n45, 0, 90, km", {});
  assert.equal(headed.value, "45");
  assert.equal(headed.min, "0");
  assert.equal(headed.max, "90");
  assert.equal(headed.unit, "km");
  const bad = pasteBatch1("gauge", "hello world", {});
  assert.match(bad.hint, /Paste gauge values as value, min, max, unit/);
  const bands = rescaleGaugeBands(
    [{ from: 0, to: 50 }, { from: 50, to: 80 }, { from: 80, to: 100 }],
    0, 100, 0, 90,
  );
  assert.equal(bands[0].from, 0);
  assert.equal(bands[2].to, 90);
  assert.equal(bands[1].from, bands[0].to);
});

test("evaluateBatch1 default examples produce copy text without NaN", () => {
  for (const tool of ["pareto", "tchart", "raci", "comparison", "gauge", "runchart", "orgchart", "sipoc"]) {
    const view = evaluateBatch1(tool, batch1Example(tool));
    assert.equal(view.pauseExport, false, tool);
    assert.ok(view.copyText.length > 20, tool);
    assert.equal(/NaN|undefined/.test(JSON.stringify(view)), false, tool);
    assert.notEqual(view.copyText.trim(), view.summary);
  }
});
