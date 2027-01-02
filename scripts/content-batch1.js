/** English Batch 1 extension pages. Copy is original and unique to each tool. */

function words(text) {
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

function page(spec) {
  return {
    lang: "en",
    locale: "en",
    batch1: true,
    howTitle: "How to read this chart",
    exampleTitle: "Before and after",
    beforeLabel: "Before",
    afterLabel: "After",
    faqTitle: "FAQ",
    relatedTitle: "Related tools",
    extra: "",
    ...spec,
  };
}

export const BATCH1_PAGES = [
  page({
    tool: "pareto",
    path: "/pareto-chart-maker/",
    group: "pareto",
    category: "Charts",
    h1: "Pareto Chart Maker",
    title: "Pareto Chart Maker – Sort Categories and Show Cumulative Percent",
    description: "Sort categories from largest to smallest, draw bars, and add a cumulative percent line with an optional 80% mark.",
    intro: "Paste categories and values to sort them from largest to smallest and see how the cumulative percent grows.",
    limits: "Up to 50 categories. Paste up to 200 KB. Values must be 0 or greater, and the total must be greater than 0.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Category", "A short name, such as Late delivery."],
      ["Value", "A count or amount that is 0 or greater."],
    ],
    before: "Late delivery, 50\nDamaged box, 30\nWrong item, 15\nOther issues, 5",
    after: "Late delivery 50 (50%)\nDamaged box 30 (80%)\nWrong item 15 (95%)\nOther issues 5 (100%)\nThe first two categories reach the 80% line.",
    staticSummary: "Example data: Late delivery 50, Damaged box 30, Wrong item 15, Other issues 5. Total 100. Cumulative percent 50%, 80%, 95%, 100%.",
    how: "Read the bars from left to right after the tool sorts them. The left axis is the value. The right axis is cumulative percent from 0 to 100. The line climbs as each bar is added. When the 80% line is on, look for the first bar where the line meets or passes that mark. In the sample, Late delivery and Damaged box together reach 80%. Ties keep the order you typed. Other, when you group small categories, always sits last and is labeled.",
    mistakes: "A negative value is not a Pareto bar. The row is named in the error list and export pauses. A blank value is not treated as zero. If every value is 0, the total is 0 and the chart pauses. Duplicate names can be merged, or you can leave them separate and rename them. Do not paste more than 50 categories. Do not treat the cumulative line as a second set of bar heights; it is a running share of the total.",
    when: "Use a Pareto chart when you want to see which few categories account for most of a total, such as complaint types, defect counts, or delay reasons. It is a sorting and counting picture. It does not prove a cause. If you only need side-by-side bars without a running percent, use Bar Graph Maker. If the values are a time series, use Run Chart Maker.",
    faq: [
      ["How is the cumulative percent calculated?", "The tool sorts values from largest to smallest, adds a running sum, and divides that sum by the total. The last point is 100% when the total is greater than 0."],
      ["What happens if two categories have the same value?", "They keep the order you typed. The sort is stable, so a later equal value stays after an earlier one."],
      ["Can I group the smallest categories into Other?", "Yes. Turn on Group categories beyond top N into Other. Other is placed last and the grouped names are listed under the chart."],
      ["Why did export pause?", "A negative value, a missing number, a total of 0, or more than 50 categories pauses Download PNG, Download SVG, and Copy result until the rows are fixed."],
    ],
    sources: "Pareto charts are described in quality handbooks such as the ASQ Quality Tools pages and the NIST/SEMATECH e-Handbook of Statistical Methods. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/bar-graph-maker/", "Bar Graph Maker"],
      ["/run-chart-maker/", "Run Chart Maker"],
      ["/histogram-maker/", "Histogram Maker"],
      ["/", "Pie Chart Maker"],
    ],
    prose: `A Pareto chart is a sorted bar chart with a running percent line. You type a category and a value. The page sorts the rows, draws one bar per category, and draws a line that shows the share of the total reached so far. The sample on this page uses four delivery problems that add to 100. Late delivery is 50, so the line starts at 50%. Damaged box adds 30, so the line reaches 80%. Wrong item adds 15 and Other issues adds 5, ending at 100%. That sample is marked Example data in the before and after block.

The editor is a live table. You can also paste two columns from a spreadsheet, using tabs or commas, or open a UTF-8 CSV file. The file is read in this browser. Nothing is uploaded. Paste is limited to 200 KB, and that limit is shown next to the controls. Pasted text is shown as plain text. HTML in a cell is not executed.

Values must be 0 or greater. A negative number flags that row and pauses export. If the total is 0, the chart pauses because a percent of zero cannot be drawn. Duplicate category names can be merged with a toggle. You can also group categories beyond the top N into Other. Other always stays last. The 80% reference line is on by default and can be turned off. X-axis labels can stay wrapped or rotate when names are long.

The left axis shows the value. The right axis shows 0 to 100%. Labels and the table repeat the numbers so the chart does not rely on color alone. You can edit the title, pick a palette, and turn the legend on or off. Load example restores the sample. Clear and start over empties the table. Reset defaults restores display settings. Your settings are saved on this device. User data stays on the current page unless you check Save on this device. If storage is blocked, the page still draws and simply skips saving.

Copy result copies a clean table of category, value, percent, and cumulative percent. Download PNG uses 2x resolution and a white background unless you choose transparent. Download SVG keeps inline attributes and system fonts so the file stays sharp when zoomed. Print uses the chart and table. Share this tool sends only the page URL by Email, Reddit, X, or Copy tool URL. User data is never placed in those share links.

This page is a drawing tool. It does not rank people, and it does not replace a full quality review. Check the source counts before you share a picture. If a label is long, the drawing wraps the text or widens the SVG so letters are not clipped. On a narrow phone the table scrolls inside its own box, and the page itself stays within the screen width.`,
  }),
  page({
    tool: "tchart",
    path: "/t-chart-maker/",
    group: "tchart",
    category: "Charts",
    h1: "T Chart Maker",
    title: "T Chart Maker – Show Two Sides in a Simple Two-Column Chart",
    description: "List two sides of a topic in a T chart, swap the columns, and print a blank chart for handwriting.",
    intro: "Type two lists, such as advantages and disadvantages, and place them on a simple T chart.",
    limits: "Up to 20 items in each column, and 120 characters in each item. Paste up to 200 KB.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Left header", "The name of the first side, such as Advantages."],
      ["Right header", "The name of the second side, such as Disadvantages."],
      ["Items", "One short point per row. Columns are independent."],
    ],
    before: "Left: No commute; Flexible breaks; Quiet workspace\nRight: Fewer casual conversations; Distractions at home",
    after: "Working from home\nAdvantages | Disadvantages\nNo commute | Fewer casual conversations\nFlexible breaks | Distractions at home\nQuiet workspace |",
    staticSummary: "Example data: Working from home. Advantages: No commute, Flexible breaks, Quiet workspace. Disadvantages: Fewer casual conversations, Distractions at home.",
    how: "Read the title, then the two headers, then down each column. The default line style is a T: a top line and a center line. Full grid adds outer and row lines. The shorter column leaves blank space, so the two lists do not have to be the same length. Text can sit left or center. Each item wraps if it is long.",
    mistakes: "Do not paste three or more columns into this page. The hint points to Comparison Chart Maker. Do not assume a blank cell is the word No. An empty item is simply omitted. Do not put more than 20 items in a column. If an item is longer than 120 characters, shorten it so the drawing can wrap cleanly.",
    when: "Use a T chart for a quick two-sided list: pros and cons, facts and opinions, or start and stop. It is a layout for reading, not a score. If you need to compare three or more items by feature, use Comparison Chart Maker. If you need overlapping sets, use Venn Diagram Maker.",
    faq: [
      ["Can the two columns have different lengths?", "Yes. Each column is edited on its own. The shorter side leaves blank space under its last item."],
      ["What if I paste more than two columns?", "The page shows a hint to use Comparison Chart Maker, which is built for three or more items."],
      ["Can I print an empty T chart?", "Yes. Clear the items and keep the headers. Print or download still draws the headers and the T lines so you can write by hand."],
    ],
    sources: "Two-column T charts are a common classroom and facilitation layout. The drawing uses SVG as specified by W3C SVG2.",
    related: [
      ["/comparison-chart-maker/", "Comparison Chart Maker"],
      ["/venn-diagram-maker/", "Venn Diagram Maker"],
      ["/raci-chart-maker/", "RACI Chart Maker"],
      ["/", "Pie Chart Maker"],
    ],
    prose: `A T chart puts two lists side by side under a title. The sample title is Working from home. The left header is Advantages and the right header is Disadvantages. The left list is No commute, Flexible breaks, and Quiet workspace. The right list is Fewer casual conversations and Distractions at home. The right side is shorter, so the last left item sits beside blank space. That sample is marked Example data.

You can add, delete, and move items up or down in each column without changing the other column. Swap columns exchanges the headers and the lists. Line style can be T-shape, which is the default, or Full grid. Text align can be left or center. Long items wrap in the SVG so letters stay inside the drawing.

Paste accepts two tab-separated columns from a spreadsheet. If the paste has more than two columns, the page shows a friendly hint that points to Comparison Chart Maker. You can also open a UTF-8 CSV file. The file stays in this browser. Paste is limited to 200 KB. Pasted text is rendered as plain text.

Clear and start over removes the sample text from the preview, Copy result, PNG, and SVG. An empty chart still has headers and T lines, so you can print a blank form. Load example brings the sample back. Reset defaults restores line style, align, palette, and title settings. Your settings are saved on this device. Check Save on this device if you want the lists to return after a reload or a new tab. If the browser blocks storage, the page keeps working and skips the save.

Copy result copies both headers and every item as a plain-text table. Download PNG uses 2x resolution. Download SVG is self-contained. Share this tool copies or posts only the tool URL. The lists you typed are not included in Email, Reddit, or X links.

A T chart is useful in a meeting when two sides need to be visible at once. It does not weigh the items or pick a winner. Keep each item short enough to read on a phone. The table of items sits under the drawing, and wide content scrolls inside its own container.

When you collect ideas on a whiteboard, a T chart is often the first picture people can read without a legend. Put the question in the title, name each side in the header, and keep one idea on each line. If a point needs a sentence of explanation, shorten it for the chart and keep the longer note in your own document. The drawing is meant to be scanned, not to hold a full essay.

You can start from the sample, then replace every line with your own words. After Clear and start over, none of the sample phrases remain in the preview or in Copy result. That matters when you print a blank T for a workshop: the headers can stay, and the body stays empty for handwriting. If you later paste a two-column list, the headers update only when the first pasted row looks like labels.

The page stays usable with JavaScript turned off. The raw HTML includes the one-sentence intro, the privacy note, the sample summary, the data format table, and the before and after example. The live editor appears after scripts run. Share links still point at this tool page only.

If one column grows much longer than the other, that is allowed. The drawing keeps the extra rows on the longer side and leaves the shorter side blank. Move items up or down when the reading order matters, such as strongest point first. Swap columns when the two sides were entered in the wrong order. Choose Full grid when you want row lines for handwriting, and keep T-shape when you want the classic open look.

On a desktop window the input card sits beside the preview. On a phone the input stays on top and the result sits below. Buttons stay large enough to tap. The page background stays the warm gray used across this site, and the cards stay white. No account is required, and no list is uploaded.`,
  }),
  page({
    tool: "raci",
    path: "/raci-chart-maker/",
    group: "raci",
    category: "Charts",
    h1: "RACI Chart Maker",
    title: "RACI Chart Maker – Map Tasks to Responsible and Accountable Roles",
    description: "Fill a RACI matrix with R, A, C, I, or A/R, check that each task has exactly one A, and export the chart with a legend.",
    intro: "Map each task to roles with R, A, C, I, or A/R, and check that every task has exactly one accountable role.",
    limits: "Up to 30 tasks and 12 roles. Paste up to 200 KB.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Task", "The work item, such as Book venue."],
      ["Role columns", "R, A, C, I, A/R, or blank. Letters may be upper or lower case when pasted."],
    ],
    before: "Book venue: Coordinator A, Events Lead R, Treasurer C, Volunteers I",
    after: "Book venue has exactly 1 A. Legend: R Responsible, A Accountable, C Consulted, I Informed, A/R both.",
    staticSummary: "Example data: Book venue with Coordinator=A, Events Lead=R, Treasurer=C, Volunteers=I, plus three more community-event tasks.",
    how: "Read each row as one task. R means Responsible, the role that does the work. A means Accountable, the one role that owns the result. C means Consulted. I means Informed. A/R counts as one A and one R. The legend is shown on the page and in the exported image by default. If a row has two A marks, the row is flagged with the text 2 accountable roles and a border, not color alone.",
    mistakes: "A task with zero A marks is incomplete. A task with two A marks is also flagged. You can switch the check from blocking export to warning only. Do not leave a role column in the drawing if you asked to hide all-empty role columns. Do not paste a mark that is not R, A, C, I, A/R, or blank. Do not treat a blank cell as Informed.",
    when: "Use a RACI chart when a group needs a shared map of who does the work and who owns the result. It is a planning table. It does not assign people by itself. Pair it with Org Chart Maker for reporting lines, or SIPOC Diagram Maker for the process around the tasks.",
    faq: [
      ["What does A/R mean?", "A/R means the same role is both accountable and responsible. It counts as 1 A and 1 R for that task."],
      ["What if a task has two A marks?", "The row is flagged with the text 2 accountable roles and a border. You can block export or keep a warning only."],
      ["Can I hide unused roles?", "Yes. Hide all-empty role columns removes roles that have no marks in any task."],
    ],
    sources: "RACI is a widely used responsibility matrix. See the Wikipedia RACI article for the letter meanings. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/org-chart-maker/", "Org Chart Maker"],
      ["/sipoc-diagram-maker/", "SIPOC Diagram Maker"],
      ["/comparison-chart-maker/", "Comparison Chart Maker"],
      ["/", "Pie Chart Maker"],
    ],
    prose: `A RACI chart is a table of tasks and roles. The sample is a community event. Book venue has Coordinator=A, Events Lead=R, Treasurer=C, and Volunteers=I. Three more tasks follow: Plan program, Collect fees, and Send reminders. Each sample row has exactly one A. The sample is marked Example data.

The first column is Task. The remaining columns are roles. The default size is 4 tasks by 4 roles. You can grow to 30 tasks and 12 roles. Each cell is a dropdown: R, A, C, I, A/R, or blank. Paste accepts upper or lower case letters. The live table stays in sync with the paste box. A UTF-8 CSV file can be opened locally. Paste is limited to 200 KB, and pasted text is shown as plain text.

The accountable check looks for exactly one A on each named task. A/R counts as one A. If a row has two A marks, the page writes 2 accountable roles and draws a border around the row. The check can block export or act as a warning only. Empty role columns can be hidden. The legend is on by default and is included in PNG and SVG exports.

Keyboard editing keeps focus in the cell you are typing. Changing a dropdown does not rebuild the whole page. Clear and start over removes sample tasks and marks. Load example restores the community-event sample. Reset defaults restores the legend, check mode, and palette. Your settings are saved on this device. User data stays on this page unless Save on this device is checked. A blocked storage API does not stop the chart.

Copy result copies the task names and marks as a plain-text table. Download PNG and Download SVG pause while a blocking error is present. Share this tool uses only the page URL. On a phone the wide matrix scrolls inside its container so the page does not grow sideways.

RACI is a conversation aid. The letters do not replace a written brief. Keep role names short, and keep one owner per task unless you have a clear reason to change the check.

A useful way to fill the matrix is to write the tasks first, then walk across each row. Ask who does the work, who owns the result, who should be asked, and who only needs the news. If two people both claim A, the row flag is a prompt to choose one owner. If nobody is A, the same flag asks you to name an owner before you share the chart.

The sample community event is small on purpose. Book venue, Plan program, Collect fees, and Send reminders are easy to picture. Coordinator, Events Lead, Treasurer, and Volunteers are role names, not personal names. You can rename every header. Adding a role adds a blank column to every task. Adding a task adds a blank row. The default check blocks export until each named task has exactly one A, including A/R.

Paste from a spreadsheet when the matrix already exists. Letters may arrive as r or A/R. The page normalizes those marks. A mark that is not one of the allowed letters is named with its row. Hide all-empty role columns when a spare column would only add noise to the picture. Keep the legend on when you export, so a reader who prints in gray can still read the letters.

The raw HTML includes the intro, the privacy note, the sample summary, and the longer notes on this page. That way a crawler or a reader with scripts off can still see what the tool does. The live matrix appears after the page scripts run. Settings such as palette and legend stay on this device. The matrix itself stays on the page unless you check Save on this device.

On a narrow screen the matrix scrolls inside its card. The rest of the page does not grow sideways. Download buttons stay visible. Copy result copies the task names and the letters, not just the page title. Share this tool never includes the matrix in the Email, Reddit, or X link.

Use the chart in a kickoff, then keep it next to the task list. If reporting lines matter more than task letters, open Org Chart Maker. If the work sits inside a larger flow, open SIPOC Diagram Maker.`,
  }),
  page({
    tool: "comparison",
    path: "/comparison-chart-maker/",
    group: "comparison",
    category: "Charts",
    h1: "Comparison Chart Maker",
    title: "Comparison Chart Maker – Compare Items Side by Side by Feature",
    description: "Compare items by feature in a table chart, mark Yes and No, highlight differences, and transpose rows and columns.",
    intro: "Compare items side by side by feature, such as bus, bike, and train for a commute.",
    limits: "Up to 20 features and 8 items. Paste up to 200 KB.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Feature", "The row name, such as Duration."],
      ["Item columns", "One value per item. Leave a cell blank to show an em dash."],
    ],
    before: "Duration: Bus 40 min, Bike 25 min, Train 30 min\nWeather dependent: No, Yes, No\nParking needed: No, Yes, No\nCost per trip: $2, $0, $3",
    after: "Bus, Bike, and Train compared on four features. Blank would show as —. No stays No.",
    staticSummary: "Example data: Bus, Bike, and Train compared on Duration, Weather dependent, Parking needed, and Cost per trip.",
    how: "Read down the Feature column, then across each item. A blank cell is an em dash, which is not the same as No. Yes and No can stay as words, or show a checkmark or cross plus the word. Highlight differences marks rows where the item values are not all the same. The mark includes the word Differs, so color is not the only cue.",
    mistakes: "Do not type a blank when you mean No. Blank becomes —. Do not use this page for body measurements or height templates. Do not paste more than 8 items. After Transpose, check that feature names and item names still make sense, because the axes swap.",
    when: "Use a comparison chart when several options share the same list of features, such as commute choices, tools, or venues. It is a reading table. If you only have two lists, a T chart may be enough. If you need overlapping membership, use a Venn diagram.",
    faq: [
      ["What is the difference between a blank cell and No?", "A blank cell is shown as an em dash. No is shown as No, or as a cross plus No in marks mode."],
      ["What does Highlight differences do?", "It marks each row where the item values are not all equal, and it adds the word Differs."],
      ["What does Transpose do?", "It swaps features and items, so rows become columns and columns become rows."],
    ],
    sources: "Side-by-side comparison tables are a standard way to present options. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/t-chart-maker/", "T Chart Maker"],
      ["/venn-diagram-maker/", "Venn Diagram Maker"],
      ["/raci-chart-maker/", "RACI Chart Maker"],
      ["/bar-graph-maker/", "Bar Graph Maker"],
    ],
    prose: `A comparison chart lines up items under the same features. The sample compares Bus, Bike, and Train. Duration is 40 min, 25 min, and 30 min. Weather dependent is No, Yes, and No. Parking needed is No, Yes, and No. Cost per trip is $2, $0, and $3. The sample is marked Example data. It is a commuting comparison, not a body or height template.

The first column is Feature. The other columns are items. The default size is 4 features by 3 items. You can grow to 20 features and 8 items. You can move a feature up or down and move an item left or right. Transpose swaps the axes. You can also toggle a manual highlight on a feature row.

Yes and No can display as text, or as a checkmark or cross plus the word. Highlight differences looks across each row. If Bus and Train say No and Bike says Yes, that row is marked. A blank cell is never treated as No.

Paste accepts a feature column plus item columns from a spreadsheet. A UTF-8 CSV file can be opened in the browser. Paste is limited to 200 KB. Pasted text is plain text. The live table and the paste box stay in sync.

Clear and start over removes the sample values from the preview and from Copy result. Load example restores Bus, Bike, and Train. Reset defaults restores Yes/No mode, highlight, palette, and title settings. Your settings are saved on this device. Check Save on this device to restore the table after a reload or a new tab.

Copy result copies the feature names and cell values, using an em dash for blanks. Download PNG and Download SVG include the table drawing. Share this tool sends only the page URL. On a 375 px screen the table scrolls inside its box.

Use this chart when the question is how options differ on the same points. It does not score the options or pick a winner. Keep cell text short so wrapping stays readable.

Start with the decision you need to make, then list the features that actually change the choice. For the commute sample, duration, weather, parking, and cost per trip are enough. Adding a feature that is the same for every item does not help the reader. Highlight differences will leave that row unmarked, which is a useful check.

Type values in the units you want the reader to see, such as 40 min or $2. The page does not convert units. If one item has no value yet, leave the cell blank so the drawing shows an em dash. Do not type No unless the answer is truly no. That distinction keeps a missing fact from looking like a negative answer.

Yes/No display can stay as words, which is the default, or switch to a checkmark or cross plus the word. The word stays so the chart does not rely on the mark alone. Manual highlight is useful when you want to call out one feature even if the values match. Highlight differences is useful when you want every mixed row marked at once.

Transpose is helpful when you first typed items as rows. After the swap, read the new Feature column and rename headers if needed. Move feature up or down to put the most important row first. Move item left or right to put the current favorite first. None of those moves change the cell text.

The static HTML includes the intro, privacy note, sample summary, and the notes on this page. Scripts then build the live table and the SVG. Copy result copies the feature names and values, including em dashes. PNG and SVG downloads include the drawn table. Share links carry only this tool URL.

On a phone the comparison table scrolls inside its card. Body text stays at least 16 px, and the main buttons stay large enough to tap. The warm gray page and white cards match the rest of the site. No login is required, and the comparison never leaves the browser.`,
  }),
  page({
    tool: "gauge",
    path: "/gauge-chart-maker/",
    group: "gauge",
    category: "Stats & Text",
    h1: "Gauge Chart Maker",
    title: "Gauge Chart Maker – Show One Value between a Minimum and Maximum",
    description: "Show one value on a 180° or 270° gauge, with optional ranges, a target tick, and a clear out-of-range note.",
    intro: "Show one value between a minimum and a maximum on a gauge, with optional ranges and a target tick.",
    limits: "One value, a minimum, and a maximum. The maximum must be greater than the minimum. Up to 5 ranges.",
    dataFormat: [
      ["Field", "What to enter"],
      ["Value", "The reading to show, such as 72."],
      ["Minimum", "The left or start end of the scale."],
      ["Maximum", "The right or end of the scale. Must be greater than the minimum."],
      ["Unit", "Optional, such as boxes."],
    ],
    before: "Value 72, min 0, max 100, unit boxes",
    after: "72 boxes. Needle at 129.6° clockwise from the left on a 180° gauge. Ranges 0–50, 50–80, 80–100.",
    staticSummary: "Example data: 72 boxes on a 0 to 100 gauge. Needle angle 129.6°. Ranges Low 0–50, Mid 50–80, High 80–100.",
    how: "Read the number first, then the unit, then where the needle sits. On a 180° gauge the minimum is at the left and the maximum is at the right. The needle angle ratio is (value − min) / (max − min). For 72 on 0–100, that ratio is 0.72, and 0.72 × 180° is 129.6° clockwise from the left. Ranges are labeled in the legend. A target tick can be blank. If the value is outside the scale, the page still shows the actual number and writes Above maximum or Below minimum, while the needle stops at the end.",
    mistakes: "The maximum must be greater than the minimum. Ranges must be continuous and cover min through max. A boundary belongs to the right-hand range, and the maximum belongs to the last range. Do not hide an out-of-range value by clamping the number; only the needle is clamped. Do not use more than 5 ranges.",
    when: "Use a gauge for one reading against a known scale, such as boxes packed, seats filled, or a completion count. It is not a trend. For values over time, use Run Chart Maker. For several categories, use Bar Graph Maker or Pareto Chart Maker.",
    faq: [
      ["How is the needle angle calculated?", "The ratio is (value − min) / (max − min). On a 180° gauge, 72 on 0–100 is 129.6° clockwise from the left."],
      ["What if the value is 120 on a 0–100 gauge?", "The page still shows 120, writes Above maximum, and clamps the needle to the maximum end."],
      ["Which range owns a boundary value?", "A boundary belongs to the range on the right. The maximum belongs to the last range."],
    ],
    sources: "Gauge drawings here are simple SVG arcs. SVG is specified by W3C SVG2. Range labels follow ordinary scale reading, not a clinical score.",
    related: [
      ["/bar-graph-maker/", "Bar Graph Maker"],
      ["/run-chart-maker/", "Run Chart Maker"],
      ["/pareto-chart-maker/", "Pareto Chart Maker"],
      ["/", "Pie Chart Maker"],
    ],
    prose: `A gauge chart shows one value on a scale. The sample value is 72, the minimum is 0, the maximum is 100, and the unit is boxes. The default style is a 180° semicircle. You can switch to a 270° arc. The sample is marked Example data.

The default ranges are 0–50, 50–80, and 80–100. You can edit the bounds, labels, and colors. You can turn ranges off. You can use up to 5 ranges. Ranges must meet with no gap and must cover the minimum through the maximum. A target tick is optional and can be left blank. Decimals can be 0, 1, or 2. The default is 0.

If you type 120, the page still displays 120 and writes Above maximum. The needle stops at the maximum end and the out-of-range note stays visible. The same pattern applies below the minimum. If the maximum is not greater than the minimum, the chart pauses and export is disabled.

The value, minimum, maximum, unit, and target are ordinary text fields, so typing 1 then 2 to make 12 does not wipe other fields. Paste and CSV open are available for a small table of those fields. Paste is limited to 200 KB. Files stay in this browser.

Clear and start over removes the sample reading. Load example restores 72 boxes. Reset defaults restores the 180° style, ranges, and decimals. Your settings are saved on this device. Save on this device can keep the reading across reloads and new tabs.

Copy result copies the value, scale, unit, needle angle, and any out-of-range note. Download PNG uses 2x resolution. Download SVG keeps system fonts. Share this tool sends only the page URL.

A gauge is a snapshot. It does not show how the value changed over time. Keep the unit visible, and keep the min and max honest for the reading you want to show.

Pick a scale that matches the reading. A 0 to 100 scale is easy to explain, but a 0 to 40 scale may fit a small batch better. The needle uses the same ratio either way: how far the value sits between min and max. If the reading can go past the planned maximum, leave the number visible and let the Above maximum note do the explaining. Clamping the printed number would hide the real reading.

Ranges are optional labels on the arc. The sample uses Low, Mid, and High. You can rename them, recolor them, or turn them off. When ranges are on, they must touch with no gap and must cover the whole scale. A value that lands on 50 belongs to the range that starts at 50. The maximum belongs to the last range. That rule keeps a boundary from sitting in two bands at once.

A target tick is a thin mark, not a second needle. Leave the target blank when you do not have one. Decimals control how the value, min, and max are printed. The sample uses 0 decimals, so 72 prints as 72. Switch to 1 or 2 when the reading is not a whole number.

The 180° style is the default because it is easy to read on a phone. The 270° style gives a longer arc when you want more room between min and max. In both styles the number and unit sit under the needle, and the range legend repeats the colors with words.

The raw HTML includes the intro, the privacy note, and the sample reading of 72 boxes. Scripts then draw the live gauge. Copy result copies the reading, the scale, the unit, the needle angle, and any out-of-range note. PNG and SVG downloads pause if min, max, or value is not a valid number, or if max is not greater than min.

Settings such as style, decimals, and palette stay on this device. The reading stays on the page unless Save on this device is checked. Share this tool copies only the page URL. For a series of readings over weeks, use Run Chart Maker instead of a single gauge.`,
  }),
  page({
    tool: "runchart",
    path: "/run-chart-maker/",
    group: "runchart",
    category: "Stats & Text",
    h1: "Run Chart Maker",
    title: "Run Chart Maker – Plot Data over Time with a Median Line",
    description: "Plot values in the order you typed them, draw a median or mean centerline, and optionally split the series into two phases.",
    intro: "Plot values over time in the order you typed them, with a median line and optional phase split.",
    limits: "Up to 200 rows. Paste up to 200 KB. Blank values break the line and are left out of the median and mean.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Period", "A label such as Week 1. Order is kept."],
      ["Value", "A number. Leave blank for a gap. An explicit 0 is plotted as 0."],
      ["Note", "Optional event text, such as New checklist."],
    ],
    before: "Week 1–Week 8: 12, 10, 11, 13, 9, 8, 9, 7",
    after: "Overall median 9.5. Split after Week 4: first half median 11.5, second half median 8.5.",
    staticSummary: "Example data: Week 1 to Week 8 with values 12, 10, 11, 13, 9, 8, 9, 7. Overall median 9.5.",
    how: "Read left to right in the order of the rows. The tool does not sort the values. The default centerline is the median of the plotted numbers. You can switch to the mean or turn the centerline off. A phase split draws separate medians before and after the split. Notes can sit near the points. Points equal to the median do not count toward runs above or below the centerline.",
    mistakes: "Do not expect the rows to sort themselves. Do not treat a blank as 0. A blank breaks the line and is left out of the median and mean. An explicit 0 is a real point. Do not paste more than 200 rows. If you split after Week 4, the first half is Week 1–4 and the second half is Week 5–8.",
    when: "Use a run chart for a short time series, such as weekly packing times or daily counts. The NIST/SEMATECH e-Handbook describes run charts as a simple way to look at a process over time. For a connected line without a median, use Line Graph Maker. For pairs of numbers, use Scatter Plot Maker. For a five-number summary, use Box Plot Maker.",
    faq: [
      ["What is the median of the sample?", "The values sorted are 7, 8, 9, 9, 10, 11, 12, 13. The overall median is 9.5."],
      ["What are the medians after a split at Week 4?", "The first half median is 11.5. The second half median is 8.5."],
      ["Does a blank value count as zero?", "No. A blank breaks the line and is left out of the median and mean. An explicit 0 is plotted as 0."],
    ],
    sources: "Run charts are described in the NIST/SEMATECH e-Handbook of Statistical Methods and in ASQ quality tools. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/line-graph-maker/", "Line Graph Maker"],
      ["/pareto-chart-maker/", "Pareto Chart Maker"],
      ["/scatter-plot-maker/", "Scatter Plot Maker"],
      ["/box-plot-maker/", "Box Plot Maker"],
    ],
    prose: `A run chart plots one value per period in the order you typed. The sample uses Week 1 through Week 8 with values 12, 10, 11, 13, 9, 8, 9, and 7. The unit is minutes. Sorted, those numbers are 7, 8, 9, 9, 10, 11, 12, 13, so the overall median is 9.5. If you split after Week 4, the first half median is 11.5 and the second half median is 8.5. The sample is marked Example data.

The columns are Period, Value, and optional Note. The default table has 8 rows. You can grow to 200 rows. The chart keeps pasted order. Centerline can be Median, Mean, or Off. You can set a phase split point. Event notes can be shown. Data point value labels can be turned on.

Missing or blank values break the line and are excluded from the median and mean. An explicit 0 is plotted as 0. Points that sit on the median do not count toward runs above or below the centerline. The summary reports the centerline and, when a split is set, both half medians.

Paste accepts Period, Value, and Note from a spreadsheet. A UTF-8 CSV file can be opened locally. Paste is limited to 200 KB. Pasted text is plain text. Typing in a cell updates the chart without dropping keyboard focus.

Clear and start over removes the sample weeks and values. Load example restores Week 1–8. Reset defaults restores median centerline, notes, and unit. Your settings are saved on this device. Save on this device can restore the rows after a reload or a new tab.

Copy result copies the periods, values, notes, and the median summary. Download PNG and Download SVG pause if a value is not a number. Share this tool sends only the page URL.

A run chart helps you see a shift after a change, such as a new checklist. It does not by itself prove that the change caused the shift. Read the notes, the median, and the raw table together.

Type the periods in the order they happened. Week 1 stays before Week 2 even if Week 2 has a smaller value. That is the point of a run chart: the eye follows time, not rank. If you need categories sorted by size, use Pareto Chart Maker. If you need a plain line without a median, use Line Graph Maker.

The sample packing times start high and end lower. The overall median is 9.5 because eight values have no single middle number, so the two middle values 9 and 10 are averaged. A split after Week 4 treats the first four weeks and the last four weeks as two phases. The first median is 11.5 and the second is 8.5. Those three numbers are part of the sample after text.

A blank value is a gap. The line stops and starts again, and the median skips that row. A typed 0 is different: it is a real point on the line. Notes such as New checklist can sit near a point so a reader sees what changed that week. Turn notes off if the labels crowd the drawing. Turn value labels on if the reader needs the exact number beside each point.

Runs above and below the centerline skip points that land exactly on the median. That rule keeps a point on the line from starting a new run by itself. The summary reports the centerline so you can check the drawing against the table.

The static HTML includes the intro, privacy note, and sample summary. Scripts then draw the live chart. Copy result copies every period, value, note, and the median line. Export pauses if a value cell is not a number. Paste is limited to 200 KB, and a CSV file is read in this browser only.

Settings such as median versus mean stay on this device. The rows stay on the page unless Save on this device is checked. Share links carry only the tool URL. On a phone the chart and table stay inside the screen width.`,
  }),
  page({
    tool: "orgchart",
    path: "/org-chart-maker/",
    group: "orgchart",
    category: "Charts",
    h1: "Org Chart Maker",
    title: "Org Chart Maker – Turn a List of Roles into an Organization Chart",
    description: "Turn ID, name, and reports-to rows into an organization chart, with collapse, zoom, and checks for cycles.",
    intro: "Turn a list of roles and who they report to into an organization chart you can zoom and collapse.",
    limits: "Up to 150 roles. Paste up to 200 KB. Duplicate IDs, missing managers, and cycles pause export.",
    dataFormat: [
      ["Column", "What to enter"],
      ["ID", "A unique ID for the role."],
      ["Name or role", "The label drawn in the box."],
      ["Reports to", "The manager ID. Leave blank for a top-level role."],
      ["Department", "Optional. Used for node color."],
    ],
    before: "1 Director (blank)\n2 Operations Lead → 1\n3 Sales Lead → 1\n4 Scheduler → 2\n5 Analyst → 2\n6 Account Rep → 3",
    after: "Three levels: Director; Operations Lead and Sales Lead; Scheduler, Analyst, and Account Rep.",
    staticSummary: "Example data: Director with Operations Lead and Sales Lead, then Scheduler, Analyst, and Account Rep.",
    how: "Read from the top-level roles downward, or from left to right if you change orientation. A blank Reports to cell marks a top-level role. Several top-level roles sit side by side. Click a node to collapse or expand its branch. Zoom and Fit to screen change the view. Export uses the full chart by default. If you choose to export only visible branches, the page says so before export.",
    mistakes: "Each ID must be unique. Reports to must match an ID in the list, or stay blank. A role cannot report to itself, and a loop of reports is a cycle. The page names the row and pauses export. Do not reuse an ID after a delete without checking the children.",
    when: "Use an org chart for a small team, a club, or a project roster. It shows reporting lines, not workload. Pair it with RACI Chart Maker for task ownership, or SIPOC Diagram Maker for the process those roles support.",
    faq: [
      ["What if two rows share an ID?", "The later row is flagged as a duplicate ID, and export pauses until the IDs are unique."],
      ["What if Reports to names a missing ID?", "That row is flagged, and the chart export pauses until the manager ID exists or the cell is cleared."],
      ["Can I show more than one top-level role?", "Yes. Every row with a blank Reports to cell is a top-level node, and those nodes sit side by side."],
    ],
    sources: "Organization charts are a standard reporting diagram. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/", "Pie Chart Maker"],
      ["/raci-chart-maker/", "RACI Chart Maker"],
      ["/sipoc-diagram-maker/", "SIPOC Diagram Maker"],
      ["/bar-graph-maker/", "Bar Graph Maker"],
    ],
    prose: `An org chart turns a list of roles into boxes and reporting lines. The sample has six roles. ID 1 is Director with a blank Reports to cell. ID 2 Operations Lead reports to 1. ID 3 Sales Lead reports to 1. ID 4 Scheduler and ID 5 Analyst report to 2. ID 6 Account Rep reports to 3. That is a three-level chart. The sample is marked Example data.

The columns are ID, Name or role, Reports to, and optional Department. Department colors the node and appears in the legend. Orientation can be Top to bottom, the default, or Left to right. You can collapse a branch, zoom, and fit the chart to the screen. Multiple top-level nodes display side by side.

Validation names the exact row for a duplicate ID, a missing manager ID, or a reporting cycle. Export pauses while those errors remain. The live table accepts paste from a spreadsheet and a local UTF-8 CSV file. Paste is limited to 200 KB. Nothing is uploaded.

Clear and start over removes the sample roles. Load example restores the six-role team. Reset defaults restores orientation, palette, and export mode. Your settings are saved on this device. Save on this device can restore the role list after a reload or a new tab.

Copy result copies the ID table. Download PNG and Download SVG use the full chart unless you asked to export visible branches only. Share this tool sends only the page URL.

Keep IDs short and stable. If a person changes manager, change Reports to rather than inventing a second ID. The chart is a picture of the list you typed.

Write the list before you worry about layout. Give each role an ID, a name, and a manager ID. Leave Reports to blank for anyone at the top. The sample Director is the only top-level role. If you add a second director with a blank manager cell, the two top boxes sit side by side. Children hang under the manager ID, not under the row order.

Department is optional. When you fill it, boxes that share a department share a color, and the legend names the departments. Color is never the only label: every box still shows the role name and the ID. Long names wrap inside the box so letters are not clipped.

Collapse is a reading aid. Click a box to hide its branch while you talk about the rest of the chart. Fit to screen returns the view to the default size. Zoom in and zoom out change the view without changing the data. Export uses the full chart unless you choose to export only the branches that are visible. The page states that choice before you download.

Validation is strict because a broken reporting line makes a misleading picture. A duplicate ID, a missing manager ID, or a cycle names the row and pauses PNG, SVG, and Copy result. Fix the named row, then export again. A role that reports to itself is also a cycle.

The static HTML includes the intro, privacy note, and the six-role sample summary. Scripts then draw the live chart. Paste and CSV open stay in the browser. Paste is limited to 200 KB. Clear and start over removes the sample names from the preview and from Copy result.

Settings such as orientation stay on this device. The role list stays on the page unless Save on this device is checked. Share this tool sends only the page URL. Pair the chart with RACI Chart Maker when you also need task letters, or with SIPOC Diagram Maker when you need the process around the team.`,
  }),
  page({
    tool: "sipoc",
    path: "/sipoc-diagram-maker/",
    group: "sipoc",
    category: "Charts",
    h1: "SIPOC Diagram Maker",
    title: "SIPOC Diagram Maker – Map Suppliers, Inputs, Process, Outputs, and Customers",
    description: "Map suppliers, inputs, process steps, outputs, and customers in a five-column SIPOC diagram with optional numbering and arrows.",
    intro: "Map suppliers, inputs, process steps, outputs, and customers in one five-column SIPOC diagram.",
    limits: "Five fixed columns. Up to 10 items in each column. Paste up to 200 KB.",
    dataFormat: [
      ["Column", "What to enter"],
      ["Suppliers", "Who provides the inputs."],
      ["Inputs", "What the process uses."],
      ["Process", "The steps, in order."],
      ["Outputs", "What the process delivers."],
      ["Customers", "Who receives the outputs."],
    ],
    before: "Suppliers: Customer, Warehouse\nInputs: Order details, Packed goods\nProcess: Receive order, Pack items, Ship order\nOutputs: Shipped parcel, Shipping notice\nCustomers: Customer",
    after: "Order fulfillment with numbered process steps and arrows between the five columns.",
    staticSummary: "Example data: Order fulfillment. Suppliers Customer and Warehouse. Process Receive order, Pack items, Ship order.",
    how: "Read left to right: Suppliers, Inputs, Process, Outputs, Customers. Each header can show a short English definition. Process steps can be numbered. Arrows between columns are on by default. Optional start and end fields sit under the title. If a column has more than 6 items, the page shows a hint. An empty column keeps its header and a hint to add items.",
    mistakes: "Do not drop a column. SIPOC always has five columns. Do not paste more than 10 items into one column. Do not treat an empty column as a missing header; the header stays. Keep process steps in the order they happen.",
    when: "Use SIPOC at the start of a process conversation, before a detailed flowchart. ASQ describes SIPOC as a high-level map of suppliers, inputs, process, outputs, and customers. Pair it with RACI Chart Maker for roles, or Org Chart Maker for reporting lines. A T chart is better for a simple two-sided list.",
    faq: [
      ["What do the five letters stand for?", "Suppliers, Inputs, Process, Outputs, and Customers."],
      ["Can I turn off process numbers?", "Yes. Auto-number Process steps is on by default and can be turned off."],
      ["What if a column is empty?", "The header stays, and the page hints that you can add items to that column."],
    ],
    sources: "SIPOC is described in ASQ quality tools. Drawings use SVG as specified by W3C SVG2.",
    related: [
      ["/raci-chart-maker/", "RACI Chart Maker"],
      ["/org-chart-maker/", "Org Chart Maker"],
      ["/t-chart-maker/", "T Chart Maker"],
      ["/", "Pie Chart Maker"],
    ],
    prose: `A SIPOC diagram is a five-column map. The sample title is Order fulfillment. Suppliers are Customer and Warehouse. Inputs are Order details and Packed goods. Process steps are Receive order, Pack items, and Ship order. Outputs are Shipped parcel and Shipping notice. Customers is Customer. Optional start and end fields can name when the process begins and ends. The sample is marked Example data.

Each column is edited on its own. You can add, delete, and reorder items, up to 10 per column. Paste accepts five columns from a spreadsheet. A UTF-8 CSV file can be opened in this browser. Paste is limited to 200 KB. Pasted text is plain text.

Process steps are numbered by default. Arrows between columns are on by default. Short definitions under each header are on by default. You can turn each of those off. If any column has more than 6 items, a hint appears. Landscape print and export wrap long text so labels stay inside the drawing.

Clear and start over removes the sample items from the preview and from Copy result. Load example restores Order fulfillment. Reset defaults restores numbering, arrows, definitions, and palette. Your settings are saved on this device. Save on this device can restore the five lists after a reload or a new tab.

Copy result copies the five columns as a plain-text table. Download PNG uses 2x resolution. Download SVG is self-contained. Share this tool sends only the page URL. On a phone the five columns scroll inside their container.

SIPOC is a starting map. It does not replace a step-by-step procedure. Keep each item short, and keep the process column in time order.

Fill the columns from the outside in if that is easier. Name the customers first, then the outputs they receive, then the process that makes those outputs, then the inputs the process needs, then the suppliers of those inputs. The sample Order fulfillment follows that story: a customer and a warehouse supply order details and packed goods, the team receives, packs, and ships, and the customer receives a parcel and a notice.

Keep each column short. Six items is a comfortable reading length, and the page hints when a column grows past that. Ten items is the hard limit. If a column is empty, the header and definition stay, and a hint asks you to add items. That is better than dropping the column, because SIPOC is defined by all five letters.

Process numbers help a reader follow time order. Turn numbering off if your steps already include numbers. Arrows between columns show the left-to-right reading path. Definitions under the headers help a first-time reader. You can turn arrows or definitions off for a tighter print. Optional start and end fields name the trigger and the finish without adding a sixth column.

Paste a five-column table when the lists already exist in a spreadsheet. Each non-empty cell joins its column. A UTF-8 CSV file is read in this browser. Paste is limited to 200 KB. Long item text wraps in the drawing so letters stay inside the column. Landscape print gives the five columns more room.

The static HTML includes the intro, privacy note, and sample summary. Scripts then draw the live diagram. Copy result copies all five columns as plain text. Clear and start over removes the sample items from the preview, Copy result, PNG, and SVG. Load example restores Order fulfillment.

Settings such as numbering and arrows stay on this device. The lists stay on the page unless Save on this device is checked. Share this tool sends only the page URL. After the map is agreed, use RACI Chart Maker for task letters or Org Chart Maker for reporting lines.`,
  }),
];

export function batch1WordCount(page) {
  const parts = [
    page.intro, page.limits, page.how, page.mistakes, page.when, page.prose, page.sources,
    ...(page.faq || []).flat(),
    page.staticSummary,
  ];
  return words(parts.join(" "));
}
