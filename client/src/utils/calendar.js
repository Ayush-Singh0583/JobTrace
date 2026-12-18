// Builds the link for Google Calendar's "add event" page. There is no sign-in and no API:
// the link opens Google's own page with the event already filled in, and the user presses Save.

// 2026-12-20 -> "20261220". Google wants the date without dashes. UTC parts, like formatDate.
function toGoogleDate(date) {
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}${month}${day}`
}

// An all-day event on one day.
//   title    the event name
//   date     the day, as the ISO string the API sends ("2026-12-20T00:00:00.000Z") or a Date
//   details  optional text for the event description
// Google ends an all-day event the day AFTER its last day (the end is exclusive), so a one-day
// event on the 20th is written as 20261220/20261221.
export function buildGoogleCalendarUrl({ title, date, details }) {
  const start = new Date(date)
  // Day + 1. Date.UTC moves into the next month or year by itself (31 Dec -> 1 Jan).
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 1))

  // URLSearchParams does the escaping (spaces, &, ?, accents), so odd characters in a
  // company name cannot break the link.
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toGoogleDate(start)}/${toGoogleDate(end)}`,
  })
  if (details) {
    params.set('details', details)
  }
  return `https://calendar.google.com/calendar/render?${params}`
}

// The link for one of a drive's two dates. type is 'deadline' or 'test'.
// The details hold only the role, pay and the drive's own link. Notes stay private.
export function buildDriveEventUrl(drive, type) {
  const isTest = type === 'test'
  const lines = [`${drive.role} at ${drive.company}`]
  if (drive.ctcLPA != null) lines.push(`CTC: ${drive.ctcLPA} LPA`)
  if (drive.link) lines.push(drive.link)

  return buildGoogleCalendarUrl({
    title: `${isTest ? 'Test' : 'Apply deadline'}: ${drive.company} (${drive.role})`,
    date: isTest ? drive.testDate : drive.applyDeadline,
    details: lines.join('\n'),
  })
}
