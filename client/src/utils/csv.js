// A small CSV reader (no library). It follows the usual rules:
//   - fields are separated by commas, rows by line breaks (\n or \r\n)
//   - a field can be wrapped in double quotes; inside quotes a comma or a line break is just text
//   - two quotes in a row inside a quoted field ("") mean one quote character
//   - a byte order mark at the very start (Excel and Google Sheets add one) is ignored
// parseCsv("a,b\n1,\"x, y\"") -> [["a", "b"], ["1", "x, y"]]
// Completely empty lines are skipped. Returns an array of rows; each row is an array of text.
export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  // Drop the byte order mark if there is one.
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text

  function endField() {
    row.push(field)
    field = ''
  }

  function endRow() {
    endField()
    // A line with nothing on it gives [""]. That is not a row of data.
    if (row.length > 1 || row[0] !== '') {
      rows.push(row)
    }
    row = []
  }

  for (let i = 0; i < input.length; i++) {
    const char = input[i]

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"' // an escaped quote: "" is one "
          i++
        } else {
          inQuotes = false // the closing quote
        }
      } else {
        field += char // anything else, including commas and line breaks, is part of the text
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      endField()
    } else if (char === '\n') {
      endRow()
    } else if (char === '\r') {
      // Ignore it: in "\r\n" the "\n" ends the row. (A lone "\r" is not used by anything modern.)
    } else {
      field += char
    }
  }

  // The last row has no line break after it.
  if (field !== '' || row.length > 0) {
    endRow()
  }

  return rows
}
