// Students placed at or above this package (in LPA) cannot sit later drives at our college.
const PLACEMENT_CAP_LPA = 8;

// The stages a drive moves through, in order. "rejected" is the dead end.
const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

// ----- DSA practice log -----

// The topics a practice problem can belong to. The order matters: when two topics are
// equally weak, the one earlier in this list is shown first (see utils/prep.js).
const TOPICS = [
  'arrays',
  'strings',
  'hashing',
  'two-pointers',
  'sliding-window',
  'stack-queue',
  'linked-list',
  'binary-search',
  'recursion',
  'trees',
  'graphs',
  'dp',
  'greedy',
  'heap',
  // Added with the CSV import. They go at the end so the tie order of the older topics stays the same.
  '2d-arrays',
  'searching-sorting',
  'backtracking',
  'binary-search-trees',
  'tries',
  'bit-manipulation',
];

// How hard a problem is. Also the order used when we list counts (easy, medium, hard).
const LEVELS = ['easy', 'medium', 'hard'];

// "attempted" = I tried it but did not solve it. "todo" = on my list, not started.
// Only "solved" problems count towards the stats.
const PROBLEM_STATUSES = ['solved', 'attempted', 'todo'];

// The most rows one CSV import may send in a single request.
const MAX_IMPORT_ROWS = 500;

// Login and register: at most this many tries from one IP address in one window (see middleware/authLimiter.js).
const AUTH_RATE_LIMIT_MAX = 10;
const AUTH_RATE_LIMIT_WINDOW_MINUTES = 15;

module.exports = {
  PLACEMENT_CAP_LPA,
  STAGES,
  TOPICS,
  LEVELS,
  PROBLEM_STATUSES,
  MAX_IMPORT_ROWS,
  AUTH_RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MINUTES,
};
