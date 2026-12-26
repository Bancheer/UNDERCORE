/**
 * Prepares one value for a CSV file.
 * A text that starts with = + - or @ would run as a formula in Excel, so it gets
 * a leading apostrophe. Numbers such as "-840.00" are safe and stay unchanged.
 */
function toCsvCell(value) {
  let text = String(value ?? '');

  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) {
    text = `'${text}`;
  }
  // Quotes keep commas and line breaks inside one cell.
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** columns: [{ label, getValue(row) }] */
export function buildCsv(columns, rows) {
  const lines = [
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => column.getValue(row))),
  ];
  return lines.map((cells) => cells.map(toCsvCell).join(',')).join('\r\n');
}

export function downloadCsv(fileName, csv) {
  // The BOM character tells Excel that the file is UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
