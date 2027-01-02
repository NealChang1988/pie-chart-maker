import { wordFrequencies } from "../src/core/wordcloud.js";
import { wordExampleText } from "../src/ui/examples.js";
import { BATCH1_PAGES } from "./content-batch1.js";

function cloudAfter(lang) {
  return wordFrequencies(wordExampleText(lang), { lang, ignoreCommon: true }).words.slice(0, 6)
    .map((word) => `${word.word} ${word.count}`)
    .join("\n");
}

const PIE_BEFORE = "Food $450\nRent $1,200\nFood $50";
const PIE_AFTER = "Rent 1,200 (70.6%)\nFood 500 (29.4%)";
const PIE_BEFORE_DE = "Essen 450 €\nMiete 1.200 €\nEssen 50 €";
const PIE_AFTER_DE = "Miete 1.200 (70,6 %)\nEssen 500 (29,4 %)";
const PIE_BEFORE_JA = "食費 450円\n家賃 1,200円\n食費 50円";
const PIE_AFTER_JA = "家賃 1,200 (70.6%)\n食費 500 (29.4%)";

export const PAGES = [
  page({
    tool: "pie", path: "/", lang: "en", locale: "en", group: "pie", home: true,
    title: "Pie Chart Maker – Make a Pie Chart from Your Numbers",
    description: "Paste names and amounts and get a pie chart with percentages, ready to drop into a document or to print.",
    intro: "Paste names and amounts from a spreadsheet and get a pie chart with percentages you can put in a homework document.",
    limits: "Up to 50 slices.",
    how: [
      "Press Add slice for another row, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the numbers.",
    ],
    before: PIE_BEFORE, after: PIE_AFTER,
    faq: [
      ["Can I paste from a spreadsheet?", "Yes. Copy the cells and paste them into the box. Tabs, commas, and lines like Name 1200 all work, including $ and % signs."],
      ["Why did two rows with the same name become one?", "Names that match after trimming, ignoring capital letters, are added together. The first spelling is kept."],
      ["How do I make a donut?", "Move the hole slider. 0% is a full pie, and the hole can go up to 80%."],
      ["What if a number is negative?", "Pie charts can't show negative numbers. The row is marked in red so you can change it. Other rows still draw."],
      ["How many slices can I use?", "Up to 50 slices. A slice of 0 stays in the table and is not drawn."],
    ],
    related: [
      ["/bar-graph-maker/", "Bar"],
      ["/line-graph-maker/", "Line"],
      ["/scatter-plot-maker/", "Scatter"],
      ["/word-cloud-generator/", "Word Cloud"],
    ],
  }),
  page({
    tool: "bar", path: "/bar-graph-maker/", lang: "en", locale: "en", group: "bar",
    title: "Bar Graph Maker – Bar and Stacked Bar Graphs",
    description: "Compare categories with side-by-side or stacked bars, then save a picture or a CSV of the same numbers.",
    intro: "Compare categories such as months or classes with bars side by side or stacked.",
    limits: "Up to 100 categories and 5 series.",
    how: [
      "Press Add row for another category, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the numbers.",
    ],
    before: "Month, Sales\nJan, 12\nFeb, $18\nMar, 9\nApr, 21",
    after: "Jan 12, Feb 18, Mar 9, Apr 21\nTotal 60. Average 15.\nHighest Apr 21. Lowest Mar 9.",
    faq: [
      ["How do I compare two columns of numbers?", "Paste a category column plus up to five number columns. Choose Side by side or Stacked."],
      ["Can the bars run sideways?", "Choose Horizontal. Long category names are easier to read that way."],
      ["What does a blank cell mean?", "A blank cell is missing. It is not drawn and it is not counted as zero. The table shows a dash."],
      ["Can stacked bars include negatives?", "Stacked bars can't mix positive and negative numbers. Switch to Side by side."],
      ["How many categories can I plot?", "Up to 100 categories and 5 series."],
    ],
    related: [
      ["/", "Pie"],
      ["/line-graph-maker/", "Line"],
      ["/histogram-maker/", "Histogram"],
      ["/scatter-plot-maker/", "Scatter"],
    ],
    seeAlso: [
      ["/pareto-chart-maker/", "Pareto Chart Maker"],
      ["/gauge-chart-maker/", "Gauge Chart Maker"],
    ],
  }),
  page({
    tool: "word", path: "/word-cloud-generator/", lang: "en", locale: "en", group: "word",
    title: "Word Cloud Generator – Make a Word Cloud from Text",
    description: "Paste an essay or a word-and-count list and download a picture of the words that repeat.",
    intro: "Paste an essay, a row of answers, or a word-and-count list and see which words repeat.",
    limits: "Up to 100,000 characters, 5,000 count-list rows, and 300 drawn words.",
    how: [
      "Press Load example to bring the sample back, or press Clear to start fresh.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep the picture or the word counts.",
    ],
    before: wordExampleText("en"),
    after: cloudAfter("en"),
    faq: [
      ["Can I paste a whole essay?", "Yes, up to 100,000 characters. Common words are skipped unless you turn that off."],
      ["I already have word counts. What then?", "Switch to the word-and-count list and paste lines like word, count."],
      ["Why are some words missing from the picture?", "At most 300 words are drawn. If they do not fit, fewer are shown and the page says how many."],
      ["Can I change which words are skipped?", "Yes. Edit the skip list to add or remove words. You can also set a minimum word length."],
      ["What is counted as one word?", "Letters and digits stay together. An apostrophe inside a word is kept, so don't stays one word."],
    ],
    related: [
      ["/histogram-maker/", "Histogram"],
      ["/bar-graph-maker/", "Bar"],
      ["/", "Pie"],
    ],
    seeAlso: [
      ["/org-chart-maker/", "Org Chart Maker"],
      ["/raci-chart-maker/", "RACI Chart Maker"],
    ],
  }),
  page({
    tool: "line", path: "/line-graph-maker/", lang: "en", locale: "en", group: "line",
    title: "Line Graph Maker – Plot One or More Lines",
    description: "Plot one number per row, or up to five lines, in the order you typed them for a lab report.",
    intro: "Log one number per week in a science experiment, or up to five lines, and plot them in the order you typed.",
    limits: "Up to 500 points and 5 lines.",
    how: [
      "Press Add row for another point, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the numbers.",
    ],
    before: "Week 1, 3\nWeek 2, 5\nWeek 3, 4\nWeek 4, 8\nWeek 5, 10",
    after: "Minimum 3. Maximum 10.\nAverage 6. Change +7.\nAxis 0 to 10, step 2.",
    faq: [
      ["Will the points be sorted for me?", "No. Points stay in the order you type, and categories are spaced evenly."],
      ["What if one week is blank?", "Leave the cell blank. The line breaks there, the table shows a dash, and the average skips that cell."],
      ["How many points can I plot?", "Up to 500 points and 5 lines."],
      ["Can the vertical axis start at zero?", "Yes. Choose 0 or Auto under vertical axis start."],
    ],
    related: [
      ["/", "Pie"],
      ["/bar-graph-maker/", "Bar"],
      ["/scatter-plot-maker/", "Scatter"],
      ["/ja/line-graph/", "折れ線グラフ"],
    ],
    seeAlso: [
      ["/run-chart-maker/", "Run Chart Maker"],
    ],
  }),
  page({
    tool: "venn", path: "/venn-diagram-maker/", lang: "en", locale: "en", group: "venn",
    title: "Venn Diagram Maker – Compare 2 or 3 Sets",
    description: "Compare two or three lists and see the items that sit in only one list and the items that are shared.",
    intro: "Paste two or three lists, such as two classes' favourite sports, and see what is only in one list and what is shared.",
    limits: "Up to 500 items in each set, and at most 3 sets.",
    how: [
      "Press Load example to bring the sample back, or press Clear to start fresh.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this diagram or the region lists.",
    ],
    before: "Set A: 1, 2, 3, 4, 5\nSet B: 4, 5, 6, 7",
    after: "Only A: 1, 2, 3 (3)\nOnly B: 6, 7 (2)\nBoth: 4, 5 (2)\nUnion: 7",
    faq: [
      ["Do capital letters count as different items?", "By default Cat and cat are the same item. You can turn that off."],
      ["Can I type the region counts myself?", "Yes. Switch to counts and fill each region. The union is their sum."],
      ["Can I compare four lists?", "No. This page draws two or three sets."],
      ["Do the circles grow with the counts?", "No. The circles stay the same size so the labels stay easy to read. The numbers show each region."],
      ["How many items can each list hold?", "Up to 500 items in each set. Duplicates inside a set are removed."],
    ],
    related: [
      ["/", "Pie"],
      ["/bar-graph-maker/", "Bar"],
      ["/word-cloud-generator/", "Word Cloud"],
    ],
    seeAlso: [
      ["/t-chart-maker/", "T Chart Maker"],
      ["/comparison-chart-maker/", "Comparison Chart Maker"],
    ],
  }),
  page({
    tool: "scatter", path: "/scatter-plot-maker/", lang: "en", locale: "en", group: "scatter",
    title: "Scatter Plot Maker – Dots with a Trend Line",
    description: "Plot pairs of numbers as dots and, if you want, a straight line with its formula and R².",
    intro: "Plot pairs of numbers, such as study hours and a test score, as dots with an optional straight line.",
    limits: "Up to 2,000 points.",
    how: [
      "Press Add row for another point, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the numbers.",
    ],
    before: "(1, 2), (2, 4), (3, 5), (4, 4), (5, 5)",
    after: "y = 0.6x + 2.2\nR² = 0.6",
    extra: "R² is how closely the points follow the line (1 = exactly on the line).",
    faq: [
      ["What is the straight line?", "It is the straight line that sits as close to the points as it can. The page shows the formula when the line is on."],
      ["What does R² mean?", "R² is how closely the points follow the line (1 = exactly on the line)."],
      ["When is the line left off?", "A straight line needs at least two points. If every X value is the same, the page says a straight line can't be drawn."],
      ["How many points can I plot?", "Up to 2,000 points. Rows that are not numbers are skipped and counted."],
      ["Does this page explain the dots?", "No. It draws your dots and, if you turn it on, the straight line and its formula."],
    ],
    related: [
      ["/line-graph-maker/", "Line"],
      ["/bubble-chart-maker/", "Bubble"],
      ["/bar-graph-maker/", "Bar"],
      ["/", "Pie"],
    ],
  }),
  page({
    tool: "box", path: "/box-plot-maker/", lang: "en", locale: "en", group: "box",
    title: "Box Plot Maker – Quartiles, Whiskers and Outliers",
    description: "Turn columns of numbers into a box plot with the median, quartiles, whiskers, and outliers.",
    intro: "Paste one or more columns of numbers, such as class test scores, and see the median, quartiles, whiskers, and outliers.",
    limits: "Up to 5,000 numbers in a group, and up to 20 groups. Each group needs at least 2 numbers.",
    how: [
      "Press Add group for another column, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the summary.",
    ],
    before: "1, 2, 3, 4, 5, 6, 7, 8, 9",
    after: "Median 5. Q1 2.5. Q3 7.5.\nWhiskers 1 to 9. Mean 5.",
    extra: "Quartiles use the Median excluded method: when the count is odd, the median is left out of both halves. Other software, such as Excel or a calculator, may give slightly different quartiles.",
    faq: [
      ["Which quartile method is this?", "The default is Median excluded. For an odd count, the median is left out of both halves. You can switch to Median included. Excel and calculators may differ."],
      ["What is an outlier here?", "A point past the fence at 1.5 times the box height beyond Q1 or Q3. Whiskers stop at the furthest point still inside that fence."],
      ["How many numbers can a group hold?", "Up to 5,000 numbers in a group and 20 groups. A group with fewer than 2 numbers is marked so you can add one."],
      ["Can I paste a whole column?", "Yes. Paste one column from a spreadsheet. Empty cells and text are skipped, and the page says how many."],
    ],
    related: [
      ["/histogram-maker/", "Histogram"],
      ["/bar-graph-maker/", "Bar"],
      ["/scatter-plot-maker/", "Scatter"],
    ],
  }),
  page({
    tool: "histogram", path: "/histogram-maker/", lang: "en", locale: "en", group: "histogram",
    title: "Histogram Maker – Bins and Counts from Your Data",
    description: "See how a column of numbers spreads across equal ranges, with counts and percentages.",
    intro: "Paste a column of numbers, such as test scores or daily step counts, and see how they spread across ranges.",
    limits: "Up to 20,000 numbers and at most 100 bins.",
    how: [
      "Press Load example to bring the sample back, or press Clear to start fresh.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the bin counts.",
    ],
    before: "1, 2, 2, 3, 3, 3, 4, 4, 5, 9",
    after: "[1, 3) 3\n[3, 5) 5\n[5, 7) 1\n[7, 9] 1",
    faq: [
      ["How does Auto pick the ranges?", "Auto uses the square root of how many numbers you have, at least one range, then fits equal widths from the smallest number to the largest."],
      ["Which end of a range is included?", "Each range includes its start and not its end, except the last range, which includes both ends."],
      ["Can I choose the width?", "Yes. Set a bin width and a start. Numbers below the start are left out, and the page says how many."],
      ["How many numbers can I paste?", "Up to 20,000 numbers. More than 100 ranges asks you to use a wider bin width."],
    ],
    related: [
      ["/box-plot-maker/", "Box Plot"],
      ["/bar-graph-maker/", "Bar"],
      ["/word-cloud-generator/", "Word Cloud"],
    ],
    seeAlso: [
      ["/sipoc-diagram-maker/", "SIPOC Diagram Maker"],
    ],
  }),
  page({
    tool: "bubble", path: "/bubble-chart-maker/", lang: "en", locale: "en", group: "bubble",
    title: "Bubble Chart Maker – Size the Dots by a Third Number",
    description: "Place each item with two numbers and size the bubble from a third number, by area.",
    intro: "Give each item three numbers, such as a population, an area, and a per-person value, and size the bubble from the third.",
    limits: "Up to 200 bubbles. Size must be greater than 0.",
    how: [
      "Press Add row for another bubble, or press Load example to bring the sample back.",
      "Press Download PNG, Download SVG, or Copy image to take the picture.",
      "Press Copy link, Print, or Download CSV to keep this chart or the numbers.",
    ],
    before: "North: X 1, Y 2, Size 4\nEast: X 3, Y 5, Size 16\nSouth: X 5, Y 3, Size 36",
    after: "Radii 13.33 px, 26.67 px, and 40 px.\nX axis 0 to 5, step 1. Y axis 0 to 5, step 1.",
    faq: [
      ["Does a bigger number make a wider bubble?", "The area of the bubble matches Size, not the width alone. A size four times as large has twice the width."],
      ["Can the size be zero or blank?", "Size must be greater than 0. The row is marked if it is not. Blank rows are skipped."],
      ["How many bubbles can I draw?", "Up to 200. Bubbles can overlap, and the fill is partly see-through."],
      ["Can a bubble sit past the axis?", "A bubble may extend a little past the axis edge. Its radius still matches the table."],
    ],
    related: [
      ["/scatter-plot-maker/", "Scatter"],
      ["/", "Pie"],
      ["/bar-graph-maker/", "Bar"],
      ["/line-graph-maker/", "Line"],
    ],
  }),
  page({
    tool: "pie", path: "/de/", lang: "de", locale: "de", group: "pie", home: true,
    title: "Kreisdiagramm erstellen – online aus deinen Zahlen",
    description: "Füge Namen und Beträge ein und erhalte ein Kreisdiagramm mit Prozenten für Hausaufgaben oder Folien.",
    intro: "Füge Namen und Beträge aus einer Tabelle ein und erhalte ein Kreisdiagramm mit Prozenten für ein Dokument.",
    limits: "Höchstens 50 Segmente.",
    how: [
      "Drücke Segment hinzufügen für eine weitere Zeile, oder drücke Beispiel laden, um das Beispiel zurückzuholen.",
      "Drücke PNG herunterladen, SVG herunterladen oder Bild kopieren, um das Bild mitzunehmen.",
      "Drücke Link kopieren, Drucken oder CSV herunterladen, um dieses Diagramm oder die Zahlen zu behalten.",
    ],
    before: PIE_BEFORE_DE, after: PIE_AFTER_DE,
    faq: [
      ["Kann ich aus einer Tabelle einfügen?", "Ja. Kopiere die Zellen und füge sie ein. Tabulatoren, Kommas und Zeilen wie Name 1200 funktionieren, auch mit € und %."],
      ["Warum wurden zwei Zeilen mit demselben Namen zu einer?", "Namen, die nach dem Kürzen ohne Groß- und Kleinschreibung gleich sind, werden addiert. Die erste Schreibweise bleibt."],
      ["Wie mache ich einen Ring?", "Schiebe den Regler für das Loch. 0 % ist ein volles Kreisdiagramm, das Loch geht bis 80 %."],
      ["Was ist mit einer negativen Zahl?", "Kreisdiagramme können keine negativen Zahlen zeigen. Die Zeile wird rot markiert. Die anderen Zeilen bleiben gezeichnet."],
      ["Wie viele Segmente gehen?", "Höchstens 50. Ein Segment mit 0 bleibt in der Tabelle und wird nicht gezeichnet."],
    ],
    related: [
      ["/de/balkendiagramm-erstellen/", "Balkendiagramm"],
      ["/de/wortwolke-erstellen/", "Wortwolke"],
      ["/line-graph-maker/", "Line (English)"],
      ["/scatter-plot-maker/", "Scatter (English)"],
    ],
  }),
  page({
    tool: "bar", path: "/de/balkendiagramm-erstellen/", lang: "de", locale: "de", group: "bar",
    title: "Balkendiagramm erstellen – auch gestapelt",
    description: "Vergleiche Kategorien mit Balken Seite an Seite oder gestapelt und nimm Bild oder CSV mit.",
    intro: "Vergleiche Kategorien wie Monate oder Klassen mit Balken Seite an Seite oder gestapelt.",
    limits: "Höchstens 100 Kategorien und 5 Reihen.",
    how: [
      "Drücke Zeile hinzufügen für eine weitere Kategorie, oder drücke Beispiel laden, um das Beispiel zurückzuholen.",
      "Drücke PNG herunterladen, SVG herunterladen oder Bild kopieren, um das Bild mitzunehmen.",
      "Drücke Link kopieren, Drucken oder CSV herunterladen, um dieses Diagramm oder die Zahlen zu behalten.",
    ],
    before: "Monat, Umsatz\nJan, 12\nFeb, 18 €\nMär, 9\nApr, 21",
    after: "Jan 12, Feb 18, Mär 9, Apr 21\nSumme 60. Mittelwert 15.\nHöchster Wert Apr 21. Niedrigster Wert Mär 9.",
    faq: [
      ["Wie vergleiche ich zwei Zahlenspalten?", "Füge eine Kategoriespalte und bis zu fünf Zahlenspalten ein. Wähle Seite an Seite oder Gestapelt."],
      ["Können die Balken seitlich laufen?", "Wähle Waagerecht. Lange Namen liest du so leichter."],
      ["Was bedeutet eine leere Zelle?", "Eine leere Zelle fehlt. Sie wird nicht gezeichnet und nicht als 0 gezählt. Die Tabelle zeigt einen Strich."],
      ["Dürfen gestapelte Balken negativ sein?", "Gestapelte Balken können positive und negative Zahlen nicht mischen. Wechsle zu Seite an Seite."],
      ["Wie viele Kategorien gehen?", "Höchstens 100 Kategorien und 5 Reihen."],
    ],
    related: [
      ["/de/", "Kreisdiagramm"],
      ["/de/wortwolke-erstellen/", "Wortwolke"],
      ["/line-graph-maker/", "Line (English)"],
    ],
  }),
  page({
    tool: "word", path: "/de/wortwolke-erstellen/", lang: "de", locale: "de", group: "word",
    title: "Wortwolke erstellen – aus deinem Text",
    description: "Füge einen Text oder eine Liste aus Wort und Anzahl ein und lade ein Bild der häufigen Wörter herunter.",
    intro: "Füge einen Aufsatz, Antworten oder eine Liste aus Wort und Anzahl ein und sieh, welche Wörter sich wiederholen.",
    limits: "Höchstens 100.000 Zeichen, 5.000 Zeilen in der Zählliste und 300 gezeichnete Wörter.",
    how: [
      "Drücke Beispiel laden, um das Beispiel zurückzuholen, oder drücke Leeren, um neu zu beginnen.",
      "Drücke PNG herunterladen, SVG herunterladen oder Bild kopieren, um das Bild mitzunehmen.",
      "Drücke Link kopieren, Drucken oder CSV herunterladen, um das Bild oder die Wortzahlen zu behalten.",
    ],
    before: wordExampleText("de"),
    after: cloudAfter("de"),
    faq: [
      ["Kann ich einen ganzen Aufsatz einfügen?", "Ja, bis 100.000 Zeichen. Häufige Wörter werden ausgelassen, bis du das abschaltest."],
      ["Ich habe die Zahlen schon. Was dann?", "Wechsle zur Liste aus Wort und Anzahl und füge Zeilen wie Wort, Anzahl ein."],
      ["Warum fehlen Wörter im Bild?", "Es werden höchstens 300 Wörter gezeichnet. Wenn sie nicht passen, werden weniger gezeigt, und die Seite sagt wie viele."],
      ["Kann ich die Auslassliste ändern?", "Ja. Ergänze oder entferne Wörter in der Liste. Du kannst auch eine Mindestlänge setzen."],
    ],
    related: [
      ["/de/", "Kreisdiagramm"],
      ["/de/balkendiagramm-erstellen/", "Balkendiagramm"],
      ["/histogram-maker/", "Histogram (English)"],
    ],
  }),
  page({
    tool: "pie", path: "/ja/", lang: "ja", locale: "en", group: "pie", home: true,
    title: "円グラフ作成 – 数字を入れるだけでオンライン作成",
    description: "名前と金額を貼り付けると、割合つきの円グラフができます。宿題やスライドに貼れます。",
    intro: "表から名前と金額を貼り付けると、割合つきの円グラフができ、文書に貼れます。",
    limits: "スライスは50個までです。",
    how: [
      "行を足すときはスライスを追加を押し、見本に戻すときは例を読み込むを押します。",
      "絵を持ち帰るときはPNGをダウンロード、SVGをダウンロード、または画像をコピーを押します。",
      "同じグラフや数字を残すときはリンクをコピー、印刷、またはCSVをダウンロードを押します。",
    ],
    before: PIE_BEFORE_JA, after: PIE_AFTER_JA,
    faq: [
      ["表計算から貼り付けられますか？", "はい。セルをコピーして貼り付けてください。タブ、カンマ、名前と数字の行、それに円記号や％も読めます。"],
      ["同じ名前の行が1つになるのはなぜですか？", "空白を除き、大文字と小文字を区別しない同じ名前は足されます。最初の表記が残ります。"],
      ["ドーナツ型にするには？", "穴のスライダーを動かします。0%はふつうの円で、穴は80%までです。"],
      ["負の数はどうなりますか？", "円グラフには負の数を出せません。その行は赤くなり、ほかの行は描かれたままです。"],
      ["スライスは何個までですか？", "50個までです。0の行は表に残り、図には描きません。"],
    ],
    related: [
      ["/ja/bar-graph/", "棒グラフ"],
      ["/ja/line-graph/", "折れ線グラフ"],
      ["/ja/word-cloud/", "ワードクラウド"],
    ],
  }),
  page({
    tool: "bar", path: "/ja/bar-graph/", lang: "ja", locale: "en", group: "bar",
    title: "棒グラフ作成 – 積み上げにも対応",
    description: "項目を並べた棒や積み上げ棒で比べ、絵かCSVで持ち帰れます。",
    intro: "月やクラスなどの項目を、並べた棒または積み上げ棒で比べます。",
    limits: "項目は100個まで、系列は5本までです。",
    how: [
      "項目を足すときは行を追加を押し、見本に戻すときは例を読み込むを押します。",
      "絵を持ち帰るときはPNGをダウンロード、SVGをダウンロード、または画像をコピーを押します。",
      "同じグラフや数字を残すときはリンクをコピー、印刷、またはCSVをダウンロードを押します。",
    ],
    before: "月, 売上\n1月, 12\n2月, 18\n3月, 9\n4月, 21",
    after: "1月 12、2月 18、3月 9、4月 21\n合計 60。平均 15。\n最大 4月 21。最小 3月 9。",
    faq: [
      ["2列の数字を比べるには？", "項目の列と、最大5本の数値列を貼ります。並べるか積み上げを選びます。"],
      ["棒を横にできますか？", "横を選びます。長い項目名は横の方が読みやすいです。"],
      ["空欄はどうなりますか？", "空欄は欠けです。描かず、0にも数えません。表にはダッシュが出ます。"],
      ["積み上げに負の数は入れられますか？", "積み上げ棒グラフは正の数と負の数を混ぜられません。並べるに切り替えてください。"],
      ["項目は何個までですか？", "100個まで、系列は5本までです。"],
    ],
    related: [
      ["/ja/", "円グラフ"],
      ["/ja/line-graph/", "折れ線グラフ"],
      ["/ja/word-cloud/", "ワードクラウド"],
    ],
  }),
  page({
    tool: "line", path: "/ja/line-graph/", lang: "ja", locale: "en", group: "line",
    title: "折れ線グラフ作成 – 複数の線も描ける",
    description: "週ごとの数や、最大5本の線を、入力した順のまま実験レポート用に描けます。",
    intro: "実験で週に1つの数を記録したり、最大5本の線を、入力した順番のまま描けます。",
    limits: "点は500個まで、線は5本までです。",
    how: [
      "点を足すときは行を追加を押し、見本に戻すときは例を読み込むを押します。",
      "絵を持ち帰るときはPNGをダウンロード、SVGをダウンロード、または画像をコピーを押します。",
      "同じグラフや数字を残すときはリンクをコピー、印刷、またはCSVをダウンロードを押します。",
    ],
    before: "第1週, 3\n第2週, 5\n第3週, 4\n第4週, 8\n第5週, 10",
    after: "最小 3。最大 10。\n平均 6。変化 +7。\n軸は 0 から 10、間隔 2。",
    faq: [
      ["点は自動で並び替わりますか？", "いいえ。入力した順番のまま、間隔は均等です。"],
      ["1週分が空欄のときは？", "セルを空のままにします。線はそこで切れ、表はダッシュになり、平均はそのセルを除きます。"],
      ["点は何個までですか？", "500個まで、線は5本までです。"],
      ["縦軸を0から始められますか？", "はい。縦軸の始まりで 0 か自動を選びます。"],
    ],
    related: [
      ["/ja/", "円グラフ"],
      ["/ja/bar-graph/", "棒グラフ"],
      ["/ja/word-cloud/", "ワードクラウド"],
    ],
  }),
  page({
    tool: "word", path: "/ja/word-cloud/", lang: "ja", locale: "en", group: "word",
    title: "ワードクラウド作成 – 文章から無料で",
    description: "文章か、ことばと回数のリストを貼ると、繰り返すことばの絵ができます。",
    intro: "作文や回答、またはことばと回数のリストを貼ると、どのことばが繰り返すか見えます。",
    limits: "文章は10万文字まで、回数リストは5,000行まで、描く語は300までです。",
    how: [
      "見本に戻すときは例を読み込むを押し、最初からにするときはクリアを押します。",
      "絵を持ち帰るときはPNGをダウンロード、SVGをダウンロード、または画像をコピーを押します。",
      "絵や回数を残すときはリンクをコピー、印刷、またはCSVをダウンロードを押します。",
    ],
    before: wordExampleText("ja"),
    after: cloudAfter("ja"),
    faq: [
      ["作文をそのまま貼れますか？", "はい。10万文字までです。よく出ることばは、そのスイッチを切るまで除きます。"],
      ["回数はもう数えてあります。", "ことばと回数のリストに切り替え、ことば, 回数 の行を貼ってください。"],
      ["絵に出ないことばがあるのはなぜですか？", "描くのは300語までです。入りきらないときは少なく描き、何語中何語かを書きます。"],
      ["除くことばは変えられますか？", "はい。一覧で足したり消したりできます。最短の長さも指定できます。"],
      ["日本語の文章はどう分かれますか？", "日本語のページはブラウザの単語分割を使い、ない場合は文字種のかたまりに分けます。"],
    ],
    related: [
      ["/ja/", "円グラフ"],
      ["/ja/bar-graph/", "棒グラフ"],
      ["/ja/line-graph/", "折れ線グラフ"],
    ],
  }),
  ...BATCH1_PAGES,
];

function page(spec) {
  return {
    beforeLabel: spec.lang === "de" ? "Vorher" : spec.lang === "ja" ? "処理前" : "Before",
    afterLabel: spec.lang === "de" ? "Nachher" : spec.lang === "ja" ? "処理後" : "After",
    howTitle: spec.lang === "de" ? "So funktioniert es" : spec.lang === "ja" ? "使い方" : "How it works",
    exampleTitle: spec.lang === "de" ? "Beispiel" : spec.lang === "ja" ? "例" : "Example",
    faqTitle: spec.lang === "de" ? "Fragen und Antworten" : spec.lang === "ja" ? "よくある質問" : "Questions",
    relatedTitle: spec.lang === "de" ? "Ähnliche Werkzeuge" : spec.lang === "ja" ? "関連ツール" : "Related tools",
    extra: "",
    ...spec,
  };
}

export const INFO = {
  about: {
    path: "/about",
    title: "About",
    description: "A free, small independent site. Charts are drawn in your browser, and you can write by email.",
    h1: "About",
  },
  privacy: {
    path: "/privacy",
    title: "Privacy",
    description: "Numbers and files stay in your browser. Privacy-focused Google Analytics counts visits. Chart data is not sent.",
    h1: "Privacy",
  },
};
