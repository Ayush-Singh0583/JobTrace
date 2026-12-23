// The 8 LPA question. The page asks "are you sure?" before a drive at or above the cap moves to "applied".
// The server checks the answer too, so no other way in can skip the question.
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

const MODELS = [User, Admin, Drive, CampusDrive, Application, Profile];
const YES = { confirmAboveCap: true };

let student;

const newDrive = (overrides) => ({ company: 'Orbit', role: 'Engineer', ctcLPA: 9, applyDeadline: plainDate(10), ...overrides });
const addDrive = (overrides) => student.api.post('/api/drives').send(newDrive(overrides));
const setStage = (id, stage, extra) => student.api.patch(`/api/drives/${id}/stage`).send({ stage, ...extra });
const edit = (id, body) => student.api.put(`/api/drives/${id}`).send(body);

// The answer when the question was skipped.
function expectQuestion(res) {
  expect(res.status).toBe(409);
  expect(res.body.error.details.confirmAboveCap).toMatch(/8 LPA/);
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all(MODELS.map((model) => model.init()));
});

beforeEach(async () => {
  student = await loginAs(app);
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

describe('a student\'s own drive', () => {
  test('1. moving it to "applied" needs confirmAboveCap: true, and nothing changes without it', async () => {
    const { body: drive } = await addDrive({ ctcLPA: 8 });
    expectQuestion(await setStage(drive._id, 'applied'));
    expectQuestion(await setStage(drive._id, 'applied', { confirmAboveCap: 'true' })); // only a real true counts
    expect((await student.api.get(`/api/drives/${drive._id}`)).body.stage).toBe('interested');

    const moved = await setStage(drive._id, 'applied', YES);
    expect(moved.status).toBe(200);
    expect(moved.body.stage).toBe('applied');
    expect(moved.body.confirmAboveCap).toBeUndefined(); // an answer, not a field of the drive
  });

  test('2. there is no question below the cap, without a CTC, for another stage, or when it is already applied', async () => {
    const below = await addDrive({ company: 'Below', ctcLPA: 7.9 });
    const unknown = await addDrive({ company: 'Unknown', ctcLPA: undefined });
    const above = await addDrive({ company: 'Above' });
    expect((await setStage(below.body._id, 'applied')).status).toBe(200);
    expect((await setStage(unknown.body._id, 'applied')).status).toBe(200);
    expect((await setStage(above.body._id, 'test')).status).toBe(200);
    expect((await setStage(above.body._id, 'applied', YES)).status).toBe(200);
    expect((await setStage(above.body._id, 'applied')).status).toBe(200);
    expect((await edit(above.body._id, { stage: 'applied', notes: 'new note' })).status).toBe(200);
  });

  test('3. adding a drive that is already "applied" asks too', async () => {
    expectQuestion(await addDrive({ stage: 'applied' }));
    expect(await Drive.countDocuments()).toBe(0);
    expect((await addDrive({ stage: 'applied', ...YES })).status).toBe(201);
  });

  test('4. an edit is judged by the CTC the drive will have afterwards', async () => {
    const { body: low } = await addDrive({ company: 'Low', ctcLPA: 6 });
    expectQuestion(await edit(low._id, { stage: 'applied', ctcLPA: 9 }));
    expect((await edit(low._id, { stage: 'applied' })).status).toBe(200);
    expect((await edit(low._id, { ctcLPA: 9 })).status).toBe(200); // it was applied before the CTC went up

    const { body: high } = await addDrive({ company: 'High' });
    expectQuestion(await edit(high._id, { stage: 'applied' }));
    expect((await edit(high._id, { stage: 'applied', ctcLPA: 7 })).status).toBe(200);
  });

  test('5. a mistake in the form is reported before the question', async () => {
    const res = await addDrive({ stage: 'applied', company: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.company).toBeDefined();
  });
});

describe('a campus drive', () => {
  let campus;

  beforeEach(async () => {
    const admin = await loginAsAdmin(app);
    ({ body: campus } = await admin.api.post('/api/admin/campus-drives').send(newDrive({ eligibility: { minCgpa: 8 } })));
    await admin.api.post(`/api/admin/campus-drives/${campus._id}/publish`);
  });

  const profile = (cgpa) =>
    student.api.put('/api/profile').send({
      fullName: 'Asha Rao', usn: '1RV23IS001', branch: 'ISE', phone: '9876543210', cgpa, tenthPercent: 92, twelfthPercent: 88,
    });
  const apply = (body) => student.api.post(`/api/campus-drives/${campus._id}/apply`).send(body);

  test('6. the CTC of the placement office counts when the student moves the stage', async () => {
    const { body: mine } = await student.api.post(`/api/campus-drives/${campus._id}/track`);
    expectQuestion(await setStage(mine._id, 'applied'));
    expectQuestion(await edit(mine._id, { stage: 'applied', ctcLPA: 1 })); // the student cannot change the CTC
    expect((await edit(mine._id, { stage: 'applied', ...YES })).status).toBe(200);
  });

  test('7. applying through the office needs the answer, and nothing is shared without it', async () => {
    await profile(8.5);
    expectQuestion(await apply());
    expect(await Application.countDocuments()).toBe(0);
    expect(await Drive.countDocuments()).toBe(0);
    expect((await apply(YES)).status).toBe(201);
  });

  test('8. a student who may not apply hears that first', async () => {
    await profile(7);
    const res = await apply();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/CGPA/);
  });
});
