// Students placed at or above this package (in LPA) cannot sit later drives at our college.
const PLACEMENT_CAP_LPA = 8;

// The stages a drive moves through, in order. "rejected" is the dead end.
const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

// Where a drive in a student's list came from. "campus" = the placement office made it and the student
// tracks it; "offcampus" = the student typed it in themselves.
const DRIVE_SOURCES = ['campus', 'offcampus'];

// The life of a campus drive made by the placement office. Only "published" drives are shown to students.
const CAMPUS_STATUSES = ['draft', 'published', 'closed', 'cancelled'];

// The branches of our college. A student picks one in the profile, and the placement office picks which
// ones may apply. A fixed list, because with free text "ISE" and "Info Sci" would not match.
// To add a branch, add it here and in client/src/constants.js (a client test checks that both are the same).
const BRANCHES = [
  'CSE',
  'ISE',
  'AIML',
  'DS',
  'ECE',
  'EEE',
  'ETE',
  'EIE',
  'ME',
  'CIVIL',
  'CHEM',
  'BT',
  'AERO',
  'IEM',
  'MCA',
];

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

// The problems list page by page: how many on a page when the request does not say, and the most it may ask for.
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

// How much one account may keep, so that a script cannot fill up the database (see utils/accountLimit.js).
// Problems that come from a published set are given by the placement office and are never refused.
const MAX_DRIVES_PER_USER = 300;
const MAX_PROBLEMS_PER_USER = 3000;

// Login, register and the other account routes: at most this many requests from one IP address in one window
// (see middleware/authLimiter.js). A whole campus can share one address, so the number is high.
const AUTH_RATE_LIMIT_WINDOW_MINUTES = 15;
const AUTH_RATE_LIMIT_MAX = 100;
const REGISTER_RATE_LIMIT_MAX = 30; // new accounts: everybody needs only one
// Guessing the password of one person: this many wrong ones per account in the same window, from all
// addresses together (see middleware/accountLimiter.js).
const WRONG_PASSWORDS_MAX = 10;

// All API requests together: at most this many per minute from one IP address (see middleware/apiLimiter.js).
const API_RATE_LIMIT_PER_MINUTE = 300;

// The "are you human" puzzle (see utils/humanCheck.js). One bit more = twice the work.
const HUMAN_CHECK_BITS = 15;
const HUMAN_CHECK_MINUTES = 5;

// Password reset codes: this many wrong tries per account, then wait for the window to end.
const OTP_MAX_TRIES = 5;
const OTP_TRIES_WINDOW_MINUTES = 60;

// Backup codes for a lost phone: this many at a time, each works once (see utils/backupCodes.js).
const BACKUP_CODE_COUNT = 8;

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
  BRANCHES,
  TOPICS,
  LEVELS,
  PROBLEM_STATUSES,
  MAX_IMPORT_ROWS,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_DRIVES_PER_USER,
  MAX_PROBLEMS_PER_USER,
  AUTH_RATE_LIMIT_WINDOW_MINUTES,
  AUTH_RATE_LIMIT_MAX,
  REGISTER_RATE_LIMIT_MAX,
  WRONG_PASSWORDS_MAX,
  API_RATE_LIMIT_PER_MINUTE,
  HUMAN_CHECK_BITS,
  HUMAN_CHECK_MINUTES,
  OTP_MAX_TRIES,
  OTP_TRIES_WINDOW_MINUTES,
  BACKUP_CODE_COUNT,
  MAX_SET_ITEMS,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  SET_STATS_TOP_COUNT,
};
