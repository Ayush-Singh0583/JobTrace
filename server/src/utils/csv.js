// Turns rows into CSV text that is safe to open in Excel or Google Sheets.
//
// Formula injection: a spreadsheet treats a cell that starts with = + - @ (or a tab or a carriage
// return) as a FORMULA. A student could type a name like =HYPERLINK("http://evil",...) and it would run
// on the placement officer's computer. So any such cell gets a ' in front. The spreadsheet then shows
// it as plain text (the ' itself is hidden by Excel and Sheets when they read it).

const FORMULA_STARTS = ['=', '+', '-', '@', '\t', '\r'];

// One value -> one safe CSV cell.
function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value);
  if (FORMULA_STARTS.includes(text.charAt(0))) {
    text = `'${text}`;
  }
  // A cell with a comma, a quote or a line break must be wrapped in quotes, and a quote inside doubled.
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

// headers: ['Full name', 'USN', ...]; rows: an array of arrays with the values in the same order.
// Lines end with \r\n, as the CSV standard says. The BOM at the start makes Excel read the file
// as UTF-8, so names with accents are not garbled.
function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

module.exports = { csvCell, toCsv };
