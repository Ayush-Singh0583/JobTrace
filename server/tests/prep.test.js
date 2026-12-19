const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs } = require('./authHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');

// The logged-in test user and an api object that sends their token (see authHelper.js). A fresh one per test.
let api;
let testUser;
const Drive = require('../src/models/Drive');
const Problem = require('../src/models/Problem');

// A plain date "YYYY-MM-DD" for today + n days, using the local calendar (like the app does).
// A plain date is stored as midnight UTC, which is exactly what the date input in the form sends.
function localDate(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function createDrive(overrides) {
  const res = await api
    .post('/api/drives')
    .send({ company: 'Acme Corp', role: 'SDE Intern', applyDeadline: localDate(10), ...overrides });
  expect(res.status).toBe(201);
  return res.body;
}

async function createProblem(overrides) {
  const res = await api
    .post('/api/problems')
    .send({ title: 'Two Sum', topic: 'arrays', level: 'easy', ...overrides });
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Drive.init();
});

beforeEach(async () => {
  ({ api, user: testUser } = await loginAs(app));
});

afterEach(async () => {
  await User.deleteMany({});
  await Drive.deleteMany({});
  await Problem.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('GET /api/drives/:id/prep', () => {
  test('1. with a test date 5 days away, returns daysToTest 5 and the 3 weakest topics', async () => {
    const drive = await createDrive({ hasCodingTest: true, testDate: localDate(5) });

    const res = await api.get(`/api/drives/${drive._id}/prep`);

    expect(res.status).toBe(200);
    expect(res.body.daysToTest).toBe(5);
    // No problems logged yet, so these are the first three topics in the list.
    expect(res.body.weakestTopics).toEqual([
      { topic: 'arrays', score: 0 },
      { topic: 'strings', score: 0 },
      { topic: 'hashing', score: 0 },
    ]);
  });

  test('2. daysToTest is null when the drive has no test date', async () => {
    const drive = await createDrive();

    const res = await api.get(`/api/drives/${drive._id}/prep`);

    expect(res.status).toBe(200);
    expect(res.body.daysToTest).toBeNull();
    expect(res.body.weakestTopics).toHaveLength(3);
  });

  test('3. a test date today gives 0 and a test date that has passed gives a negative number', async () => {
    const today = await createDrive({ company: 'Today Co', testDate: localDate(0) });
    const past = await createDrive({ company: 'Past Co', testDate: localDate(-2) });

    expect((await api.get(`/api/drives/${today._id}/prep`)).body.daysToTest).toBe(0);
    expect((await api.get(`/api/drives/${past._id}/prep`)).body.daysToTest).toBe(-2);
  });

  test('4. the weakest topics change when problems are solved, and attempted ones do not count', async () => {
    const drive = await createDrive({ testDate: localDate(3) });
    await createProblem({ topic: 'arrays', level: 'medium' }); // arrays score 2
    await createProblem({ title: 'Tried only', topic: 'strings', level: 'hard', status: 'attempted' }); // no credit

    const res = await api.get(`/api/drives/${drive._id}/prep`);

    // arrays is no longer the weakest. strings is still at 0 because attempted does not count.
    expect(res.body.weakestTopics.map((t) => t.topic)).toEqual(['strings', 'hashing', 'two-pointers']);
  });

  test('5. a malformed id returns 400 and an unknown id returns 404', async () => {
    const bad = await api.get('/api/drives/abc/prep');
    expect(bad.status).toBe(400);

    const unknown = await api.get('/api/drives/64b7f0f0f0f0f0f0f0f0f0f0/prep');
    expect(unknown.status).toBe(404);
  });
});
