// CSV that Excel and Google Sheets open correctly: UTF-8 with a BOM, CRLF line ends.
// Residents and staff type many of these values, and a cell starting with
// = + - @ (or a tab / carriage return) would run as a formula in a spreadsheet,
// so such text is prefixed with an apostrophe.

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "boolean" ? (value ? "yes" : "no") : String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** `columns`: [header, (row) => value] pairs. */
export function toCsv(rows, columns) {
  const lines = [columns.map(([header]) => csvCell(header))];
  for (const row of rows) lines.push(columns.map(([, value]) => csvCell(value(row))));
  return `\ufeff${lines.map((l) => l.join(",")).join("\r\n")}\r\n`;
}
