import test from "node:test";
import assert from "node:assert/strict";
import { parseNumber, formatNumber, formatAngle, numberErrorText } from "../src/core/parse-numbers.js";
import { parseBlock, detectHeader } from "../src/core/parse-table.js";
import { toCsv, parseCsv } from "../src/core/csv.js";
import { encodeHash, encodeHashAuto, decodeHash } from "../src/core/hash.js";

test("english and japanese number rules", () => {
  const cases = [
    ["1,200", 1200],
    ["1,200,000", 1200000],
    ["$1,200", 1200],
    ["1200 USD", 1200],
    ["EUR 50", 50],
    ["45%", 45],
    ["１２００", 1200],
    ["45％", 45],
    ["3,5", 3.5],
    ["3,25", 3.25],
    ["1,2345", 1.2345],
    ["1.200", 1.2],
    ["-5", -5],
    ["−5", -5],
    ["1,200.50", 1200.5],
  ];
  for (const locale of ["en", "ja"]) {
    for (const [input, value] of cases) {
      const parsed = parseNumber(input, locale);
      assert.equal(parsed.ok, true, `${locale} ${input}`);
      assert.equal(parsed.value, value, `${locale} ${input}`);
    }
  }
  assert.equal(parseNumber("$1,200", "en").currency, true);
  assert.equal(parseNumber("45%", "en").percent, true);
});

test("german number rules", () => {
  assert.equal(parseNumber("3,5", "de").value, 3.5);
  assert.equal(parseNumber("1.200", "de").value, 1200);
  assert.equal(parseNumber("1.200,50", "de").value, 1200.5);
  assert.equal(parseNumber("1,200", "de").value, 1.2);
  assert.equal(parseNumber("-5", "de").value, -5);
  assert.equal(parseNumber("１２００", "de").value, 1200);
});

test("rejects text, too many decimals, and huge values", () => {
  for (const bad of ["abc", "NaN", "Infinity", "1e3", "1E10", "food"]) {
    const parsed = parseNumber(bad, "en");
    assert.equal(parsed.ok, false, bad);
    assert.equal(parsed.reason, "text");
  }
  const decimals = parseNumber("1.2345678", "en");
  assert.equal(decimals.ok, false);
  assert.equal(decimals.reason, "decimals");
  assert.match(numberErrorText(decimals, 4), /Row 4: use at most 6 decimal places/);
  assert.equal(parseNumber("1.234567", "en").ok, true);
  assert.equal(parseNumber("1000000000000", "en").ok, true);
  assert.equal(parseNumber("1000000000000", "en").value, 1e12);
  const huge = parseNumber("1000000000001", "en");
  assert.equal(huge.ok, false);
  assert.equal(huge.reason, "range");
  assert.match(numberErrorText(huge, 2, "Value"), /too large/);
  assert.match(numberErrorText(huge, 2, "Value"), /1,000,000,000,000/);
  assert.deepEqual(parseBlock("A 1.1234567", { multiSeries: false }).rows[0], ["A", "1.1234567"]);
  assert.deepEqual(parseBlock("B 2000000000000", { multiSeries: false }).rows[0], ["B", "2000000000000"]);
  assert.equal(parseNumber("", "en").reason, "empty");
  assert.equal(parseNumber("   ", "en").reason, "empty");
  const text = parseNumber("abc", "en");
  assert.match(numberErrorText(text, 3, "Value"), /Row 3, Value: "abc" is not a number/);
});

test("display format keeps exports plain and shows locale punctuation", () => {
  assert.equal(formatNumber(2000, "en", 2), "2,000");
  assert.equal(formatNumber(2000, "ja", 2), "2,000");
  assert.equal(formatNumber(2000, "de", 2), "2.000");
  assert.equal(formatNumber(70.6, "de", 1), "70,6");
  assert.equal(formatNumber(1.2, "en", 3), "1.2");
});

test("scatter accepts space-separated number pairs", () => {
  const block = parseBlock("2 1\n2 5\n2 7", { multiSeries: true, locale: "en" });
  assert.equal(block.mode, "space");
  assert.deepEqual(block.rows, [["2", "1"], ["2", "5"], ["2", "7"]]);
});

test("angles use the page decimal mark", () => {
  assert.equal(formatAngle(254.1, "en"), "254.1°");
  assert.equal(formatAngle(0.5, "de"), "0,5°");
  assert.equal(formatAngle(216, "de"), "216°");
});

test("line splitter, headers, and empty rows", () => {
  const tab = parseBlock("A\t1\t2\nB\t3\t4", { multiSeries: true });
  assert.equal(tab.mode, "tab");
  assert.deepEqual(tab.rows, [["A", "1", "2"], ["B", "3", "4"]]);

  const csv = parseBlock("Jan, 12\nFeb, 18\nMar, 9", { multiSeries: true, locale: "en" });
  assert.equal(csv.mode, "csv");
  assert.equal(csv.rows.length, 3);
  assert.deepEqual(csv.rows[0], ["Jan", "12"]);

  const semi = parseBlock("Jan;12\nFeb;18", { multiSeries: true });
  assert.equal(semi.mode, "csv-semi");

  const pie = parseBlock("Rent, 1,200\nNet income 5000\nFood $450", { multiSeries: false });
  assert.equal(pie.mode, "earliest");
  assert.deepEqual(pie.rows[0], ["Rent", "1,200"]);
  assert.deepEqual(pie.rows[1], ["Net income", "5000"]);
  assert.deepEqual(pie.rows[2], ["Food", "$450"]);
  assert.equal(parseNumber(pie.rows[0][1], "en").value, 1200);
  assert.equal(parseNumber(pie.rows[2][1], "en").value, 450);

  const skipped = parseBlock("Food, 1\n\n\nRent, 2\n", { multiSeries: false });
  assert.equal(skipped.skippedEmpty, 2);
  assert.equal(skipped.rows.length, 2);

  const headed = parseBlock("Month, Sales\nJan, 12\nFeb, 18", { multiSeries: true });
  assert.equal(detectHeader(headed.rows, [1], "en"), true);
  const noHead = parseBlock("Jan, 12\nFeb, 18", { multiSeries: true });
  assert.equal(detectHeader(noHead.rows, [1], "en"), false);

  const score = parseBlock("Score\n10\n20", { multiSeries: false });
  assert.equal(detectHeader(score.rows, [0], "en"), true);

  const decimals = parseBlock("A 1.1234567\nB 2", { multiSeries: false });
  assert.deepEqual(decimals.rows, [["A", "1.1234567"], ["B", "2"]]);
  assert.equal(detectHeader(decimals.rows, [1], "en"), false);
  const huge = parseBlock("A 2000000000000\nB 2", { multiSeries: false });
  assert.deepEqual(huge.rows, [["A", "2000000000000"], ["B", "2"]]);
  assert.equal(detectHeader(huge.rows, [1], "en"), false);

  const spacedHead = parseBlock("Name Value\nA 5\nB 2", { multiSeries: false });
  assert.equal(spacedHead.mode, "space-header");
  assert.deepEqual(spacedHead.rows, [["Name", "Value"], ["A", "5"], ["B", "2"]]);
  assert.equal(detectHeader(spacedHead.rows, [1], "en"), true);
  assert.deepEqual(parseBlock("Net income 5000\nFood 450", { multiSeries: false }).rows, [
    ["Net income", "5000"],
    ["Food", "450"],
  ]);
});

test("tab and semicolon keep decimal commas, with or without a header", () => {
  const deTab = parseBlock("Miete\t1.200,50\nEssen\t99,50", { locale: "de" });
  assert.equal(deTab.mode, "tab");
  assert.deepEqual(deTab.rows, [["Miete", "1.200,50"], ["Essen", "99,50"]]);
  assert.equal(parseNumber(deTab.rows[0][1], "de").value, 1200.5);
  assert.equal(parseNumber(deTab.rows[1][1], "de").value, 99.5);
  assert.equal(detectHeader(deTab.rows, [1], "de"), false);

  const deTabHead = parseBlock("Name\tWert\nMiete\t1.200,50\nEssen\t99,50", { locale: "de" });
  assert.equal(detectHeader(deTabHead.rows, [1], "de"), true);
  assert.equal(parseNumber(deTabHead.rows[1][1], "de").value, 1200.5);
  assert.equal(deTabHead.rows[0][0], "Name");

  const enTab = parseBlock("A\t3,5\nB\t1,5", { locale: "en" });
  assert.deepEqual(enTab.rows, [["A", "3,5"], ["B", "1,5"]]);
  assert.equal(parseNumber(enTab.rows[0][1], "en").value, 3.5);
  assert.equal(parseNumber(enTab.rows[1][1], "en").value, 1.5);
  assert.equal(detectHeader(enTab.rows, [1], "en"), false);

  const enTabHead = parseBlock("Name\tValue\nA\t3,5\nB\t1,5", { locale: "en" });
  assert.equal(detectHeader(enTabHead.rows, [1], "en"), true);
  assert.equal(parseNumber(enTabHead.rows[1][1], "en").value, 3.5);

  const deSemi = parseBlock("Miete;1.200,50\nEssen;99,50", { locale: "de" });
  assert.equal(deSemi.mode, "csv-semi");
  assert.deepEqual(deSemi.rows, [["Miete", "1.200,50"], ["Essen", "99,50"]]);
  assert.equal(parseNumber(deSemi.rows[0][1], "de").value, 1200.5);
  assert.equal(detectHeader(deSemi.rows, [1], "de"), false);

  const deSemiHead = parseBlock("Name;Wert\nMiete;1.200,50\nEssen;99,50", { locale: "de" });
  assert.equal(detectHeader(deSemiHead.rows, [1], "de"), true);
  assert.equal(parseNumber(deSemiHead.rows[1][1], "de").value, 1200.5);

  const quoted = parseBlock('Rent,"1,200"\nFood,450', { locale: "en" });
  assert.equal(quoted.mode, "csv");
  assert.equal(parseNumber(quoted.rows[0][1], "en").value, 1200);
  assert.equal(parseNumber(quoted.rows[1][1], "en").value, 450);
});

test("quoted thousands from Sheets and Excel stay in the table", () => {
  const sheets = "\uFEFFName,Value\r\nRent,\"1,200\"\r\nFood,\"450\"\r\n";
  const fromSheets = parseBlock(sheets, { multiSeries: false, locale: "en" });
  assert.equal(fromSheets.mode, "csv");
  assert.equal(parseNumber(fromSheets.rows[1][1], "en").value, 1200);
  assert.equal(parseNumber(fromSheets.rows[2][1], "en").value, 450);

  const excelTsv = "Name\tValue\r\nRent\t1,200\r\nFood\t450\r\n";
  const fromExcel = parseBlock(excelTsv, { multiSeries: false, locale: "en" });
  assert.equal(fromExcel.mode, "tab");
  assert.equal(parseNumber(fromExcel.rows[1][1], "en").value, 1200);
  assert.equal(parseNumber(fromExcel.rows[2][1], "en").value, 450);

  const excelDe = "\uFEFFName;Wert\r\nMiete;\"1.200,50\"\r\nEssen;\"3,5\"\r\n";
  const fromDe = parseBlock(excelDe, { multiSeries: false, locale: "de" });
  assert.equal(fromDe.mode, "csv-semi");
  assert.equal(parseNumber(fromDe.rows[1][1], "de").value, 1200.5);
  assert.equal(parseNumber(fromDe.rows[2][1], "de").value, 3.5);
});

test("csv export round trip, BOM, CRLF, and formula guard", () => {
  const matrix = [
    ["Name", "Value"],
    ["Hello, world", 12],
    ['He said "hi"', 3],
    ["東京", 7],
    ["=1+1", 1],
    [-5, 2],
  ];
  const csv = toCsv(matrix);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.includes("\r\n"));
  assert.ok(csv.includes("'=1+1"));
  const rows = parseCsv(csv);
  assert.equal(rows[1][0], "Hello, world");
  assert.equal(rows[2][0], 'He said "hi"');
  assert.equal(rows[3][0], "東京");
  assert.equal(rows[4][0], "'=1+1");
  assert.equal(rows[5][0], "-5");
  assert.equal(rows[1][1], "12");
});

test("hash round trip plain and compressed", async () => {
  const data = { v: 1, tool: "pie", rows: [{ name: "Rent", value: 1200 }] };
  const plain = encodeHash(data);
  assert.equal(plain[0], "0");
  assert.deepEqual(await decodeHash(plain), data);
  const auto = await encodeHashAuto(data);
  assert.ok(auto[0] === "0" || auto[0] === "1");
  assert.deepEqual(await decodeHash(auto), data);
  const big = { v: 1, note: "rent ".repeat(80), rows: Array.from({ length: 30 }, (_, i) => ({ name: `Row ${i}`, value: i })) };
  const compressed = await encodeHashAuto(big);
  assert.equal(compressed[0], "1");
  assert.deepEqual(await decodeHash(compressed), big);
});
