/**
 * SIPOC columns. Process steps can be numbered. Empty columns keep their header.
 */

export const SIPOC_COLUMNS = ["Suppliers", "Inputs", "Process", "Outputs", "Customers"];
export const SIPOC_DEFINITIONS = {
  Suppliers: "People or groups who provide inputs.",
  Inputs: "Materials, information, or resources the process uses.",
  Process: "The steps that turn inputs into outputs.",
  Outputs: "Products or services the process delivers.",
  Customers: "People or groups who receive the outputs.",
};
export const SIPOC_MAX_ITEMS = 10;

export function computeSipoc(columns, options = {}) {
  const errors = [];
  const notes = [];
  const source = columns && typeof columns === "object" ? columns : {};
  const result = {};
  for (const name of SIPOC_COLUMNS) {
    const items = (Array.isArray(source[name]) ? source[name] : [])
      .map((item) => String(item ?? "").trim())
      .filter(Boolean);
    if (items.length > SIPOC_MAX_ITEMS) {
      errors.push({ type: "limit", column: name, message: `${name} can hold ${SIPOC_MAX_ITEMS} items at most.` });
    }
    if (items.length > 6) notes.push(`${name} has more than 6 items. Shorter lists are easier to read.`);
    if (!items.length) notes.push(`${name} is empty. Add items to fill that column.`);
    result[name] = items.slice(0, SIPOC_MAX_ITEMS);
  }
  const numbered = options.numberProcess !== false;
  const process = result.Process.map((item, index) => (numbered ? `${index + 1}. ${item}` : item));
  return {
    ok: errors.length === 0,
    errors,
    notes,
    columns: result,
    process,
    numbered,
    start: String(options.start ?? "").trim(),
    end: String(options.end ?? "").trim(),
    showDefinitions: options.showDefinitions !== false,
    showArrows: options.showArrows !== false,
  };
}
