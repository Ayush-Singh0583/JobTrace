const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');
const { plainDate } = require('./dateHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const Drive = require('../src/models/Drive');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');
const Profile = require('../src/models/Profile');

jest.setTimeout(30000); // many requests to a remote test database

let admin;

function profileBody(overrides = {}) {
  return {
    fullName: 'Asha Rao',
    usn: '1rv23is001',
    branch: 'ISE',
    phone: '9876543210',
    cgpa: 8.5,
    tenthPercent: 92.4,
    twelfthPercent: 88,
    ...overrides,
  };
}

async function makeCampusDrive(overrides = {}) {
  const created = await admin.api.post('/api/admin/campus-drives').send({
    company: 'Northwind',
    role: 'Software Engineer',
    ctcLPA: 6,
    applyDeadline: plainDate(10),
    ...overrides,
  });
  expect(created.status).toBe(201);
  const published = await admin.api.post(`/api/admin/campus-drives/${created.body._id}/publish`);
  expect(published.status).toBe(200);
  return published.body;
}

// A student with a complete profile.
async function studentWithProfile(overrides, email) {
  const student = await loginAs(app, email);
  const res = await student.api.put('/api/profile').send(profileBody(overrides));
  expect(res.status).toBe(200);
  return student;
}

const apply = (student, driveId) => student.api.post(`/api/campus-drives/${driveId}/apply`);

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([Drive.init(), CampusDrive.init(), Application.init(), Profile.init()]);
});

beforeEach(async () => {
  admin = await loginAsAdmin(app);
});

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Admin.deleteMany({}),
    Drive.deleteMany({}),
    CampusDrive.deleteMany({}),
    Application.deleteMany({}),
    Profile.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('the student profile', () => {
  test('1. a new student has no profile; saving one stores it, with the email taken from the account', async () => {
    const student = await loginAs(app, 'asha@test.com');
    const empty = await student.api.get('/api/profile');
    expect(empty.body).toEqual({ profile: null, email: 'asha@test.com', isComplete: false });

    const saved = await student.api.put('/api/profile').send(profileBody({ email: 'someone.else@test.com' }));
    expect(saved.status).toBe(200);
    expect(saved.body.isComplete).toBe(true);
    expect(saved.body.email).toBe('asha@test.com'); // the email cannot be set from the profile
    expect(saved.body.profile).toMatchObject({ fullName: 'Asha Rao', usn: '1RV23IS001', branch: 'ISE', phone: '9876543210', cgpa: 8.5, tenthPercent: 92.4, twelfthPercent: 88 });
    expect(saved.body.profile.email).toBeUndefined();

    const again = await student.api.put('/api/profile').send(profileBody({ phone: '6000000001' }));
    expect(again.body.profile.phone).toBe('6000000001');
    expect(await Profile.countDocuments()).toBe(1); // updated, not duplicated
  });

  test('2. every rule is checked, with a message per field', async () => {
    const student = await loginAs(app);
    const bad = await student.api.put('/api/profile').send({
      fullName: 'A',
      usn: 'ab',
      branch: '',
      phone: '12345',
      cgpa: 10.5,
      tenthPercent: 101,
      twelfthPercent: -1,
    });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.details).sort()).toEqual(['branch', 'cgpa', 'fullName', 'phone', 'tenthPercent', 'twelfthPercent', 'usn']);

    const cases = [
      [{ phone: '5876543210' }, 'phone'], // must start with 6 to 9
      [{ phone: '98765432101' }, 'phone'], // 11 digits
      [{ phone: '98765 43210' }, 'phone'],
      [{ cgpa: 8.555 }, 'cgpa'], // more than 2 decimals
      [{ cgpa: 'high' }, 'cgpa'],
      [{ tenthPercent: 90.123 }, 'tenthPercent'],
      [{ twelfthPercent: 100.5 }, 'twelfthPercent'],
      [{ usn: '1RV 23 IS 001' }, 'usn'],
    ];
    for (const [change, field] of cases) {
      const res = await student.api.put('/api/profile').send(profileBody(change));
      expect(res.status).toBe(400);
      expect(res.body.error.details[field]).toBeDefined();
    }
    // The edges that are allowed.
    for (const ok of [{ cgpa: 0 }, { cgpa: 10 }, { cgpa: 7.25 }, { tenthPercent: 100 }, { twelfthPercent: 0 }, { phone: '6000000000' }]) {
      expect((await student.api.put('/api/profile').send(profileBody(ok))).status).toBe(200);
    }
    // Nothing is saved when any field is missing.
    const missing = profileBody();
    delete missing.cgpa;
    expect((await student.api.put('/api/profile').send(missing)).status).toBe(400);
  });

  test('3. a student can only see and change their own profile', async () => {
    const a = await studentWithProfile({ fullName: 'Student A' });
    const b = await studentWithProfile({ fullName: 'Student B', usn: '1RV23IS002' });
    expect((await a.api.get('/api/profile')).body.profile.fullName).toBe('Student A');
    expect((await b.api.get('/api/profile')).body.profile.fullName).toBe('Student B');
    // A body that names another user is ignored.
    await a.api.put('/api/profile').send(profileBody({ fullName: 'A again', user: b.user._id }));
    expect((await b.api.get('/api/profile')).body.profile.fullName).toBe('Student B');
    expect(await Profile.countDocuments()).toBe(2);
  });
});

describe('applying via the placement office', () => {
  test('4. applying saves a snapshot, tracks the drive and moves it to applied', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile({}, 'asha@test.com');

    const res = await apply(student, campus._id);
    expect(res.status).toBe(201);
    expect(res.body.application.status).toBe('applied');
    expect(res.body.drive).toMatchObject({ source: 'campus', stage: 'applied', company: 'Northwind', campusDrive: campus._id });

    const saved = await Application.findOne({ campusDrive: campus._id }).lean();
    expect(String(saved.user)).toBe(student.user._id);
    expect(saved.profileSnapshot).toEqual({
      fullName: 'Asha Rao',
      usn: '1RV23IS001',
      branch: 'ISE',
      phone: '9876543210',
      email: 'asha@test.com',
      cgpa: 8.5,
      tenthPercent: 92.4,
      twelfthPercent: 88,
    });
    expect(await Drive.countDocuments({ campusDrive: campus._id })).toBe(1);
    expect((await student.api.get('/api/drives')).body[0].stage).toBe('applied');
  });

  test('5. a student who already tracks the drive keeps one entry; a drive further along is not moved back', async () => {
    const campus = await makeCampusDrive();
    const early = await studentWithProfile({}, 'early@test.com');
    const late = await studentWithProfile({ usn: '1RV23IS002' }, 'late@test.com');
    const early1 = (await early.api.post(`/api/campus-drives/${campus._id}/track`)).body;
    const late1 = (await late.api.post(`/api/campus-drives/${campus._id}/track`)).body;
    await late.api.patch(`/api/drives/${late1._id}/stage`).send({ stage: 'interview' });

    await apply(early, campus._id);
    await apply(late, campus._id);
    expect((await early.api.get(`/api/drives/${early1._id}`)).body.stage).toBe('applied');
    expect((await late.api.get(`/api/drives/${late1._id}`)).body.stage).toBe('interview');
    expect(await Drive.countDocuments({ campusDrive: campus._id })).toBe(2);
  });

  test('6. applying twice is refused with 409 and makes no second application', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();
    expect((await apply(student, campus._id)).status).toBe(201);
    const again = await apply(student, campus._id);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/already applied/);
    expect(await Application.countDocuments()).toBe(1);

    // Two clicks at the same moment: one wins.
    const other = await studentWithProfile({ usn: '1RV23IS002' });
    const results = await Promise.all([apply(other, campus._id), apply(other, campus._id)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Application.countDocuments()).toBe(2);
  });

  test('7. an incomplete profile (none, or one missing a field) is refused with 400', async () => {
    const campus = await makeCampusDrive();
    const none = await loginAs(app);
    const res = await apply(none, campus._id);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Complete your profile/);

    // A profile saved without a field (written straight to the database, the API never allows it).
    const partial = await loginAs(app);
    await Profile.collection.insertOne({ user: new mongoose.Types.ObjectId(partial.user._id), fullName: 'Half Done', usn: '1RV23IS009' });
    expect((await apply(partial, campus._id)).status).toBe(400);
    expect(await Application.countDocuments()).toBe(0);
    expect(await Drive.countDocuments()).toBe(0); // nothing was tracked either
  });

  test('8. after the deadline: 400. The deadline day itself is still open', async () => {
    const past = await makeCampusDrive({ company: 'Past Co', applyDeadline: plainDate(-1) });
    const today = await makeCampusDrive({ company: 'Today Co', applyDeadline: plainDate(0) });
    const student = await studentWithProfile();

    const late = await apply(student, past._id);
    expect(late.status).toBe(400);
    expect(late.body.error.message).toMatch(/deadline has passed/);
    expect((await apply(student, today._id)).status).toBe(201);
  });

  test('9. a CGPA below the minimum, or a branch that is not listed, is refused with 400', async () => {
    const campus = await makeCampusDrive({ eligibility: { branches: ['ISE', 'cse'], minCgpa: 8 } });
    const lowCgpa = await studentWithProfile({ cgpa: 7.99 });
    const wrongBranch = await studentWithProfile({ branch: 'ECE', usn: '1RV23EC001' });
    const exact = await studentWithProfile({ cgpa: 8, branch: ' Cse ', usn: '1RV23CS001' }); // 8.00 and a different spelling are fine

    const cgpa = await apply(lowCgpa, campus._id);
    expect(cgpa.status).toBe(400);
    expect(cgpa.body.error.message).toMatch(/CGPA of at least 8\.0/);
    const branch = await apply(wrongBranch, campus._id);
    expect(branch.status).toBe(400);
    expect(branch.body.error.message).toMatch(/open only to these branches: ISE, CSE/);
    expect((await apply(exact, campus._id)).status).toBe(201);
    expect(await Application.countDocuments()).toBe(1);

    // No limits at all means anyone can apply.
    const open = await makeCampusDrive({ company: 'Open Co' });
    expect((await apply(lowCgpa, open._id)).status).toBe(201);

    // The message shows the real limit: 7.75 is not rounded up to 7.8.
    const exactLimit = await makeCampusDrive({ company: 'Exact Co', eligibility: { minCgpa: 7.75 } });
    const below = await studentWithProfile({ cgpa: 7.7, usn: '1RV23IS077' });
    expect((await apply(below, exactLimit._id)).body.error.message).toMatch(/at least 7\.75 /);
  });

  test('10. a closed or cancelled drive is refused with 400; a draft or archived one is not found', async () => {
    const closed = await makeCampusDrive({ company: 'Closed Co' });
    const cancelled = await makeCampusDrive({ company: 'Cancelled Co' });
    await admin.api.post(`/api/admin/campus-drives/${closed._id}/close`);
    await admin.api.post(`/api/admin/campus-drives/${cancelled._id}/cancel`);
    const draft = (await admin.api.post('/api/admin/campus-drives').send({ company: 'Draft Co', role: 'Intern', applyDeadline: plainDate(5) })).body;
    const student = await studentWithProfile();

    expect((await apply(student, closed._id)).body.error.message).toMatch(/closed/);
    expect((await apply(student, cancelled._id)).body.error.message).toMatch(/cancelled/);
    expect((await apply(student, closed._id)).status).toBe(400);
    expect((await apply(student, draft._id)).status).toBe(404);
    expect((await apply(student, new mongoose.Types.ObjectId().toString())).status).toBe(404);
    expect((await apply(student, 'not-an-id')).status).toBe(400);

    await admin.api.post(`/api/admin/campus-drives/${closed._id}/archive`);
    expect((await apply(student, closed._id)).status).toBe(404);
    expect(await Application.countDocuments()).toBe(0);
  });

  test('11. the campus drive list says why a student cannot apply, and what they already did', async () => {
    const open = await makeCampusDrive({ company: 'Open Co' });
    const strict = await makeCampusDrive({ company: 'Strict Co', eligibility: { minCgpa: 9.5 } });
    const none = await loginAs(app);
    const list1 = (await none.api.get('/api/campus-drives')).body;
    expect(list1.every((d) => /Complete your profile/.test(d.applyBlockedReason))).toBe(true);

    const student = await studentWithProfile();
    const list2 = (await student.api.get('/api/campus-drives')).body;
    const byName = Object.fromEntries(list2.map((d) => [d.company, d]));
    expect(byName['Open Co']).toMatchObject({ applyBlockedReason: null, application: null });
    expect(byName['Strict Co'].applyBlockedReason).toMatch(/CGPA of at least 9\.5/);

    await apply(student, open._id);
    const after = Object.fromEntries((await student.api.get('/api/campus-drives')).body.map((d) => [d.company, d]));
    expect(after['Open Co']).toMatchObject({ application: 'applied', applyBlockedReason: null });
    expect(strict.status).toBe('published');
  });
});

describe('withdrawing', () => {
  test('12. withdrawing removes the student from the office\'s list and puts the stage back', async () => {
    const campus = await makeCampusDrive();
    const a = await studentWithProfile({ fullName: 'Applicant A' });
    const b = await studentWithProfile({ fullName: 'Applicant B', usn: '1RV23IS002' });
    await apply(a, campus._id);
    await apply(b, campus._id);
    const base = `/api/admin/campus-drives/${campus._id}`;
    expect((await admin.api.get(`${base}/applicants`)).body.map((x) => x.fullName)).toEqual(['Applicant A', 'Applicant B']);
    expect((await admin.api.get(`${base}/stats`)).body.applications).toBe(2);

    const res = await a.api.post(`/api/campus-drives/${campus._id}/withdraw`);
    expect(res.status).toBe(200);
    expect(res.body.application.status).toBe('withdrawn');

    expect((await admin.api.get(`${base}/applicants`)).body.map((x) => x.fullName)).toEqual(['Applicant B']);
    expect((await admin.api.get(`${base}/stats`)).body.applications).toBe(1);
    expect((await admin.api.get('/api/admin/overview')).body.applications).toBe(1);
    expect((await a.api.get('/api/drives')).body[0].stage).toBe('interested'); // still tracked, no longer applied
    expect((await a.api.get('/api/campus-drives')).body[0].application).toBe('withdrawn');
  });

  test('13. withdrawing is refused when the student has not applied, or when the deadline has passed', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();
    expect((await student.api.post(`/api/campus-drives/${campus._id}/withdraw`)).status).toBe(404);

    await apply(student, campus._id);
    // Move the deadline into the past (what the office could do by editing, or simply time passing).
    await CampusDrive.updateOne({ _id: campus._id }, { applyDeadline: plainDate(-3) });
    const res = await student.api.post(`/api/campus-drives/${campus._id}/withdraw`);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/deadline has passed/);
    expect((await Application.findOne({ campusDrive: campus._id })).status).toBe('applied');
  });

  test('14. after withdrawing, the student can apply again with a fresh copy of their profile', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile({ phone: '9000000001' });
    await apply(student, campus._id);
    await student.api.post(`/api/campus-drives/${campus._id}/withdraw`);
    await student.api.put('/api/profile').send(profileBody({ phone: '9000000002' }));

    expect((await apply(student, campus._id)).status).toBe(201);
    expect(await Application.countDocuments()).toBe(1); // the same row, not a second one
    const applicants = (await admin.api.get(`/api/admin/campus-drives/${campus._id}/applicants`)).body;
    expect(applicants).toHaveLength(1);
    expect(applicants[0].phone).toBe('9000000002');
  });
});

describe('what the office can see', () => {
  test('15. the applicants list holds only the snapshot the student shared, and it does not follow later profile edits', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile({}, 'asha@test.com');
    const mine = (await student.api.post(`/api/campus-drives/${campus._id}/track`)).body;
    await student.api.put(`/api/drives/${mine._id}`).send({ notes: 'private note about this drive' });
    await apply(student, campus._id);
    await student.api.post('/api/problems').send({ title: 'Secret Problem', topic: 'arrays', level: 'easy' });
    await student.api.put('/api/profile').send(profileBody({ fullName: 'Changed Name', cgpa: 3 })); // after applying

    const res = await admin.api.get(`/api/admin/campus-drives/${campus._id}/applicants`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(Object.keys(res.body[0]).sort()).toEqual(['appliedAt', 'branch', 'cgpa', 'email', 'fullName', 'phone', 'tenthPercent', 'twelfthPercent', 'usn']);
    expect(res.body[0]).toMatchObject({ fullName: 'Asha Rao', usn: '1RV23IS001', email: 'asha@test.com', cgpa: 8.5 }); // as it was when applying

    const text = JSON.stringify(res.body);
    for (const secret of [student.user._id, 'private note', 'Secret Problem', 'Changed Name', 'interested', 'applied"']) {
      expect(text).not.toContain(secret);
    }
  });

  test('16. a student who only tracks (did not apply) is not on the office\'s list, and a profile alone shares nothing', async () => {
    const campus = await makeCampusDrive();
    const tracker = await studentWithProfile();
    await tracker.api.post(`/api/campus-drives/${campus._id}/track`);
    expect((await admin.api.get(`/api/admin/campus-drives/${campus._id}/applicants`)).body).toEqual([]);
    expect((await admin.api.get(`/api/admin/campus-drives/${campus._id}/stats`)).body).toMatchObject({ studentsTracking: 1, applications: 0 });
  });

  test('17. a student token cannot reach the office routes, and the office token cannot reach the student ones', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();
    await apply(student, campus._id);

    expect((await student.api.get(`/api/admin/campus-drives/${campus._id}/applicants`)).status).toBe(401);
    expect((await admin.api.get('/api/profile')).status).toBe(401);
    expect((await admin.api.put('/api/profile').send(profileBody())).status).toBe(401);
    expect((await admin.api.post(`/api/campus-drives/${campus._id}/apply`)).status).toBe(401);
    expect((await admin.api.post(`/api/campus-drives/${campus._id}/withdraw`)).status).toBe(401);
    // and there is no admin route that reads a profile
    for (const path of ['/api/admin/profiles', '/api/admin/applications', `/api/admin/campus-drives/${campus._id}/profiles`]) {
      expect((await admin.api.get(path)).status).toBe(404);
    }
  });
});

// Applying writes to two collections: the application (what the office sees) and the student's own drive
// (its stage). They are saved in one transaction, so they can never disagree.
describe('applying and withdrawing are all or nothing', () => {
  const crash = () => {
    throw new Error('the connection was lost');
  };

  test('18. when the drive cannot be saved, the application is not saved either', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();

    const spy = jest.spyOn(Drive, 'findOneAndUpdate').mockImplementationOnce(crash);
    try {
      expect((await apply(student, campus._id)).status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(await Application.countDocuments()).toBe(0);
    expect((await apply(student, campus._id)).status).toBe(201); // trying again just works
  });

  test('19. when the drive cannot be saved, a withdrawal does not happen either', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();
    await apply(student, campus._id);

    const spy = jest.spyOn(Drive, 'updateOne').mockImplementationOnce(crash);
    try {
      expect((await student.api.post(`/api/campus-drives/${campus._id}/withdraw`)).status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect((await Application.findOne()).status).toBe('applied');
    expect((await Drive.findOne()).stage).toBe('applied');
  });

  test('20. pressing "apply" several times at once sends one application', async () => {
    const campus = await makeCampusDrive();
    const student = await studentWithProfile();
    const results = await Promise.all(Array.from({ length: 5 }, () => apply(student, campus._id)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    for (const refused of results.filter((r) => r.status === 409)) {
      expect(refused.body.error.message).toBe('You have already applied to this drive');
    }
    expect(await Application.countDocuments()).toBe(1);
    expect(await Drive.countDocuments()).toBe(1);
  });
});
