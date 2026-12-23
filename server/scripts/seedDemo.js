// Fills the database with MADE-UP demo data, so the app has something to show (for example
// when taking screenshots). Run it with:  npm run seed:demo
//
// It creates a demo user and gives that user the demo data. Log in with:
//   demo  /  demo12345
//
// Running it again starts the demo user from scratch: it deletes the account "demo@jobtrace.local" with its
// drives, problems, profile and applications, and makes it new. Nobody else's data is touched.
//
// It refuses to run unless the database name ends in "_dev". To run it on another database on
// purpose, add --allow-live:  npm run seed:demo -- --allow-live  (see scripts/dbGuard.js).
//
// Every company is fictional and every date is worked out from today, so the data always looks
// current: deadlines fall in the next 3 weeks, and problems were solved over the last 2 weeks.
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Application = require('../src/models/Application');
const Drive = require('../src/models/Drive');
const Problem = require('../src/models/Problem');
const Profile = require('../src/models/Profile');
const User = require('../src/models/User');
const bcrypt = require('bcryptjs');
const { todayPlainDate } = require('../src/utils/plainDate');
const { assertSafeDatabase, databaseNameFromUri } = require('./dbGuard');

const DEMO_USERNAME = 'demo';
const DEMO_EMAIL = 'demo@jobtrace.local';
const DEMO_PASSWORD = 'demo12345';

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// The day that is `n` days from today (in India), as a Date at midnight UTC. That is how the app stores a
// date picked in the form. Negative n = the past.
function dayFromToday(n) {
  return new Date(todayPlainDate().getTime() + n * 24 * 60 * 60 * 1000);
}

// 6 drives. Mixed stages, two with a coding test and a test date, one at 9 LPA and one at 12 LPA
// (both at or above the 8 LPA cap, so they show the warning).
const drives = [
  {
    company: 'Acme Labs',
    role: 'Software Engineer Intern',
    stage: 'interested',
    ctcLPA: 6,
    stipendPerMonth: 25000,
    applyDeadline: dayFromToday(2),
    link: 'https://example.com/acme-labs/careers',
    notes: 'Campus drive. Resume and cover note needed.',
  },
  {
    company: 'Brightwave Technologies',
    role: 'Full Stack Engineer',
    stage: 'interested',
    ctcLPA: 12,
    applyDeadline: dayFromToday(4),
    testDate: dayFromToday(8),
    hasCodingTest: true,
    link: 'https://example.com/brightwave/jobs',
    notes: 'Online coding round: 2 problems in 90 minutes. Arrays, strings and DP were asked last year.',
  },
  {
    company: 'Northwind Systems',
    role: 'Backend Developer',
    stage: 'applied',
    ctcLPA: 9,
    applyDeadline: dayFromToday(6),
    link: 'https://example.com/northwind/apply',
    notes: 'Applied through the placement portal.',
  },
  {
    company: 'Orbit Cloudworks',
    role: 'Associate Engineer',
    stage: 'test',
    ctcLPA: 7.5,
    applyDeadline: dayFromToday(10),
    testDate: dayFromToday(12),
    hasCodingTest: true,
    notes: 'Aptitude section first, then coding.',
  },
  {
    company: 'Pinecrest Analytics',
    role: 'Data Engineer',
    stage: 'interview',
    ctcLPA: 5.5,
    applyDeadline: dayFromToday(14),
    notes: 'Technical interview scheduled by email.',
  },
  {
    company: 'Zenith Softworks',
    role: 'QA Engineer',
    stage: 'rejected',
    ctcLPA: 4.5,
    applyDeadline: dayFromToday(20),
  },
];

// 12 solved problems, one for each of 12 topics (greedy and heap have none solved on purpose,
// so the "weakest topics" list shows them first). Solved in the last two weeks.
const LEETCODE = 'https://leetcode.com/problems/';
const problems = [
  {
    title: 'Two Sum',
    topic: 'arrays',
    level: 'easy',
    minutesTaken: 15,
    daysAgo: 1,
    link: `${LEETCODE}two-sum/`,
    companies: 'Acme Labs, Northwind Systems',
    notes: 'Use a hash map',
  },
  { title: 'Longest Palindromic Substring', topic: 'strings', level: 'medium', minutesTaken: 45, daysAgo: 2 },
  { title: 'Contains Duplicate', topic: 'hashing', level: 'easy', minutesTaken: 10, daysAgo: 3 },
  { title: '3Sum', topic: 'two-pointers', level: 'medium', minutesTaken: 50, daysAgo: 4 },
  {
    title: 'Longest Substring Without Repeating Characters',
    topic: 'sliding-window',
    level: 'medium',
    minutesTaken: 40,
    daysAgo: 5,
    link: `${LEETCODE}longest-substring-without-repeating-characters/`,
  },
  { title: 'Valid Parentheses', topic: 'stack-queue', level: 'easy', minutesTaken: 15, daysAgo: 6 },
  { title: 'Reverse Linked List', topic: 'linked-list', level: 'easy', minutesTaken: 20, daysAgo: 7 },
  { title: 'Search in Rotated Sorted Array', topic: 'binary-search', level: 'medium', minutesTaken: 35, daysAgo: 8 },
  { title: 'Generate Parentheses', topic: 'recursion', level: 'medium', minutesTaken: 40, daysAgo: 9 },
  { title: 'Binary Tree Maximum Path Sum', topic: 'trees', level: 'hard', minutesTaken: 75, daysAgo: 10 },
  {
    title: 'Number of Islands',
    topic: 'graphs',
    level: 'medium',
    minutesTaken: 45,
    daysAgo: 12,
    link: `${LEETCODE}number-of-islands/`,
  },
  { title: 'Edit Distance', topic: 'dp', level: 'hard', minutesTaken: 90, daysAgo: 13, companies: 'Orbit Cloudworks' },
].map(({ daysAgo, ...problem }) => ({ ...problem, status: 'solved', solvedOn: dayFromToday(-daysAgo) }));

// 8 more problems still on the to-do list (no date), in topics the solved ones do not cover.
// They show the Remaining numbers and the progress bars on the practice overview.
const todoProblems = [
  { title: 'Spiral Matrix', topic: '2d-arrays', level: 'medium', link: `${LEETCODE}spiral-matrix/` },
  { title: 'Merge Intervals', topic: 'searching-sorting', level: 'medium', notes: 'Sort by start time first' },
  { title: 'N-Queens', topic: 'backtracking', level: 'hard' },
  { title: 'Validate Binary Search Tree', topic: 'binary-search-trees', level: 'medium' },
  { title: 'Implement Trie', topic: 'tries', level: 'medium', companies: 'Pinecrest Analytics' },
  { title: 'Single Number', topic: 'bit-manipulation', level: 'easy', notes: 'XOR cancels pairs' },
  { title: 'Kth Largest Element in an Array', topic: 'heap', level: 'medium' },
  { title: 'Jump Game', topic: 'greedy', level: 'medium' },
].map((problem) => ({ ...problem, status: 'todo' }));

// The "#" column: 1, 2, 3 ... in the order of the two lists above.
const allProblems = [...problems, ...todoProblems].map((problem, index) => ({
  ...problem,
  number: index + 1,
}));

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Add it to server/.env (see .env.example).');
  }
  // Check the database name before connecting, and again with the name MongoDB really uses.
  assertSafeDatabase(databaseNameFromUri(process.env.MONGO_URI), process.argv.slice(2));
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to database "${mongoose.connection.name}".`);
  assertSafeDatabase(mongoose.connection.name, process.argv.slice(2));

  // Clear first, then fill. insertMany runs the model's validation rules, so bad demo data would throw.
  const old = await User.findOne({ email: DEMO_EMAIL });
  if (old) {
    for (const Model of [Drive, Problem, Profile, Application]) {
      await Model.deleteMany({ user: old._id });
    }
    await old.deleteOne();
    console.log('Removed the old demo user with everything that belonged to it.');
  }

  // The password is stored as a bcrypt hash, like in a real registration.
  const demoUser = await User.create({
    username: DEMO_USERNAME,
    name: 'Demo Student',
    email: DEMO_EMAIL,
    passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
  });

  // Every drive and problem needs an owner, so the demo user is added to each one.
  await Drive.insertMany(drives.map((drive) => ({ ...drive, user: demoUser._id })));
  await Problem.insertMany(allProblems.map((problem) => ({ ...problem, user: demoUser._id })));
  console.log(`Added the demo user, ${drives.length} demo drives and ${allProblems.length} demo problems.`);
  console.log(`Log in with ${DEMO_USERNAME} / ${DEMO_PASSWORD}`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
