// Students placed at or above this package (in LPA) cannot sit later drives at our college.
const PLACEMENT_CAP_LPA = 8;

// The stages a drive moves through, in order. "rejected" is the dead end.
const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

// Where a drive in a student's list came from. "campus" = the placement office made it and the student
// tracks it; "offcampus" = the student typed it in themselves.
const DRIVE_SOURCES = ['campus', 'offcampus'];

// The life of a campus drive made by the placement office. Only "published" drives are shown to students.
const CAMPUS_STATUSES = ['draft', 'published', 'closed', 'cancelled'];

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

// The most items one problem set (an admin's published sheet) may hold.
const MAX_SET_ITEMS = 500;

// Password length rules, shared by user and admin accounts. bcrypt only reads the first 72 characters.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

// In the admin stats of a set: how many "most solved" and "least solved" items to list.
const SET_STATS_TOP_COUNT = 5;

module.exports = {
  PLACEMENT_CAP_LPA,
  STAGES,
  DRIVE_SOURCES,
  CAMPUS_STATUSES,
  TOPICS,
  LEVELS,
  PROBLEM_STATUSES,
  MAX_IMPORT_ROWS,
  AUTH_RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MINUTES,
  MAX_SET_ITEMS,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  SET_STATS_TOP_COUNT,
};
