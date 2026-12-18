import { parseCsv } from './csv.js'
import { MAX_IMPORT_ROWS } from '../constants.js'

// The study sheet's words -> the app's words. A topic or difficulty that is not in these lists
// is passed on as it is, so the server can say exactly which row is wrong and why.
const SHEET_TOPICS = {
  arrays: 'arrays',
  strings: 'strings',
  '2d arrays': '2d-arrays',
  'searching & sorting': 'searching-sorting',
  backtracking: 'backtracking',
  'linked list': 'linked-list',
  'stacks & queues': 'stack-queue',
  greedy: 'greedy',
  'binary trees': 'trees',
  'binary search trees': 'binary-search-trees',
  'heaps & hashing': 'heap',
  graphs: 'graphs',
  tries: 'tries',
  dp: 'dp',
  'bit manipulation': 'bit-manipulation',
}

const SHEET_LEVELS = { easy: 'easy', medium: 'medium', hard: 'hard' }

// The columns the sheet must have. Done, #, Link, Companies and Remarks are read when present.
const REQUIRED_COLUMNS = ['Topic', 'Question', 'Difficulty']

// Turns the text of a CSV file into the rows the import API takes.
// Returns { problems, error }. If the file cannot be used, problems is empty and error says why.
//   problems  [{ title, topic, level, status, number, link, companies, notes }, ...]
// Done TRUE -> "solved", anything else -> "todo". Companies and Remarks are kept as written.
export function sheetToProblems(text) {
  const table = parseCsv(text)
  if (table.length === 0) {
    return { problems: [], error: 'The file is empty.' }
  }

  // Find each column by its header name, so the order of the columns does not matter.
  const header = table[0].map((name) => name.trim().toLowerCase())
  const missing = REQUIRED_COLUMNS.filter((name) => !header.includes(name.toLowerCase()))
  if (missing.length > 0) {
    return { problems: [], error: `The file is missing the column: ${missing.join(', ')}.` }
  }

  const dataRows = table.slice(1)
  if (dataRows.length === 0) {
    return { problems: [], error: 'The file has a header but no problems.' }
  }
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return {
      problems: [],
      error: `The file has ${dataRows.length} rows. You can import at most ${MAX_IMPORT_ROWS} at a time.`,
    }
  }

  // cell(row, "Topic") -> the trimmed text in that column ("" if the row is short).
  function cell(row, name) {
    const index = header.indexOf(name.toLowerCase())
    return index === -1 ? '' : (row[index] ?? '').trim()
  }

  const problems = dataRows.map((row) => {
    const topic = cell(row, 'Topic')
    const level = cell(row, 'Difficulty')
    return {
      title: cell(row, 'Question'),
      topic: SHEET_TOPICS[topic.toLowerCase()] ?? topic,
      level: SHEET_LEVELS[level.toLowerCase()] ?? level,
      status: cell(row, 'Done').toLowerCase() === 'true' ? 'solved' : 'todo',
      number: cell(row, '#'),
      link: cell(row, 'Link'),
      companies: cell(row, 'Companies'),
      notes: cell(row, 'Remarks'),
    }
  })

  return { problems, error: '' }
}
