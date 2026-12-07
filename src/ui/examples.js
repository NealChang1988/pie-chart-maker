/** Opening examples. The same numbers are drawn on every language of a tool. */

export const SCIENCE_FAIR = [
  "Our class held a science fair in the gym on Friday afternoon.",
  "Students showed a plant growth project, a paper bridge, a baking soda rocket, and a small water filter made from sand.",
  "Judges walked from table to table and wrote notes about clear labels, careful measurements, and calm explanations.",
  "The plant team measured height every morning, while the rocket team counted how far each launch travelled across the gym floor.",
].join(" ");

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
