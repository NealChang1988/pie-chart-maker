/** Opening examples. The same numbers are drawn on every language of a tool. */

export const SCIENCE_FAIR = [
  "Our class held a science fair in the gym on Friday afternoon.",
  "Students showed a plant growth project, a paper bridge, a baking soda rocket, and a small water filter made from sand.",
  "Judges walked from table to table and wrote notes about clear labels, careful measurements, and calm explanations.",
  "The plant team measured height every morning, while the rocket team counted how far each launch travelled across the gym floor.",
].join(" ");

export const SCIENCE_FAIR_DE = [
  "Unsere Klasse hat am Freitag in der Turnhalle eine Wissenschaftsmesse veranstaltet.",
  "Schüler zeigten ein Pflanzenprojekt, eine Papierbrücke, eine Rakete aus Backpulver und einen kleinen Wasserfilter aus Sand.",
  "Die Jury ging von Tisch zu Tisch und notierte klare Beschriftungen, sorgfältige Messungen und ruhige Erklärungen.",
  "Die Pflanzengruppe maß jeden Morgen die Höhe, und die Raketengruppe zählte, wie weit jeder Start über den Hallenboden flog.",
].join(" ");

export const SCIENCE_FAIR_JA = [
  "金曜日に体育館で理科の発表会を開きました。",
  "生徒たちは植物の成長、紙の橋、重曹のロケット、砂で作った小さな浄水器を見せました。",
  "審査の先生は机から机へ歩き、分かりやすい札、丁寧な測定、落ち着いた説明をメモしました。",
  "植物の班は毎朝高さを測り、ロケットの班は飛んだ距離を数えました。",
  "みんな自分の実験を短い言葉で話し、友達の工夫を見学しました。",
].join("");

export function wordExampleText(lang) {
  if (lang === "de") return SCIENCE_FAIR_DE;
  if (lang === "ja") return SCIENCE_FAIR_JA;
  return SCIENCE_FAIR;
}

export const EXAMPLES = {
  pie: {
    title: "Monthly spending",
    subtitle: "",
    headers: ["Name", "Value"],
    rows: [
      ["Rent", "1200"],
      ["Food", "450"],
      ["Transport", "150"],
      ["Fun", "200"],
    ],
  },
  bar: {
    title: "Monthly totals",
    subtitle: "",
    headers: ["Month", "Sales"],
    rows: [
      ["Jan", "12"],
      ["Feb", "18"],
      ["Mar", "9"],
      ["Apr", "21"],
    ],
  },
  line: {
    title: "Weekly measurements",
    subtitle: "",
    headers: ["Week", "Height"],
    rows: [
      ["Week 1", "3"],
      ["Week 2", "5"],
      ["Week 3", "4"],
      ["Week 4", "8"],
      ["Week 5", "10"],
    ],
  },
  word: {
    title: "Science fair notes",
    subtitle: "",
    text: SCIENCE_FAIR,
  },
  venn: {
    title: "Two sets",
    subtitle: "",
    names: ["Set A", "Set B"],
    items: [
      ["1", "2", "3", "4", "5"],
      ["4", "5", "6", "7"],
    ],
  },
  scatter: {
    title: "Study hours and test scores",
    subtitle: "",
    headers: ["Hours", "Score", "Name"],
    rows: [
      ["1", "2", ""],
      ["2", "4", ""],
      ["3", "5", ""],
      ["4", "4", ""],
      ["5", "5", ""],
    ],
  },
  box: {
    title: "Class scores",
    subtitle: "",
    headers: ["Class A"],
    rows: [["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"], ["8"], ["9"]],
  },
  histogram: {
    title: "Score list",
    subtitle: "",
    headers: ["Score"],
    rows: [["1"], ["2"], ["2"], ["3"], ["3"], ["3"], ["4"], ["4"], ["5"], ["9"]],
  },
  bubble: {
    title: "Three towns",
    subtitle: "",
    headers: ["X", "Y", "Size", "Name"],
    rows: [
      ["1", "2", "4", "North"],
      ["3", "5", "16", "East"],
      ["5", "3", "36", "South"],
    ],
  },
};

export function cloneExample(id) {
  return structuredClone(EXAMPLES[id]);
}

const LOCAL_EXAMPLES = {
  de: {
    pie: {
      title: "Ausgaben im Monat",
      rows: [["Miete", "1200"], ["Essen", "450"], ["Verkehr", "150"], ["Freizeit", "200"]],
    },
    bar: {
      title: "Monatliche Summen",
      headers: ["Monat", "Umsatz"],
      rows: [["Jan", "12"], ["Feb", "18"], ["Mär", "9"], ["Apr", "21"]],
    },
    word: { title: "Notizen zur Wissenschaftsmesse" },
  },
  ja: {
    pie: {
      title: "今月の支出",
      rows: [["家賃", "1200"], ["食費", "450"], ["交通費", "150"], ["娯楽", "200"]],
    },
    bar: {
      title: "月ごとの合計",
      headers: ["月", "売上"],
      rows: [["1月", "12"], ["2月", "18"], ["3月", "9"], ["4月", "21"]],
    },
    line: {
      title: "毎週の記録",
      headers: ["週", "高さ"],
      rows: [["第1週", "3"], ["第2週", "5"], ["第3週", "4"], ["第4週", "8"], ["第5週", "10"]],
    },
    word: { title: "理科発表会のメモ" },
  },
};

export function localizeExample(example, id, lang) {
  const local = LOCAL_EXAMPLES[lang]?.[id];
  if (!local) return example;
  if (local.title) example.title = local.title;
  if (local.headers) example.headers = local.headers.slice();
  if (local.rows) example.rows = local.rows.map((row) => row.slice());
  return example;
}
