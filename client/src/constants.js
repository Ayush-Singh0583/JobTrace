// The stages a drive moves through. Same list as server/src/config/constants.js,
// kept in the same order so the dropdowns match what the API accepts.
export const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

// Students placed at or above this package (in LPA) cannot sit later drives.
// Same number as the server's PLACEMENT_CAP_LPA. The server decides isAboveCap for saved
// drives; the client needs the number to check a CTC that is still being typed in the form.
export const PLACEMENT_CAP_LPA = 8;

// Where a drive came from. "campus" = tracked from the placement office, "offcampus" = typed in by the student.
export const DRIVE_SOURCES = ['campus', 'offcampus'];

// The profile and campus drive forms use the same codes, in the placement office's order.
export const BRANCH_NAMES = {
  CSE: 'Computer Science',
  ISE: 'Information Science',
  AIML: 'AI and Machine Learning',
  DS: 'Data Science',
  ECE: 'Electronics and Communication',
  EEE: 'Electrical and Electronics',
  ETE: 'Electronics and Telecommunication',
  EIE: 'Electronics and Instrumentation',
  ME: 'Mechanical',
  CIVIL: 'Civil',
  CHEM: 'Chemical',
  BT: 'Biotechnology',
  AERO: 'Aeronautical',
  IEM: 'Industrial Engineering and Management',
  MCA: 'Computer Applications',
};
export const BRANCHES = Object.keys(BRANCH_NAMES);

// ----- DSA practice log -----
// Same lists as server/src/config/constants.js (copied, because the client is a separate app).
export const TOPICS = [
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
  '2d-arrays',
  'searching-sorting',
  'backtracking',
  'binary-search-trees',
  'tries',
  'bit-manipulation',
];
export const LEVELS = ['easy', 'medium', 'hard'];
export const PROBLEM_STATUSES = ['solved', 'attempted', 'todo'];
// The most rows the server accepts in one CSV import.
export const MAX_IMPORT_ROWS = 500;
