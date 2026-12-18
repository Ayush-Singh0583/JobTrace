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

// How many calendar days from today until this deadline? 0 = today, 1 = tomorrow.
// We compare plain dates (year, month, day) so the time of day never changes the answer.
export function daysUntil(isoString) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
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
