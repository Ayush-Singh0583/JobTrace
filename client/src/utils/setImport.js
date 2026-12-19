import { sheetToProblems } from './problemImport.js'
import { LEVELS, TOPICS } from '../constants.js'

// Reads the same CSV sheet as the user import (same parser, same topic and difficulty mapping), but
// for a problem SET: the Done column is ignored, because a set says what to practise and each user
// keeps their own progress.
// Returns { items, error }. items: [{ number, title, link, topic, level, companies, notes }, ...]
export function sheetToSetItems(text) {
  const { problems, error } = sheetToProblems(text)
  if (error) {
    return { items: [], error }
  }
  const items = problems.map((problem) => ({
    number: problem.number,
    title: problem.title,
    link: problem.link,
    topic: problem.topic,
    level: problem.level,
    companies: problem.companies,
    notes: problem.notes,
  }))
  return { items, error: '' }
}

// Looks at the items before they are sent, so the admin sees the problems in the preview.
// The server checks everything again. Returns { good, bad } where bad is [{ row, title, message }].
export function checkSetItems(items) {
  const good = []
  const bad = []
  const seen = new Set()

  items.forEach((item, index) => {
    const row = index + 1
    const title = item.title.trim()
    let message = ''
    if (title.length < 2) message = 'Title must be at least 2 characters'
    else if (!TOPICS.includes(item.topic)) message = `Topic "${item.topic}" is not known`
    else if (!LEVELS.includes(item.level)) message = `Level "${item.level}" is not known`
    else if (seen.has(title.toLowerCase())) message = 'Two items have the same title'

    if (message) {
      bad.push({ row, title, message })
    } else {
      seen.add(title.toLowerCase())
      good.push(item)
    }
  })

  return { good, bad }
}
