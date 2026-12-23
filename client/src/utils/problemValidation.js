import { todayInputValue, toDateInputValue } from './format.js'

// What an empty form looks like. It is a function so "today" is worked out fresh each time.
export function emptyValues() {
  return {
    title: '',
    link: '',
    topic: '',
    level: '',
    status: 'solved',
    solvedOn: todayInputValue(),
    number: '',
    companies: '',
    notes: '',
    minutesTaken: '',
  }
}

// Turns a saved problem into form values (used when editing). Every value is text.
export function toFormValues(problem) {
  if (!problem) {
    return emptyValues()
  }
  return {
    title: problem.title,
    link: problem.link ?? '',
    topic: problem.topic,
    level: problem.level,
    status: problem.status,
    solvedOn: toDateInputValue(problem.solvedOn), // a todo has no date: ''
    number: problem.number != null ? String(problem.number) : '',
    companies: problem.companies ?? '',
    notes: problem.notes ?? '',
    minutesTaken: problem.minutesTaken != null ? String(problem.minutesTaken) : '',
  }
}

// Checks every field with the same rules as the server (see models/Problem.js).
// Returns an object like { title: "Title is required" }. Empty object = no problems.
export function validate(values) {
  const errors = {}

  const title = values.title.trim()
  if (!title) errors.title = 'Title is required'
  else if (title.length < 2) errors.title = 'Title must be at least 2 characters'
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters'

  const link = values.link.trim()
  if (link && !/^https?:\/\//.test(link)) {
    errors.link = 'Link must start with http:// or https://'
  }

  if (!values.topic) errors.topic = 'Topic is required'
  if (!values.level) errors.level = 'Level is required'

  // A problem on the to-do list has no date. Every other status needs one.
  // Dates here are "2026-12-20" text, so comparing them as text compares them as dates.
  if (values.status !== 'todo') {
    if (!values.solvedOn) errors.solvedOn = 'Solved date is required'
    else if (values.solvedOn > todayInputValue()) errors.solvedOn = 'Solved date cannot be in the future'
  }

  const number = values.number.trim()
  if (number !== '' && (!/^\d+$/.test(number) || Number(number) < 1)) {
    errors.number = 'Number must be a whole number, 1 or more'
  }

  if (values.companies.trim().length > 300) errors.companies = 'Companies must be at most 300 characters'
  if (values.notes.trim().length > 500) errors.notes = 'Remarks must be at most 500 characters'

  // A text input, so we see exactly what was typed (a number input hides things like "1e").
  const minutes = values.minutesTaken.trim()
  if (minutes !== '') {
    if (!/^\d+$/.test(minutes)) errors.minutesTaken = 'Minutes must be a whole number, like 25'
    else if (Number(minutes) < 1 || Number(minutes) > 300) {
      errors.minutesTaken = 'Minutes must be between 1 and 300'
    }
  }

  return errors
}

// Turns form values (all text) into the data the API expects.
export function toPayload(values) {
  const payload = {
    title: values.title.trim(),
    link: values.link.trim(),
    topic: values.topic,
    level: values.level,
    status: values.status,
    number: values.number.trim() === '' ? null : Number(values.number),
    companies: values.companies.trim(),
    notes: values.notes.trim(),
    minutesTaken: values.minutesTaken.trim() === '' ? null : Number(values.minutesTaken),
  }
  // A todo has no date, so none is sent (the server removes any old one).
  if (values.status !== 'todo') {
    payload.solvedOn = values.solvedOn
  }
  return payload
}
