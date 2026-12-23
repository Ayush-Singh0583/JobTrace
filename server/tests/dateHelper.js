const { todayPlainDate } = require('../src/utils/plainDate');

// A plain date like the date boxes in the forms send ("2026-12-20"): today in India plus n days.
function plainDate(n = 0) {
  return new Date(todayPlainDate().getTime() + n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

module.exports = { plainDate };
