const request = require('supertest');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const Drive = require('../src/models/Drive');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');

// Several tests make many requests to a remote test database, so give each one more than 5 seconds.
jest.setTimeout(30000);

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n) => new Date(Date.now() + n * DAY).toISOString();

let admin;

function campusBody(overrides = {}) {
  return {
    company: 'Northwind',
    role: 'Software Engineer',
    ctcLPA: 6,
    applyDeadline: daysFromNow(10),
    ...overrides,
  };
}

// Creates a campus drive through the admin API; with publish = true it is also published.
async function makeCampusDrive(overrides, { publish = true } = {}) {
  const created = await admin.api.post('/api/admin/campus-drives').send(campusBody(overrides));
  expect(created.status).toBe(201);
  if (publish) {
    const published = await admin.api.post(`/api/admin/campus-drives/${created.body._id}/publish`);
    expect(published.status).toBe(200);
    return published.body;
  }
  return created.body;
}

// A student tracks a campus drive; returns the student's own drive.
async function track(student, campusId) {
  const res = await student.api.post(`/api/campus-drives/${campusId}/track`);
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([Drive.init(), CampusDrive.init(), Application.init()]); // builds the unique indexes
});

beforeEach(async () => {
  admin = await loginAsAdmin(app);
});

afterEach(async () => {
  await Promise.all([User.deleteMany({}), Admin.deleteMany({}), Drive.deleteMany({}), CampusDrive.deleteMany({}), Application.deleteMany({})]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('the placement office: making and running a campus drive', () => {
  test('1. a new campus drive is a draft, and the same rules as a student drive apply', async () => {
    const res = await admin.api.post('/api/admin/campus-drives').send(
      campusBody({ eligibility: { branches: [' ISE ', 'cse', 'ISE', ''], minCgpa: 7.5 }, description: 'Online test, then 2 interviews' })
    );
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('draft');
    expect(res.body.isArchived).toBe(false);
    expect(res.body.eligibility).toMatchObject({ branches: ['ISE', 'CSE'], minCgpa: 7.5 }); // trimmed, in capitals, no repeats, no empty names

    const bad = await admin.api.post('/api/admin/campus-drives').send({
      company: 'A',
      role: '',
      ctcLPA: 101,
      stipendPerMonth: -1,
      link: 'ftp://x',
      description: 'x'.repeat(2001),
      eligibility: { minCgpa: 11 },
    });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.details).sort()).toEqual(
      ['applyDeadline', 'company', 'ctcLPA', 'description', 'eligibility.minCgpa', 'link', 'role', 'stipendPerMonth']
    );
  });

  test('2. only the office fields can be sent: status, publish date and archive flag are ignored', async () => {
    const res = await admin.api.post('/api/admin/campus-drives').send(campusBody({ status: 'published', isArchived: true, publishedAt: daysFromNow(-3) }));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('draft');
    expect(res.body.isArchived).toBe(false);
    expect(res.body.publishedAt).toBeUndefined();
  });

  test('3. publish, close, cancel and archive follow the allowed order', async () => {
    const draft = await makeCampusDrive({}, { publish: false });
    const base = `/api/admin/campus-drives/${draft._id}`;

    expect((await admin.api.post(`${base}/close`)).status).toBe(409); // a draft cannot be closed
    expect((await admin.api.post(`${base}/archive`)).status).toBe(409);
    const published = await admin.api.post(`${base}/publish`);
    expect(published.body.status).toBe('published');
    expect(published.body.publishedAt).toBeDefined();
    expect((await admin.api.post(`${base}/publish`)).status).toBe(409); // already published
    expect((await admin.api.post(`${base}/archive`)).status).toBe(409); // still open: close or cancel first

    expect((await admin.api.post(`${base}/close`)).body.status).toBe('closed');
    expect((await admin.api.post(`${base}/cancel`)).status).toBe(409); // closed is final
    expect((await admin.api.put(base).send({ role: 'Changed' })).status).toBe(409); // and cannot be edited

    expect((await admin.api.post(`${base}/archive`)).body.isArchived).toBe(true);
  });

  test('4. only a draft can be deleted; a published drive is closed or cancelled and archived instead', async () => {
    const draft = await makeCampusDrive({}, { publish: false });
    expect((await admin.api.delete(`/api/admin/campus-drives/${draft._id}`)).status).toBe(204);
    expect((await admin.api.get(`/api/admin/campus-drives/${draft._id}`)).status).toBe(404);

    const live = await makeCampusDrive({ company: 'Globex' });
    const refused = await admin.api.delete(`/api/admin/campus-drives/${live._id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toMatch(/Only a draft/);
    expect(await CampusDrive.countDocuments({ _id: live._id })).toBe(1);
  });

  test('5. the list hides archived drives unless asked, and shows how many students track each', async () => {
    const open = await makeCampusDrive({ company: 'Open Co' });
    const done = await makeCampusDrive({ company: 'Done Co' });
    await admin.api.post(`/api/admin/campus-drives/${done._id}/cancel`);
    await admin.api.post(`/api/admin/campus-drives/${done._id}/archive`);
    const student = await loginAs(app);
    await track(student, open._id);

    const normal = await admin.api.get('/api/admin/campus-drives');
    expect(normal.body.map((d) => d.company)).toEqual(['Open Co']);
    expect(normal.body[0].studentsTracking).toBe(1);
    const archived = await admin.api.get('/api/admin/campus-drives?archived=true');
    expect(archived.body.map((d) => d.company)).toEqual(['Done Co']);
  });

  test('6. the overview has totals only: students, published drives, problem sets, applications', async () => {
    await loginAs(app);
    await loginAs(app);
    await makeCampusDrive({ company: 'One' });
    await makeCampusDrive({ company: 'Two' }, { publish: false });
    const res = await admin.api.get('/api/admin/overview');
    expect(res.body).toEqual({ students: 2, publishedDrives: 1, problemSets: 0, applications: 0 });
  });
});

describe('students: seeing and tracking campus drives', () => {
  test('7. students see published drives only, newest first, with the 8 LPA flag and whether they track it', async () => {
    const older = await makeCampusDrive({ company: 'Older Co' });
    await makeCampusDrive({ company: 'Hidden Draft' }, { publish: false });
    await new Promise((r) => setTimeout(r, 15)); // so the publish times differ
    const newer = await makeCampusDrive({ company: 'Newer Co', ctcLPA: 9 });
    const archived = await makeCampusDrive({ company: 'Archived Co' });
    await admin.api.post(`/api/admin/campus-drives/${archived._id}/close`);
    await admin.api.post(`/api/admin/campus-drives/${archived._id}/archive`);

    const student = await loginAs(app);
    await track(student, older._id);

    const res = await student.api.get('/api/campus-drives');
    expect(res.status).toBe(200);
    expect(res.body.map((d) => d.company)).toEqual(['Newer Co', 'Older Co']);
    expect(res.body[0]).toMatchObject({ ctcLPA: 9, isAboveCap: true, tracked: null });
    expect(res.body[1].isAboveCap).toBe(false);
    expect(typeof res.body[1].tracked).toBe('string');
    expect(newer.status).toBe('published');
  });

  test('8. Track makes the student\'s own drive: source campus, stage interested, official fields from the office', async () => {
    const campus = await makeCampusDrive({ ctcLPA: 9, stipendPerMonth: 20000, hasCodingTest: true, testDate: daysFromNow(12), link: 'https://example.com/apply' });
    const student = await loginAs(app);
    const mine = await track(student, campus._id);

    expect(mine).toMatchObject({
      source: 'campus',
      stage: 'interested',
      company: 'Northwind',
      role: 'Software Engineer',
      ctcLPA: 9,
      stipendPerMonth: 20000,
      hasCodingTest: true,
      isAboveCap: true,
      campusStatus: 'published',
      campusDrive: campus._id,
      officeUpdated: false,
    });
    // What is stored for the student is only their own part.
    const stored = await Drive.findById(mine._id).lean();
    expect(stored.company).toBeUndefined();
    expect(stored.ctcLPA).toBeUndefined();
    expect(String(stored.campusDrive)).toBe(campus._id);

    const list = await student.api.get('/api/drives');
    expect(list.body).toHaveLength(1);
    expect(list.body[0].company).toBe('Northwind');
  });

  test('9. tracking twice does not make a second drive', async () => {
    const campus = await makeCampusDrive();
    const student = await loginAs(app);
    await track(student, campus._id);
    const again = await student.api.post(`/api/campus-drives/${campus._id}/track`);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/already tracking/);
    expect(await Drive.countDocuments({ campusDrive: campus._id })).toBe(1);

    // Two quick clicks at the same moment: the unique index is the backstop.
    const other = await loginAs(app);
    const results = await Promise.all([other.api.post(`/api/campus-drives/${campus._id}/track`), other.api.post(`/api/campus-drives/${campus._id}/track`)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Drive.countDocuments({ campusDrive: campus._id })).toBe(2); // one per student
  });

  test('10. one student can track several campus drives, and many students can track one', async () => {
    const a = await makeCampusDrive({ company: 'Alpha' });
    const b = await makeCampusDrive({ company: 'Beta' });
    const s1 = await loginAs(app);
    const s2 = await loginAs(app);
    await track(s1, a._id);
    await track(s1, b._id); // two campus drives for one student: they have no company of their own, and must not clash
    await track(s2, a._id);
    expect((await s1.api.get('/api/drives')).body).toHaveLength(2);
    expect((await s2.api.get('/api/drives')).body).toHaveLength(1);
  });

  test('11. a draft, an unknown id and an archived drive cannot be tracked; a closed one answers 409', async () => {
    const draft = await makeCampusDrive({}, { publish: false });
    const closed = await makeCampusDrive({ company: 'Closed Co' });
    await admin.api.post(`/api/admin/campus-drives/${closed._id}/close`);
    const student = await loginAs(app);

    expect((await student.api.post(`/api/campus-drives/${draft._id}/track`)).status).toBe(404);
    expect((await student.api.post(`/api/campus-drives/${new mongoose.Types.ObjectId()}/track`)).status).toBe(404);
    expect((await student.api.post('/api/campus-drives/not-an-id/track')).status).toBe(400);
    const res = await student.api.post(`/api/campus-drives/${closed._id}/track`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/closed/);

    await admin.api.post(`/api/admin/campus-drives/${closed._id}/archive`);
    expect((await student.api.post(`/api/campus-drives/${closed._id}/track`)).status).toBe(404);
  });

  test('12. a student cannot change the official fields of a campus drive, only stage and notes', async () => {
    const campus = await makeCampusDrive();
    const student = await loginAs(app);
    const mine = await track(student, campus._id);

    const res = await student.api.put(`/api/drives/${mine._id}`).send({
      company: 'Hacked Co',
      role: 'CEO',
      ctcLPA: 99,
      applyDeadline: daysFromNow(400),
      source: 'offcampus',
      campusDrive: new mongoose.Types.ObjectId().toString(),
      stage: 'applied',
      notes: 'my own note',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ company: 'Northwind', role: 'Software Engineer', ctcLPA: 6, source: 'campus', stage: 'applied', notes: 'my own note' });
    expect(res.body.campusDrive).toBe(campus._id);

    const stored = await Drive.findById(mine._id).lean();
    expect(stored.company).toBeUndefined();
    expect(stored.source).toBe('campus');
    expect(String(stored.campusDrive)).toBe(campus._id);
    expect(await CampusDrive.findById(campus._id).lean()).toMatchObject({ company: 'Northwind', ctcLPA: 6 });

    const stage = await student.api.patch(`/api/drives/${mine._id}/stage`).send({ stage: 'test' });
    expect(stage.body).toMatchObject({ stage: 'test', company: 'Northwind' });
  });

  test('13. office changes reach every tracker, with "updated by the office" shown', async () => {
    const campus = await makeCampusDrive({ ctcLPA: 6 });
    const s1 = await loginAs(app);
    const s2 = await loginAs(app);
    const d1 = await track(s1, campus._id);
    const d2 = await track(s2, campus._id);
    expect(d1.officeUpdated).toBe(false);

    await new Promise((r) => setTimeout(r, 15));
    const newDeadline = daysFromNow(20);
    const edit = await admin.api.put(`/api/admin/campus-drives/${campus._id}`).send({ ctcLPA: 12, applyDeadline: newDeadline, testDate: '' });
    expect(edit.status).toBe(200);

    for (const [student, drive] of [[s1, d1], [s2, d2]]) {
      const res = await student.api.get(`/api/drives/${drive._id}`);
      expect(res.body).toMatchObject({ ctcLPA: 12, isAboveCap: true, officeUpdated: true, campusStatus: 'published' });
      expect(new Date(res.body.applyDeadline).toISOString()).toBe(newDeadline);
    }
  });

  test('14. closing or cancelling shows on the trackers\' drives; they keep their entry', async () => {
    const campus = await makeCampusDrive();
    const student = await loginAs(app);
    const mine = await track(student, campus._id);

    await admin.api.post(`/api/admin/campus-drives/${campus._id}/close`);
    expect((await student.api.get(`/api/drives/${mine._id}`)).body).toMatchObject({ campusStatus: 'closed', officeUpdated: true });
    expect((await student.api.get('/api/campus-drives')).body).toEqual([]); // no longer listed

    const second = await makeCampusDrive({ company: 'Second Co' });
    const secondMine = await track(student, second._id);
    await admin.api.post(`/api/admin/campus-drives/${second._id}/cancel`);
    expect((await student.api.get(`/api/drives/${secondMine._id}`)).body.campusStatus).toBe('cancelled');
    expect((await student.api.get('/api/drives')).body).toHaveLength(2);
  });

  test('15. untracking deletes only the student\'s own entry', async () => {
    const campus = await makeCampusDrive();
    const s1 = await loginAs(app);
    const s2 = await loginAs(app);
    const d1 = await track(s1, campus._id);
    await track(s2, campus._id);

    expect((await s1.api.delete(`/api/drives/${d1._id}`)).status).toBe(204);
    expect(await CampusDrive.countDocuments({ _id: campus._id })).toBe(1);
    expect(await Drive.countDocuments({ campusDrive: campus._id })).toBe(1);
    expect((await s2.api.get('/api/drives')).body).toHaveLength(1);
    // and the student can track it again
    await track(s1, campus._id);
  });

  test('16. a student cannot read or change another student\'s tracked drive', async () => {
    const campus = await makeCampusDrive();
    const s1 = await loginAs(app);
    const s2 = await loginAs(app);
    const d1 = await track(s1, campus._id);
    expect((await s2.api.get(`/api/drives/${d1._id}`)).status).toBe(404);
    expect((await s2.api.put(`/api/drives/${d1._id}`).send({ notes: 'x' })).status).toBe(404);
    expect((await s2.api.delete(`/api/drives/${d1._id}`)).status).toBe(404);
  });

  test('17. the upcoming list and the prep panel work for campus drives too', async () => {
    const soon = await makeCampusDrive({ company: 'Soon Co', applyDeadline: daysFromNow(3), hasCodingTest: true, testDate: daysFromNow(6) });
    const cancelled = await makeCampusDrive({ company: 'Cancelled Co', applyDeadline: daysFromNow(2) });
    const student = await loginAs(app);
    const mine = await track(student, soon._id);
    await track(student, cancelled._id);
    await admin.api.post(`/api/admin/campus-drives/${cancelled._id}/cancel`);

    const upcoming = await student.api.get('/api/drives/upcoming?days=7');
    expect(upcoming.body.map((d) => d.company)).toEqual(['Soon Co']);

    const prep = await student.api.get(`/api/drives/${mine._id}/prep`);
    expect(prep.status).toBe(200);
    expect(prep.body.daysToTest).toBeGreaterThanOrEqual(5);
    expect(prep.body.daysToTest).toBeLessThanOrEqual(6);
  });
});

describe('off-campus drives', () => {
  test('18. a student\'s own drive is off-campus, and cannot be made to look like a campus drive', async () => {
    const student = await loginAs(app);
    const campus = await makeCampusDrive();
    const res = await student.api.post('/api/drives').send({
      company: 'Acme',
      role: 'Intern',
      applyDeadline: daysFromNow(5),
      source: 'campus',
      campusDrive: campus._id,
    });
    expect(res.status).toBe(201);
    expect(res.body.source).toBe('offcampus');
    expect(res.body.campusDrive).toBeUndefined();

    // Still fully editable, and company and role are still required.
    const edit = await student.api.put(`/api/drives/${res.body._id}`).send({ company: 'Acme 2', ctcLPA: 5, source: 'campus' });
    expect(edit.body).toMatchObject({ company: 'Acme 2', ctcLPA: 5, source: 'offcampus' });
    expect((await student.api.put(`/api/drives/${res.body._id}`).send({ company: '' })).status).toBe(400);
    expect((await student.api.post('/api/drives').send({ applyDeadline: daysFromNow(5) })).status).toBe(400);
  });

  test('18b. a MongoDB command in the body does nothing: no drive in another list, no peek at a draft', async () => {
    const student = await loginAs(app);
    const other = await loginAs(app);
    const draft = await CampusDrive.create({ company: 'Secret Draft', role: 'Intern', applyDeadline: daysFromNow(9) });
    const own = { company: 'Acme', role: 'Intern', applyDeadline: daysFromNow(5) };
    const drive = (await student.api.post('/api/drives').send(own)).body;

    await student.api.put(`/api/drives/${drive._id}`).send({ $set: { user: other.user._id } });
    expect((await other.api.get('/api/drives')).body).toEqual([]);

    await student.api.put(`/api/drives/${drive._id}`).send({ $set: { source: 'campus', campusDrive: draft._id } });
    expect((await student.api.get(`/api/drives/${drive._id}`)).body).toMatchObject({ company: 'Acme', source: 'offcampus' });
  });

  test('18c. a request without a body never crashes the server', async () => {
    const student = await loginAs(app);
    const campus = await makeCampusDrive();
    const mine = await track(student, campus._id);
    expect((await student.api.put(`/api/drives/${mine._id}`)).status).toBe(200); // nothing to change
    expect((await student.api.post('/api/drives')).status).toBe(400);
    expect((await student.api.put('/api/profile')).status).toBe(400);
    expect((await admin.api.post('/api/admin/campus-drives')).status).toBe(400);
  });

  test('19. the Drives list shows both kinds and filters by source; old drives without a source count as off-campus', async () => {
    const student = await loginAs(app);
    const campus = await makeCampusDrive({ company: 'Campus Co', applyDeadline: daysFromNow(4) });
    await track(student, campus._id);
    await student.api.post('/api/drives').send({ company: 'Own Co', role: 'Intern', applyDeadline: daysFromNow(2) });
    // A drive saved before the source field existed: written straight to the database.
    await Drive.collection.insertOne({ user: new mongoose.Types.ObjectId(student.user._id), company: 'Old Co', role: 'Intern', stage: 'interested', applyDeadline: new Date(Date.now() + 9 * DAY) });

    const all = await student.api.get('/api/drives');
    expect(all.body.map((d) => [d.company, d.source])).toEqual([['Own Co', 'offcampus'], ['Campus Co', 'campus'], ['Old Co', 'offcampus']]);
    expect((await student.api.get('/api/drives?source=campus')).body.map((d) => d.company)).toEqual(['Campus Co']);
    expect((await student.api.get('/api/drives?source=offcampus')).body.map((d) => d.company)).toEqual(['Own Co', 'Old Co']);
    expect((await student.api.get('/api/drives?source=other')).status).toBe(400);
    expect((await student.api.get('/api/drives?source=campus&stage=applied')).body).toEqual([]);
  });

  test('20. the same company and role can be both an own drive and a tracked campus drive', async () => {
    const campus = await makeCampusDrive({ company: 'Acme', role: 'Intern' });
    const student = await loginAs(app);
    expect((await student.api.post('/api/drives').send({ company: 'Acme', role: 'Intern', applyDeadline: daysFromNow(3) })).status).toBe(201);
    await track(student, campus._id);
    // ...but two own drives with the same company and role still clash.
    expect((await student.api.post('/api/drives').send({ company: 'Acme', role: 'Intern', applyDeadline: daysFromNow(3) })).status).toBe(409);
  });
});

describe('privacy: what the office can see', () => {
  test('21. the stats are counts only: no student id, name, email or notes', async () => {
    const campus = await makeCampusDrive();
    const s1 = await loginAs(app, 'first.student@test.com');
    const s2 = await loginAs(app, 'second.student@test.com');
    const s3 = await loginAs(app);
    const d1 = await track(s1, campus._id);
    await track(s2, campus._id);
    await track(s3, campus._id);
    await s1.api.put(`/api/drives/${d1._id}`).send({ stage: 'applied', notes: 'my private secret note' });
    await s2.api.patch(`/api/drives/${(await s2.api.get('/api/drives')).body[0]._id}/stage`).send({ stage: 'test' });
    await Application.create({
      user: new mongoose.Types.ObjectId(),
      campusDrive: campus._id,
      profileSnapshot: { fullName: 'Someone', usn: '1AB23IS001' },
    });

    const res = await admin.api.get(`/api/admin/campus-drives/${campus._id}/stats`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      studentsTracking: 3,
      byStage: { interested: 1, applied: 1, test: 1, interview: 0, offer: 0, rejected: 0 },
      applications: 1,
    });
    const text = JSON.stringify(res.body);
    for (const secret of [s1.user._id, s2.user._id, s1.user.email, 'first.student', 'Test User', 'private secret', 'Someone', '1AB23IS001']) {
      expect(text).not.toContain(secret);
    }

    // And everything else the office can read about a drive holds no student data either.
    const detail = JSON.stringify((await admin.api.get(`/api/admin/campus-drives/${campus._id}`)).body) +
      JSON.stringify((await admin.api.get('/api/admin/campus-drives')).body) +
      JSON.stringify((await admin.api.get('/api/admin/overview')).body);
    for (const secret of [s1.user._id, s1.user.email, 'private secret']) {
      expect(detail).not.toContain(secret);
    }
  });

  test('22. there is no admin route that lists students\' drives, and the two kinds of token never cross over', async () => {
    const student = await loginAs(app);
    const campus = await makeCampusDrive();
    await track(student, campus._id);

    for (const path of ['/api/admin/drives', '/api/admin/students', '/api/admin/users', `/api/admin/campus-drives/${campus._id}/students`, `/api/admin/campus-drives/${campus._id}/trackers`]) {
      expect((await admin.api.get(path)).status).toBe(404);
    }
    // a student token on the office routes, an office token on the student routes
    expect((await student.api.get('/api/admin/campus-drives')).status).toBe(401);
    expect((await student.api.post(`/api/admin/campus-drives/${campus._id}/close`)).status).toBe(401);
    expect((await admin.api.get('/api/campus-drives')).status).toBe(401);
    expect((await admin.api.post(`/api/campus-drives/${campus._id}/track`)).status).toBe(401);
    expect((await request(app).get('/api/campus-drives')).status).toBe(401);
    expect((await CampusDrive.findById(campus._id)).status).toBe('published');
  });
});
