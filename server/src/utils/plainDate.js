// Dates without a time. The forms send "2026-12-20", and it is saved as midnight UTC of that day.
//
// "Today" is the calendar day in India, because that is where the students and the office are. The server
// can be anywhere: Render's computers use UTC, where a new day starts 5 and a half hours later.

const DAY = 24 * 60 * 60 * 1000;

// Writes a moment as the date in India. "en-CA" is the style that gives 2026-12-20.
const INDIA_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

// Today as a plain date, so a date made here ("solved today") has the same shape as one the user picked.
function todayPlainDate(now = new Date()) {
  return new Date(INDIA_DATE.format(now)); // "2026-12-20" is read as midnight UTC
}

// Whole days from today until a plain date: 0 = today, 1 = tomorrow, negative = passed.
function daysUntil(date, now = new Date()) {
  return Math.floor((new Date(date) - todayPlainDate(now)) / DAY);
}

module.exports = { todayPlainDate, daysUntil };
