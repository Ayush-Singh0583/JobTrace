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
