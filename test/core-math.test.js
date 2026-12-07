import test from "node:test";
import assert from "node:assert/strict";
import { computePie } from "../src/core/pie.js";
import { computeBar } from "../src/core/bar.js";
import { wordFrequencies, wordFontSize, layoutWords, STOPWORDS, tokenize } from "../src/core/wordcloud.js";
import { computeLine } from "../src/core/line.js";
import { computeVenn, sumCounts } from "../src/core/venn.js";
import { computeScatter } from "../src/core/scatter.js";
import { quartiles } from "../src/core/box.js";
import { computeHistogram } from "../src/core/histogram.js";
import { computeBubble } from "../src/core/bubble.js";
import { niceAxis } from "../src/core/ticks.js";

function close(actual, expected, digits = 6) {
  assert.ok(Math.abs(actual - expected) < 10 ** -digits, `${actual} ~= ${expected}`);
}

test("pie examples A B C D, negative row, zeros, and a full slice", () => {
  const a = computePie([
    { name: "Rent", value: 1200, row: 1 },
    { name: "Food", value: 450, row: 2 },
    { name: "Transport", value: 150, row: 3 },
    { name: "Fun", value: 200, row: 4 },
  ]);
  assert.equal(a.ok, true);
  assert.equal(a.total, 2000);
  const byName = Object.fromEntries(a.slices.map((slice) => [slice.name, slice]));
  close(byName.Rent.percent, 60);
  close(byName.Rent.angleDisplay, 216);
  close(byName.Food.percent, 22.5);
  close(byName.Food.angleDisplay, 81);
  close(byName.Transport.percent, 7.5);
  close(byName.Transport.angleDisplay, 27);
  close(byName.Fun.percent, 10);
  close(byName.Fun.angleDisplay, 36);
  close(a.slices.reduce((sum, slice) => sum + slice.angle, 0), 360);

  const b = computePie([
    { name: "Food", value: 450, row: 1 },
    { name: "Rent", value: 1200, row: 2 },
    { name: "Food", value: 50, row: 3 },
  ]);
  assert.equal(b.total, 1700);
  const food = b.slices.find((slice) => slice.name === "Food");
  const rent = b.slices.find((slice) => slice.name === "Rent");
  assert.equal(food.value, 500);
  close(rent.percent, 70.6, 1);
  close(rent.angleDisplay, 254.1, 1);
  close(food.percent, 29.4, 1);
  close(food.angleDisplay, 105.9, 1);
  assert.equal(b.notes.find((note) => note.type === "merged").message, "Merged 2 rows named Food");

  const c = computePie([
    { name: "A", value: 1, row: 1 },
    { name: "B", value: 1, row: 2 },
    { name: "C", value: 1, row: 3 },
  ], { decimals: 1 });
  assert.deepEqual(c.slices.map((slice) => slice.percent), [33.3, 33.3, 33.3]);
  close(c.slices.reduce((sum, slice) => sum + slice.percent, 0), 99.9, 6);
  const exact = computePie([
    { name: "A", value: 1, row: 1 },
    { name: "B", value: 1, row: 2 },
    { name: "C", value: 1, row: 3 },
  ], { decimals: 0, exact100: true });
  assert.deepEqual(exact.slices.map((slice) => slice.percent), [34, 33, 33]);
  assert.deepEqual(exact.slices.map((slice) => slice.angleDisplay), [120, 120, 120]);

  const d = computePie([
    { name: "A", value: 90, row: 1 },
    { name: "B", value: 6, row: 2 },
    { name: "C", value: 2, row: 3 },
    { name: "D", value: 2, row: 4 },
  ], { otherThreshold: 3, decimals: 0 });
  assert.deepEqual(d.slices.map((slice) => slice.name), ["A", "B", "Other"]);
  assert.deepEqual(d.slices.map((slice) => slice.percent), [90, 6, 4]);

  const negative = computePie([
    { name: "A", value: 5, row: 1 },
    { name: "B", value: 4, row: 2 },
    { name: "C", value: -2, row: 3 },
  ]);
  assert.equal(negative.ok, false);
  assert.equal(negative.errors[0].message, "Pie charts can't show negative numbers. Row 3 is negative.");

  const zeros = computePie([{ name: "A", value: 0, row: 1 }, { name: "B", value: 0, row: 2 }]);
  assert.equal(zeros.ok, false);
  assert.equal(zeros.errors[0].message, "Enter at least one number greater than 0.");

  const full = computePie([{ name: "Only", value: 10, row: 1 }]);
  assert.equal(full.slices[0].percent, 100);
  assert.equal(full.slices[0].angle, 360);

  const tooMany = computePie(Array.from({ length: 51 }, (_, i) => ({ name: `S${i}`, value: 1, row: i + 1 })));
  assert.equal(tooMany.ok, false);
  assert.match(tooMany.errors[0].message, /50/);
});

test("bar summary and axes", () => {
  const bar = computeBar([
    { name: "Jan", values: [12] },
    { name: "Feb", values: [18] },
    { name: "Mar", values: [9] },
    { name: "Apr", values: [21] },
  ], { seriesNames: ["Sales"] });
  assert.equal(bar.total, 60);
  assert.equal(bar.average, 15);
  assert.equal(bar.highest.category, "Apr");
  assert.equal(bar.highest.value, 21);
  assert.equal(bar.lowest.category, "Mar");
  assert.equal(bar.lowest.value, 9);
  assert.equal(bar.axis.step, 5);
  assert.equal(bar.axis.min, 0);
  assert.equal(bar.axis.max, 25);

  const stacked = computeBar([
    { name: "Q1", values: [10, 5] },
    { name: "Q2", values: [8, 12] },
  ], { seriesNames: ["A", "B"], stacked: true });
  assert.deepEqual(stacked.rows.map((row) => row.stack), [15, 20]);
  assert.equal(stacked.axis.min, 0);
  assert.equal(stacked.axis.max, 20);
  assert.equal(stacked.axis.step, 5);
  assert.equal(stacked.perSeries[0].total, 18);
  assert.equal(stacked.highest.value, 12);
  assert.equal(stacked.lowest.value, 5);

  const mixed = computeBar([{ name: "Q1", values: [5, -2] }], { stacked: true, seriesNames: ["A", "B"] });
  assert.equal(mixed.ok, false);
  assert.match(mixed.errors[0].message, /Side by side/);

  const missing = computeBar([{ name: "Jan", values: [10, null] }, { name: "Feb", values: [null, 4] }], { seriesNames: ["A", "B"] });
  assert.equal(missing.average, 7);
  assert.equal(missing.rows[0].values[1], null);

  const tooMany = computeBar(Array.from({ length: 101 }, (_, i) => ({ name: `C${i}`, values: [1] })));
  assert.equal(tooMany.ok, false);
  assert.match(tooMany.errors[0].message, /100/);
});

test("word cloud counts, ignore list, and font size", () => {
  const a = wordFrequencies("Apple banana apple. Cherry, banana! Apple?");
  assert.deepEqual(a.words, [
    { word: "apple", count: 3 },
    { word: "banana", count: 2 },
    { word: "cherry", count: 1 },
  ]);

  const sentence = "The cat saw the dog and the dog saw the cat run";
  const off = wordFrequencies(sentence, { ignoreCommon: false });
  assert.deepEqual(off.words, [
    { word: "the", count: 4 },
    { word: "cat", count: 2 },
    { word: "dog", count: 2 },
    { word: "saw", count: 2 },
    { word: "and", count: 1 },
    { word: "run", count: 1 },
  ]);
  const on = wordFrequencies(sentence, { ignoreCommon: true });
  assert.deepEqual(on.words, [
    { word: "cat", count: 2 },
    { word: "dog", count: 2 },
    { word: "saw", count: 2 },
    { word: "run", count: 1 },
  ]);
  const curly = wordFrequencies("don't don’t Don't");
  assert.deepEqual(curly.words, [{ word: "don't", count: 3 }]);
  const ja = tokenize("学校で楽しかった", "ja");
  assert.ok(ja.some((word) => word.includes("学校") || word.length >= 2));
  assert.equal(ja.includes("っ"), false);
  assert.equal(ja.includes("楽"), false);
  assert.ok(STOPWORDS.en.includes("the") && STOPWORDS.en.includes("and"));
  assert.ok(STOPWORDS.en.length >= 100);
  assert.ok(STOPWORDS.de.length >= 100);
  assert.ok(STOPWORDS.ja.length >= 80);

  assert.equal(wordFontSize(5, 5, 5, 14, 72), 43);
  assert.equal(wordFontSize(1, 1, 3, 14, 72), 14);
  assert.equal(wordFontSize(3, 1, 3, 14, 72), 72);
  assert.equal(wordFontSize(2, 1, 3, 14, 72), 43);

  const layout = layoutWords(a.words, { width: 800, height: 500, vertical: false });
  assert.equal(layout.shown, 3);
  for (const word of layout.placed) {
    assert.ok(word.left >= 0 && word.top >= 0 && word.right <= 800 && word.bottom <= 500);
  }
  const long = Array.from({ length: 300 }, (_, i) => ({ word: `extraordinarilylongtoken${i}`, count: 300 - i }));
  const crowded = layoutWords(long, { width: 320, height: 180, maxWords: 300, minSize: 14, maxSize: 48 });
  assert.ok(crowded.shown < crowded.total);
  assert.ok(crowded.shown > 0);
});

test("line examples", () => {
  const line = computeLine([
    { x: "Week 1", values: [3] },
    { x: "Week 2", values: [5] },
    { x: "Week 3", values: [4] },
    { x: "Week 4", values: [8] },
    { x: "Week 5", values: [10] },
  ], { seriesNames: ["Height"] });
  assert.equal(line.series[0].min, 3);
  assert.equal(line.series[0].max, 10);
  assert.equal(line.series[0].average, 6);
  assert.equal(line.series[0].change, 7);
  assert.equal(line.axis.min, 0);
  assert.equal(line.axis.max, 10);
  assert.equal(line.axis.step, 2);

  const gap = computeLine([{ x: "A", values: [3] }, { x: "B", values: [null] }, { x: "C", values: [4] }]);
  assert.equal(gap.series[0].average, 3.5);
  assert.equal(gap.series[0].segments.length, 2);
  assert.equal(gap.series[0].segments[0].length, 1);
  assert.equal(gap.series[0].segments[1][0].index, 2);
});

test("venn regions", () => {
  const a = computeVenn([
    { name: "A", items: ["1", "2", "3", "4", "5"] },
    { name: "B", items: ["4", "5", "6", "7"] },
  ]);
  assert.deepEqual(a.regions.onlyA, ["1", "2", "3"]);
  assert.deepEqual(a.regions.onlyB, ["6", "7"]);
  assert.deepEqual(a.regions.both, ["4", "5"]);
  assert.equal(a.union, 7);

  const b = computeVenn([
    { name: "A", items: ["1", "2", "3", "4", "5"] },
    { name: "B", items: ["4", "5", "6", "7"] },
    { name: "C", items: ["5", "7", "8"] },
  ]);
  assert.deepEqual(b.regions.all, ["5"]);
  assert.deepEqual(b.regions.onlyAB, ["4"]);
  assert.deepEqual(b.regions.onlyBC, ["7"]);
  assert.deepEqual(b.regions.onlyAC, []);
  assert.deepEqual(b.regions.onlyA, ["1", "2", "3"]);
  assert.deepEqual(b.regions.onlyB, ["6"]);
  assert.deepEqual(b.regions.onlyC, ["8"]);
  assert.equal(b.union, 8);
  assert.equal(sumCounts([3, 2, 2]), 7);
});

test("scatter line without NaN", () => {
  const result = computeScatter([
    { x: 1, y: 2 },
    { x: 2, y: 4 },
    { x: 3, y: 5 },
    { x: 4, y: 4 },
    { x: 5, y: 5 },
  ]);
  close(result.meanX, 3);
  close(result.meanY, 4);
  close(result.sxx, 10);
  close(result.sxy, 6);
  close(result.syy, 6);
  close(result.line.slope, 0.6);
  close(result.line.intercept, 2.2);
  close(result.line.r2, 0.6);
  assert.equal(result.line.equation, "y = 0.6x + 2.2");
  assert.equal(result.line.r2Text, "0.6");

  const xSame = computeScatter([{ x: 2, y: 1 }, { x: 2, y: 4 }, { x: 2, y: 3 }]);
  assert.equal(xSame.line.ok, false);
  assert.equal(xSame.line.message, "A straight line can't be drawn because every X value is the same.");
  assert.ok(!JSON.stringify(xSame).includes("NaN"));

  const ySame = computeScatter([{ x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }]);
  assert.equal(ySame.line.ok, true);
  close(ySame.line.slope, 0);
  assert.equal(ySame.line.r2, null);
  assert.equal(ySame.line.r2Message, "R² isn't defined when every Y value is the same.");
  assert.ok(!JSON.stringify(ySame).includes("NaN"));
});

test("box plot methods, fences, and mean", () => {
  const excluded = quartiles([1, 2, 3, 4, 5, 6, 7, 8, 9], "excluded");
  assert.equal(excluded.median, 5);
  assert.equal(excluded.q1, 2.5);
  assert.equal(excluded.q3, 7.5);
  assert.equal(excluded.iqr, 5);
  assert.equal(excluded.whiskerLow, 1);
  assert.equal(excluded.whiskerHigh, 9);
  assert.deepEqual(excluded.outliers, []);
  assert.equal(excluded.mean, 5);

  const included = quartiles([1, 2, 3, 4, 5, 6, 7, 8, 9], "included");
  assert.equal(included.q1, 3);
  assert.equal(included.q3, 7);
  assert.equal(included.iqr, 4);
  assert.equal(included.whiskerLow, 1);
  assert.equal(included.whiskerHigh, 9);

  const even = quartiles([2, 4, 4, 5, 6, 7, 8, 30], "excluded");
  assert.equal(even.median, 5.5);
  assert.equal(even.q1, 4);
  assert.equal(even.q3, 7.5);
  assert.equal(even.iqr, 3.5);
  close(even.upperFence, 12.75);
  close(even.lowerFence, -1.25);
  assert.deepEqual(even.outliers, [30]);
  assert.equal(even.whiskerHigh, 8);
  assert.equal(even.whiskerLow, 2);
  assert.equal(even.mean, 8.25);
  assert.equal(quartiles([2, 4, 4, 5, 6, 7, 8, 30], "included").q1, 4);
});

test("histogram bins, last edge, floating width, and equal data", () => {
  const data = [1, 2, 2, 3, 3, 3, 4, 4, 5, 9];
  const auto = computeHistogram(data, {});
  assert.equal(auto.bins.length, 4);
  assert.deepEqual(auto.bins.map((bin) => bin.count), [3, 5, 1, 1]);
  assert.equal(auto.bins[0].lo, 1);
  assert.equal(auto.bins[0].hi, 3);
  assert.equal(auto.bins[3].last, true);
  assert.equal(auto.n, 10);

  const fixed = computeHistogram(data, { binWidth: 2, start: 0 });
  assert.deepEqual(fixed.bins.map((bin) => [bin.lo, bin.hi, bin.count]), [
    [0, 2, 1],
    [2, 4, 5],
    [4, 6, 3],
    [6, 8, 0],
    [8, 10, 1],
  ]);
  assert.deepEqual(fixed.bins.map((bin) => bin.percent), [10, 50, 30, 0, 10]);

  const fine = computeHistogram([0, 0.1, 0.2, 0.3], { binWidth: 0.1, start: 0 });
  assert.equal(fine.ok, true);
  assert.deepEqual(fine.bins.map((bin) => bin.count), [1, 1, 2]);
  assert.equal(fine.bins.at(-1).hi, 0.3);

  const same = computeHistogram([5, 5, 5], {});
  assert.equal(same.bins.length, 1);
  assert.equal(same.bins[0].count, 3);
});

test("bubble radii and axes", () => {
  const bubble = computeBubble([
    { x: 1, y: 2, size: 4, row: 1 },
    { x: 3, y: 5, size: 16, row: 2 },
    { x: 5, y: 3, size: 36, row: 3 },
  ], { maxRadius: 40 });
  assert.deepEqual(bubble.points.map((point) => point.radius), [13.33, 26.67, 40]);
  assert.equal(bubble.xAxis.min, 0);
  assert.equal(bubble.xAxis.max, 5);
  assert.equal(bubble.xAxis.step, 1);
  assert.equal(bubble.yAxis.min, 0);
  assert.equal(bubble.yAxis.max, 5);
  assert.equal(bubble.yAxis.step, 1);
  const bad = computeBubble([{ x: 1, y: 1, size: 0, row: 2 }]);
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0].message, /Row 2/);
});

test("axis ticks stay finite", () => {
  const a = niceAxis({ min: 0, max: 21, zeroBase: true });
  assert.equal(a.step, 5);
  assert.equal(a.min, 0);
  assert.equal(a.max, 25);
  const b = niceAxis({ min: 0, max: 20, zeroBase: true });
  assert.equal(b.step, 5);
  assert.equal(b.max, 20);
  const c = niceAxis({ min: 0, max: 10, zeroBase: true });
  assert.equal(c.step, 2);
  assert.equal(c.max, 10);
  const d = niceAxis({ min: 0, max: 5, zeroBase: true });
  assert.equal(d.step, 1);
  assert.equal(d.max, 5);

  for (const spec of [
    { min: -8, max: 21, zeroBase: true },
    { min: 0, max: 0, zeroBase: true },
    { min: 10, max: 10, zeroBase: true },
    { min: 10, max: 10, zeroBase: false },
    { min: -4, max: -4, zeroBase: false },
    { min: -3, max: 0.2, zeroBase: false },
  ]) {
    const axis = niceAxis(spec);
    assert.ok(Number.isFinite(axis.min) && Number.isFinite(axis.max) && Number.isFinite(axis.step));
    assert.ok(axis.step > 0);
    assert.ok(axis.ticks.length <= 7);
    assert.ok(axis.ticks.every((tick) => Number.isFinite(tick)));
  }
});
