// Pure functions for the calendar page: no React, no network. Only dates in, plain data out.
// Everything uses UTC date parts, like formatDate does, so a day here is the same day as
// everywhere else in the app (the server stores dates as midnight UTC).

import { toDateInputValue } from './format'

// A day as "2026-12-20". toISOString() always gives UTC, and its first 10 characters are the date.
function dateKey(utcDate) {
  return utcDate.toISOString().slice(0, 10)
}

// Builds the boxes for one month, as a list of weeks. Each week is 7 days, Monday first.
//   month is 0 to 11 (January = 0), like JavaScript's own Date.
// The first and last weeks usually hold days from the month before and after, so every row is
// full. Those days have inMonth: false, and the page shows them faded.
// A day looks like: { key: '2026-12-20', day: 20, inMonth: true }
export function buildMonthGrid(year, month) {
  const firstOfMonth = new Date(Date.UTC(year, month, 1))
  // getUTCDay() is 0 for Sunday. This shifts it so Monday is 0 and Sunday is 6.
  const daysBefore = (firstOfMonth.getUTCDay() + 6) % 7
  // Day 0 of the next month is the last day of this month.
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

  // Round up to whole weeks: 28 to 35 days, or 42 when a long month starts late in the week.
  const weekCount = Math.ceil((daysBefore + daysInMonth) / 7)

  const weeks = []
  for (let week = 0; week < weekCount; week++) {
    const days = []
    for (let weekday = 0; weekday < 7; weekday++) {
      // Day 1 minus daysBefore reaches back to the Monday. Date.UTC understands 0 and negative
      // days, and moves into the right month by itself.
      const date = new Date(Date.UTC(year, month, 1 - daysBefore + week * 7 + weekday))
      days.push({
        key: dateKey(date),
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() === month,
      })
    }
    weeks.push(days)
  }
  return weeks
}

// Turns the list of drives into the things that go on the calendar, grouped by day:
//   { '2026-12-20': [ { id, type: 'deadline', drive }, { id, type: 'test', drive } ], ... }
// A drive gives one "deadline" entry, and one "test" entry if it has a test date.
// Inside a day, deadlines come before tests, then alphabetical by company.
export function groupEntriesByDay(drives) {
  const byDay = {}

  function add(key, type, drive) {
    if (!byDay[key]) byDay[key] = []
    byDay[key].push({ id: `${drive._id}-${type}`, type, drive })
  }

  for (const drive of drives) {
    add(toDateInputValue(drive.applyDeadline), 'deadline', drive)
    if (drive.testDate) {
      add(toDateInputValue(drive.testDate), 'test', drive)
    }
  }

  for (const key of Object.keys(byDay)) {
    byDay[key].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'deadline' ? -1 : 1
      return a.drive.company.localeCompare(b.drive.company)
    })
  }
  return byDay
}
