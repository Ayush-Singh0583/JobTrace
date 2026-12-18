// Today as a plain date: midnight UTC of the server's local calendar day.
// The app stores dates without a time (the form sends "2026-12-20", saved as midnight UTC),
// so a date made here ("solved today") has the same shape as one the user picked.
function todayPlainDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

module.exports = { todayPlainDate };
