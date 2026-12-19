// separation.test.js checks that the two sections do not import each other (it reads the source
// files). This file checks the same idea with real data: the drive tracker and the practice log
// keep their data apart, so changing one never changes the other.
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

describe('drive data and problem data stay separate', () => {
  test('deleting a drive leaves every problem untouched', async () => {
    const drive = await api
      .post('/api/drives')
      .send({ company: 'Acme Corp', role: 'SDE Intern', applyDeadline: '2030-01-15', hasCodingTest: true });
    expect(drive.status).toBe(201);

    const first = await api
      .post('/api/problems')
      .send({ title: 'Two Sum', topic: 'arrays', level: 'easy' });
    const second = await api
      .post('/api/problems')
      .send({ title: 'Course Schedule', topic: 'graphs', level: 'medium' });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const deleted = await api.delete(`/api/drives/${drive.body._id}`);
    expect(deleted.status).toBe(204);

    // The drive is gone ...
    const driveAfter = await api.get(`/api/drives/${drive.body._id}`);
    expect(driveAfter.status).toBe(404);

    // ... but both problems are still there, unchanged, and still counted in the stats.
    const problems = await api.get('/api/problems');
    expect(problems.status).toBe(200);
    expect(problems.body.map((p) => p.title).sort()).toEqual(['Course Schedule', 'Two Sum']);

    const stats = await api.get('/api/problems/stats');
    expect(stats.body.totalSolved).toBe(2);
  });
});
