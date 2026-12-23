// Fills the database with MADE-UP placement-office data, so the admin's applicants table and CSV
// export have something to show. Run it with:  npm run seed:office
//
// It creates 5 made-up students (usernames asha, bhavya, chirag, divya, esha, all with the password below) with a
// complete profile, and 3 published campus drives:
//   Orbit Systems    9 LPA (shows the 8 LPA warning), open to every branch
//   Lumen Analytics  has a coding test, open to every branch
//   Helix Software   only ISE students with a CGPA of at least 8.0
// Some students apply (one applies and then withdraws, one only tracks). Applying uses the same
// rules as the real apply button (utils/applyRules.js), so a student who is not eligible is not added.
//
// It only removes what a previous run made (the @office-demo.local students with their profiles,
// drives and applications, and the three drives above). Other data is not touched.
// It refuses to run unless the database name ends in "_dev" (see scripts/dbGuard.js).
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Profile = require('../src/models/Profile');
const Drive = require('../src/models/Drive');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');
const ExportLog = require('../src/models/ExportLog');
const { getApplyBlock, makeSnapshot } = require('../src/utils/applyRules');
const { todayPlainDate } = require('../src/utils/plainDate');
const { assertSafeDatabase, databaseNameFromUri } = require('./dbGuard');

const STUDENT_PASSWORD = 'student12345';
const EMAIL_SUFFIX = '@office-demo.local';
const DEMO_NOTE = 'Made-up demo drive.';

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

function dayFromToday(n) {
  return new Date(todayPlainDate().getTime() + n * 24 * 60 * 60 * 1000);
}

const students = [
  { key: 'asha', name: 'Asha Rao', fullName: 'Asha Rao', usn: '1RV23IS001', branch: 'ISE', phone: '9876500001', cgpa: 8.7, tenthPercent: 92.4, twelfthPercent: 88 },
  { key: 'bhavya', name: 'Bhavya Nair', fullName: 'Bhavya Nair', usn: '1RV23CS014', branch: 'CSE', phone: '9876500002', cgpa: 9.1, tenthPercent: 95.2, twelfthPercent: 91.5 },
  { key: 'chirag', name: 'Chirag Shah', fullName: 'Chirag Shah', usn: '1RV23EC022', branch: 'ECE', phone: '9876500003', cgpa: 7.4, tenthPercent: 81, twelfthPercent: 76.5 },
  { key: 'divya', name: 'Divya Menon', fullName: 'Divya Menon', usn: '1RV23IS037', branch: 'ISE', phone: '9876500004', cgpa: 7.9, tenthPercent: 88.6, twelfthPercent: 84 },
  { key: 'esha', name: 'Esha Kulkarni', fullName: 'Esha Kulkarni', usn: '1RV23ME009', branch: 'ME', phone: '9876500005', cgpa: 8.2, tenthPercent: 90, twelfthPercent: 85.25 },
];

const campusDrives = [
  {
    key: 'orbit',
    company: 'Orbit Systems',
    role: 'Software Engineer',
    ctcLPA: 9,
    applyDeadline: dayFromToday(12),
    description: `${DEMO_NOTE} Open to every branch.`,
  },
  {
    key: 'lumen',
    company: 'Lumen Analytics',
    role: 'Data Analyst',
    ctcLPA: 6,
    stipendPerMonth: 20000,
    applyDeadline: dayFromToday(6),
    hasCodingTest: true,
    testDate: dayFromToday(9),
    description: `${DEMO_NOTE} An online coding test comes first.`,
  },
  {
    key: 'helix',
    company: 'Helix Software',
    role: 'Backend Engineer',
    ctcLPA: 7.5,
    applyDeadline: dayFromToday(10),
    eligibility: { branches: ['ISE'], minCgpa: 8.0 },
    description: `${DEMO_NOTE} ISE students with a CGPA of 8.0 or more.`,
  },
];

// Who does what. 'apply' goes through the real rules; 'withdraw' applies and then withdraws; 'track' only tracks.
const plan = [
  ['asha', 'orbit', 'apply'],
  ['bhavya', 'orbit', 'apply'],
  ['chirag', 'orbit', 'withdraw'],
  ['divya', 'orbit', 'apply'],
  ['bhavya', 'lumen', 'apply'],
  ['chirag', 'lumen', 'apply'],
  ['esha', 'lumen', 'track'],
  ['asha', 'helix', 'apply'],
  ['divya', 'helix', 'apply'], // CGPA 7.9 is below 8.0: refused, like the real button
  ['bhavya', 'helix', 'apply'], // CSE is not ISE: refused
];

async function removePreviousRun() {
  const old = await User.find({ email: { $regex: `${EMAIL_SUFFIX.replace('.', '\\.')}$` } }, '_id');
  const ids = old.map((u) => u._id);
  const drives = await CampusDrive.find({ description: new RegExp(`^${DEMO_NOTE}`) }, '_id');
  const driveIds = drives.map((d) => d._id);
  await Promise.all([
    Application.deleteMany({ $or: [{ user: { $in: ids } }, { campusDrive: { $in: driveIds } }] }),
    Drive.deleteMany({ $or: [{ user: { $in: ids } }, { campusDrive: { $in: driveIds } }] }),
    Profile.deleteMany({ user: { $in: ids } }),
    ExportLog.deleteMany({ campusDrive: { $in: driveIds } }),
  ]);
  await Promise.all([User.deleteMany({ _id: { $in: ids } }), CampusDrive.deleteMany({ _id: { $in: driveIds } })]);
  return { students: ids.length, drives: driveIds.length };
}

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is not set in server/.env');
  // Check the name in the URI BEFORE connecting, and again on the name MongoDB reports.
  assertSafeDatabase(databaseNameFromUri(uri), process.argv.slice(2));
  await mongoose.connect(uri);
  try {
    assertSafeDatabase(mongoose.connection.name, process.argv.slice(2));
    console.log(`Database: "${mongoose.connection.name}"`);
    await Promise.all([Profile.init(), Drive.init(), CampusDrive.init(), Application.init()]);

    const removed = await removePreviousRun();
    if (removed.students || removed.drives) {
      console.log(`Removed the previous run: ${removed.students} students, ${removed.drives} drives.`);
    }

    const passwordHash = await bcrypt.hash(STUDENT_PASSWORD, 10);
    const people = {};
    for (const s of students) {
      const user = await User.create({ username: s.key, name: s.name, email: `${s.key}${EMAIL_SUFFIX}`, passwordHash });
      const profile = await Profile.create({
        user: user._id,
        fullName: s.fullName,
        usn: s.usn,
        branch: s.branch,
        phone: s.phone,
        cgpa: s.cgpa,
        tenthPercent: s.tenthPercent,
        twelfthPercent: s.twelfthPercent,
      });
      people[s.key] = { user, profile };
    }

    const drives = {};
    for (const d of campusDrives) {
      const { key, ...fields } = d;
      drives[key] = await CampusDrive.create({ ...fields, status: 'published', publishedAt: new Date() });
    }

    let step = 0; // spreads "applied at" over the last hour so the order is visible
    for (const [who, which, what] of plan) {
      const { user, profile } = people[who];
      const campus = drives[which];
      const label = `${who} -> ${campus.company}`;
      if (what === 'track') {
        await Drive.create({ user: user._id, source: 'campus', campusDrive: campus._id, stage: 'interested' });
        console.log(`${label}: tracking only`);
        continue;
      }
      const block = getApplyBlock(campus, profile);
      if (block) {
        console.log(`${label}: not allowed, so no application (${block})`);
        continue;
      }
      step += 1;
      const appliedAt = new Date(Date.now() - (60 - step * 7) * 60 * 1000);
      const withdrawn = what === 'withdraw';
      await Application.create({
        user: user._id,
        campusDrive: campus._id,
        profileSnapshot: makeSnapshot(profile, user.email),
        appliedAt,
        status: withdrawn ? 'withdrawn' : 'applied',
      });
      await Drive.create({ user: user._id, source: 'campus', campusDrive: campus._id, stage: withdrawn ? 'interested' : 'applied' });
      console.log(`${label}: ${withdrawn ? 'applied, then withdrew' : 'applied'}`);
    }

    console.log(`\nDone. Students log in as asha, bhavya, chirag, divya or esha with the password in scripts/seedOffice.js.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
