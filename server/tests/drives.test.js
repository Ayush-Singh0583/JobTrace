const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs } = require('./authHelper');

// Safety first: this throws (and Jest stops) if the test database is missing or
// could be the real one. It runs before anything connects to a database.
const testUri = getTestUri();

// Only app.js is imported, never server.js, so no real server is started.
// Supertest talks to the app directly in memory.
const app = require('../src/app');
const User = require('../src/models/User');

// The logged-in test user and an api object that sends their token (see authHelper.js). A fresh one per test.
let api;
const Drive = require('../src/models/Drive');

const DAY = 24 * 60 * 60 * 1000;

// Builds an ISO date string n days from now (negative n = in the past).
function daysFromNow(n) {
  return new Date(Date.now() + n * DAY).toISOString();
}

// A valid drive body. Each test passes only the fields it wants to change.
function driveBody(overrides = {}) {
  return {
    company: 'Acme Corp',
    role: 'SDE Intern',
    applyDeadline: daysFromNow(10),
    ...overrides,
  };
}

// Creates a drive through the API and returns the saved drive.
async function createDrive(overrides) {
  const res = await api.post('/api/drives').send(driveBody(overrides));
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  // Build the unique company + role index before any test runs. Without this the
  // duplicate test could pass or fail depending on whether the index exists yet.
  await Drive.init();
});

// Every test starts with an empty drives collection, so tests cannot affect each other.
beforeEach(async () => {
  ({ api } = await loginAs(app));
});

afterEach(async () => {
  await User.deleteMany({});
  await Drive.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('JobTrace API', () => {
  test('1. GET /api/health returns 200 and says the database is connected', async () => {
    const res = await api.get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  test('2. POST a valid drive returns 201 and trims the company', async () => {
    const res = await api
      .post('/api/drives')
      .send(driveBody({ company: '  Acme Corp  ', role: '  SDE Intern  ' }));

    expect(res.status).toBe(201);
    expect(res.body.company).toBe('Acme Corp');
    expect(res.body.role).toBe('SDE Intern');
    expect(res.body.stage).toBe('interested'); // the default
    expect(res.body._id).toBeDefined();
  });

  test('3. POST without a company returns 400 with details.company', async () => {
    const res = await api
      .post('/api/drives')
      .send({ role: 'SDE Intern', applyDeadline: daysFromNow(10) });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(res.body.error.details.company).toBe('Company is required');
  });

  test('4. POST a negative ctcLPA returns 400', async () => {
    const res = await api.post('/api/drives').send(driveBody({ ctcLPA: -1 }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.ctcLPA).toBe('CTC cannot be negative');
  });

  test('5. POST the same company and role twice returns 409', async () => {
    const first = await api.post('/api/drives').send(driveBody());
    const second = await api.post('/api/drives').send(driveBody());

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.error.message).toMatch(/already exists/);
  });

  test('6. GET a malformed id returns 400, a valid but unknown id returns 404', async () => {
    const bad = await api.get('/api/drives/abc');
    expect(bad.status).toBe(400);
    expect(bad.body.error.message).toEqual(expect.any(String));

    const unknownId = new mongoose.Types.ObjectId().toString();
    const missing = await api.get(`/api/drives/${unknownId}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.message).toBe('Drive not found');
  });

  test('7. PUT with stage "hired" returns 400 (update validators run)', async () => {
    const drive = await createDrive();

    const res = await api.put(`/api/drives/${drive._id}`).send({ stage: 'hired' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.stage).toMatch(/Stage must be one of/);

    // The bad update must not have been saved.
    const after = await api.get(`/api/drives/${drive._id}`);
    expect(after.body.stage).toBe('interested');
  });

  test('7b. a stage cannot be emptied', async () => {
    const drive = await createDrive();
    const res = await api.put(`/api/drives/${drive._id}`).send({ stage: null });

    expect(res.status).toBe(400);
    expect(res.body.error.details.stage).toBeDefined();
  });

  test('8. PATCH /:id/stage accepts a valid stage and rejects a missing or invalid one', async () => {
    const drive = await createDrive();
    const url = `/api/drives/${drive._id}/stage`;

    const ok = await api.patch(url).send({ stage: 'applied' });
    expect(ok.status).toBe(200);
    expect(ok.body.stage).toBe('applied');

    const missing = await api.patch(url).send({});
    expect(missing.status).toBe(400);

    const invalid = await api.patch(url).send({ stage: 'hired' });
    expect(invalid.status).toBe(400);

    // The rejected requests must not have changed the stage.
    const after = await api.get(`/api/drives/${drive._id}`);
    expect(after.body.stage).toBe('applied');
  });

  test('9. DELETE returns 204, then GET the same id returns 404', async () => {
    const drive = await createDrive();

    const deleted = await api.delete(`/api/drives/${drive._id}`);
    expect(deleted.status).toBe(204);
    expect(deleted.body).toEqual({}); // no body on 204

    const after = await api.get(`/api/drives/${drive._id}`);
    expect(after.status).toBe(404);
  });

  test('10. /upcoming keeps only interested drives due in the next 7 days', async () => {
    await createDrive({ company: 'Due Soon', applyDeadline: daysFromNow(3) });
    await createDrive({ company: 'Due Late', applyDeadline: daysFromNow(20) });
    await createDrive({ company: 'Already Applied', applyDeadline: daysFromNow(3), stage: 'applied' });
    await createDrive({ company: 'Past Deadline', applyDeadline: daysFromNow(-2) });

    const res = await api.get('/api/drives/upcoming');

    expect(res.status).toBe(200);
    const companies = res.body.map((drive) => drive.company);
    expect(companies).toEqual(['Due Soon']);
  });

  test('11. isAboveCap is true at 8, false at 7.9, false with no CTC', async () => {
    const atCap = await createDrive({ company: 'At Cap', ctcLPA: 8 });
    const belowCap = await createDrive({ company: 'Below Cap', ctcLPA: 7.9 });
    const noCtc = await createDrive({ company: 'No CTC' });

    expect(atCap.isAboveCap).toBe(true);
    expect(belowCap.isAboveCap).toBe(false);
    expect(noCtc.isAboveCap).toBe(false);

    // It is also there when the drive is read back from the database.
    const fetched = await api.get(`/api/drives/${atCap._id}`);
    expect(fetched.body.isAboveCap).toBe(true);
  });

  test('12. an unknown route returns 404 in the standard error shape', async () => {
    const res = await api.get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: expect.stringContaining('/api/does-not-exist'), details: null },
    });
  });
});
