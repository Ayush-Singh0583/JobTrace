// Rules that keep the data clean: one list of branches, one account per USN, "Google" = "google", a limit
// per account, and indexes for the lists that search across all students.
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
const Problem = require('../src/models/Problem');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');
const Profile = require('../src/models/Profile');
const syncIndexes = require('../src/config/syncIndexes');
const { MAX_DRIVES_PER_USER, MAX_PROBLEMS_PER_USER } = require('../src/config/constants');

const MODELS = [User, Admin, Drive, Problem, CampusDrive, Application, Profile];

const profileBody = (overrides) => ({
  fullName: 'Asha Rao',
  usn: '1RV23IS001',
  branch: 'ISE',
  phone: '9876543210',
  cgpa: 8.5,
  tenthPercent: 92.4,
  twelfthPercent: 88,
  ...overrides,
});
const driveBody = (overrides) => ({ company: 'Google', role: 'SDE Intern', applyDeadline: plainDate(10), ...overrides });

const saveProfile = (person, overrides) => person.api.put('/api/profile').send(profileBody(overrides));
const addDrive = (person, overrides) => person.api.post('/api/drives').send(driveBody(overrides));

async function publishedCampusDrive(admin) {
  const { body } = await admin.api.post('/api/admin/campus-drives').send(driveBody({ company: 'Northwind' }));
  await admin.api.post(`/api/admin/campus-drives/${body._id}/publish`);
  return body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all(MODELS.map((model) => model.init()));
});

afterEach(async () => {
  await Promise.all(MODELS.map((model) => model.deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('branches', () => {
  test('1. a profile has a branch from the list, saved in capitals', async () => {
    const student = await loginAs(app);
    expect((await saveProfile(student, { branch: ' ise ' })).body.profile.branch).toBe('ISE');

    const bad = await saveProfile(student, { branch: 'Info Sci' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.branch).toMatch(/^Branch must be one of: CSE, ISE, /);
  });

  test('2. the office picks from the same list', async () => {
    const admin = await loginAsAdmin(app);
    const create = (branches) => admin.api.post('/api/admin/campus-drives').send(driveBody({ eligibility: { branches } }));

    expect((await create(['ise', ' CSE ', 'ISE', ''])).body.eligibility.branches).toEqual(['ISE', 'CSE']);
    const bad = await create(['ISE', 'Info Sci']);
    expect(bad.status).toBe(400);
    expect(bad.body.error.details['eligibility.branches']).toMatch(/^Branches must be from this list: CSE, ISE, /);
  });
});

describe('one account per USN', () => {
  test('3. a USN that another account saved is refused, whatever the capitals; saving your own again is fine', async () => {
    const [a, b] = [await loginAs(app), await loginAs(app)];
    expect((await saveProfile(a)).status).toBe(200);

    const second = await saveProfile(b, { usn: '1rv23is001' });
    expect(second.status).toBe(409);
    expect(second.body.error.details).toEqual({ usn: 'This USN is already used by another account' });
    expect((await saveProfile(a, { cgpa: 9 })).status).toBe(200);
  });

  test('4. two accounts saving the same USN at the same moment: only one gets it', async () => {
    const [a, b] = [await loginAs(app), await loginAs(app)];
    const results = await Promise.all([saveProfile(a), saveProfile(b)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('the same company with other capitals', () => {
  test('5. "google" counts as "Google" for one student, when adding and when renaming', async () => {
    const [a, b] = [await loginAs(app), await loginAs(app)];
    expect((await addDrive(a)).status).toBe(201);

    const again = await addDrive(a, { company: 'google', role: 'sde intern' });
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/already exists/);

    const other = await addDrive(a, { company: 'Meta' });
    expect((await a.api.put(`/api/drives/${other.body._id}`).send({ company: 'GOOGLE' })).status).toBe(409);
    expect((await addDrive(b, { company: 'google' })).status).toBe(201); // someone else's list
  });
});

describe('limits per account', () => {
  test('6. an account keeps at most 300 drives: adding, tracking and applying all stop there', async () => {
    const [admin, student, other] = [await loginAsAdmin(app), await loginAs(app), await loginAs(app)];
    const campus = await publishedCampusDrive(admin);
    await saveProfile(student);
    await Drive.insertMany(
      Array.from({ length: MAX_DRIVES_PER_USER - 1 }, (_, i) => ({ ...driveBody({ company: `Company ${i}` }), user: student.user._id }))
    );
    const last = await addDrive(student);
    expect(last.status).toBe(201); // number 300

    const tooMany = await addDrive(student, { company: 'One Too Many' });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.message).toMatch(/at most 300 drives/);
    expect((await student.api.post(`/api/campus-drives/${campus._id}/track`)).status).toBe(400);
    expect((await student.api.post(`/api/campus-drives/${campus._id}/apply`)).status).toBe(400);
    expect(await Application.countDocuments()).toBe(0);
    expect((await addDrive(other)).status).toBe(201);

    // A drive that is already in the list can still be applied to.
    await student.api.delete(`/api/drives/${last.body._id}`);
    expect((await student.api.post(`/api/campus-drives/${campus._id}/track`)).status).toBe(201);
    expect((await student.api.post(`/api/campus-drives/${campus._id}/apply`)).status).toBe(201);
  });

  test('7. an account keeps at most 3000 problems, and an import that goes over it adds nothing', async () => {
    const student = await loginAs(app);
    const problem = (title) => ({ title, topic: 'arrays', level: 'easy', status: 'todo' });
    await Problem.insertMany(
      Array.from({ length: MAX_PROBLEMS_PER_USER - 1 }, (_, i) => ({ ...problem(`Problem ${i}`), user: student.user._id }))
    );

    const sheet = await student.api.post('/api/problems/import').send({ rows: [problem('New one'), problem('New two')] });
    expect(sheet.status).toBe(400);
    expect(sheet.body.error.message).toMatch(/at most 3000 problems/);
    expect(await Problem.countDocuments()).toBe(MAX_PROBLEMS_PER_USER - 1);

    expect((await student.api.post('/api/problems').send(problem('The last one'))).status).toBe(201);
    expect((await student.api.post('/api/problems').send(problem('One too many'))).status).toBe(400);
    // Rows that are already there need no room.
    const same = await student.api.post('/api/problems/import').send({ rows: [problem('the last one')] });
    expect(same.body).toMatchObject({ added: 0, skipped: 1 });
  });
});

describe('indexes', () => {
  const indexNames = async (model) => (await model.collection.indexes()).map((index) => index.name);

  test('8. searching across all students uses an index, and does not read every document', async () => {
    const id = new mongoose.Types.ObjectId();
    const searches = [
      Application.find({ campusDrive: id, status: 'applied' }),
      Drive.find({ campusDrive: id }),
      Problem.find({ 'source.setId': id }),
    ];
    for (const search of searches) {
      const { queryPlanner } = await search.explain('queryPlanner');
      expect(JSON.stringify(queryPlanner.winningPlan)).toContain('IXSCAN');
    }
  });

  test('9. at the start of the server, indexes from older versions are replaced', async () => {
    await Drive.collection.createIndex({ company: 1, role: 1 }, { unique: true }); // the first version: one list for everyone
    await Drive.collection.createIndex({ user: 1, company: 1, role: 1 }, { unique: true }); // later: "Google" and "google" differ
    await syncIndexes();
    const names = await indexNames(Drive);
    expect(names).toContain('one_drive_per_company_and_role');
    expect(names).not.toContain('company_1_role_1');
    expect(names).not.toContain('user_1_company_1_role_1');
  });

  test('10. old data that breaks a new rule is reported, but does not stop the server', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await Profile.collection.dropIndex('usn_1');
      const ids = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
      await Profile.collection.insertMany(ids.map((user) => ({ ...profileBody(), user })));
      await syncIndexes();
      expect(warn.mock.calls.flat().join(' ')).toMatch(/profiles.*usn_1/s);
      expect(await indexNames(Profile)).not.toContain('usn_1');

      await Profile.deleteOne({ user: ids[1] });
      await syncIndexes(); // the next start, after the data was fixed
      expect(await indexNames(Profile)).toContain('usn_1');
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });
});
