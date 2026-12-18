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
];

// How hard a problem is. Also the order used when we list counts (easy, medium, hard).
const LEVELS = ['easy', 'medium', 'hard'];

// "attempted" = I tried it but did not solve it. Only "solved" problems count towards the stats.
const PROBLEM_STATUSES = ['solved', 'attempted'];

module.exports = { PLACEMENT_CAP_LPA, STAGES, TOPICS, LEVELS, PROBLEM_STATUSES };
