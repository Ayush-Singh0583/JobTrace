// "applied" -> "Applied"
export function formatStage(stage) {
  return stage.charAt(0).toUpperCase() + stage.slice(1);
}

// Shows a date like "20 Dec 2026".
// The form saves dates without a time, so the server stores them as midnight UTC.
// We format in UTC too, so the day shown is always the day the user picked.
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// An <input type="date"> wants "2026-12-20". The server sends "2026-12-20T00:00:00.000Z".
// The first 10 characters are exactly the part we need. No date means an empty input.
export function toDateInputValue(isoString) {
  return isoString ? isoString.slice(0, 10) : '';
}

// Read the calendar in India even when the student's device uses another time zone.
const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

// How many calendar days from today until this deadline? 0 = today, 1 = tomorrow.
// We compare plain dates (year, month, day) so the time of day never changes the answer.
export function daysUntil(isoString, now = new Date()) {
  const todayUtc = Date.parse(todayInputValue(now));
  const deadline = new Date(isoString);
  const deadlineUtc = Date.UTC(
    deadline.getUTCFullYear(),
    deadline.getUTCMonth(),
    deadline.getUTCDate()
  );
  return Math.round((deadlineUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

// 0 -> "Due today", 1 -> "Due tomorrow", 5 -> "5 days left", -2 -> "Overdue by 2 days"
export function formatDaysLeft(days) {
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days > 1) return `${days} days left`;
  return `Overdue by ${-days} ${days === -1 ? 'day' : 'days'}`;
}

// "easy" -> "Easy"
export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatLevel(level) {
  return capitalize(level);
}

// Topic ids are made for code ("two-pointers"). This turns them into words for people.
// Some need a hand-written label, because capitalising alone would look wrong.
const TOPIC_LABELS = {
  dp: 'DP',
  'stack-queue': 'Stack / queue',
  '2d-arrays': '2D arrays',
  'searching-sorting': 'Searching & sorting',
};

// "todo" -> "To do". The other statuses are one word, so capitalising is enough.
export function formatStatus(status) {
  return status === 'todo' ? 'To do' : capitalize(status);
}

// solved out of total as a whole percent: (18, 80) -> 23. Nothing to do yet (total 0) -> 0.
export function percentDone(solved, total) {
  return total === 0 ? 0 : Math.round((solved / total) * 100);
}

export function formatTopic(topic) {
  return TOPIC_LABELS[topic] || capitalize(topic.replace(/-/g, ' ')) // "two-pointers" -> "Two pointers"
}

// Today as "2026-12-20" in India. (toISOString would give the UTC date,
// which is still "yesterday" for a few hours after midnight in India.)
export function todayInputValue(now = new Date()) {
  const parts = indiaDate.formatToParts(now);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

// The sentence for "days to the test": 5 -> "5 days to the test", 0 -> "The test is today".
export function formatTestCountdown(days) {
  if (days > 1) return `${days} days to the test`;
  if (days === 1) return 'The test is tomorrow';
  if (days === 0) return 'The test is today';
  return 'The test date has passed';
}

// "2026-12-20" -> "Sunday, 20 December 2026". Used by the calendar. UTC, like formatDate,
// so the weekday matches the day (the key is a plain date, not a moment in time).
export function formatDayLong(dateKey) {
  return new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

// (2026, 11) -> "December 2026". month is 0 to 11, like JavaScript's Date.
export function formatMonthTitle(year, month) {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
