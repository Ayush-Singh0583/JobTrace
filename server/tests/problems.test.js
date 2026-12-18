const request = require('supertest');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');

// Safety first: this throws (and Jest stops) if the test database is missing or
// could be the real one. It runs before anything connects to a database.
const testUri = getTestUri();

const app = require('../src/app');
const Problem = require('../src/models/Problem');
const { TOPICS } = require('../src/config/constants');

const DAY = 24 * 60 * 60 * 1000;

// ISO date string n days from now (negative n = in the past).
function daysFromNow(n) {
  return new Date(Date.now() + n * DAY).toISOString();
}

// A plain date "YYYY-MM-DD" for today + n days on the local calendar. This is exactly what the
// form's date input sends. The server stores it as midnight UTC.
function localDate(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// A valid problem body. Each test passes only the fields it wants to change.
function problemBody(overrides = {}) {
  return {
    title: 'Two Sum',
    topic: 'arrays',
    level: 'easy',
    ...overrides,
  };
}

// Creates a problem through the API and returns the saved problem.
async function createProblem(overrides) {
  const res = await request(app).post('/api/problems').send(problemBody(overrides));
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
});

// Every test starts with an empty problems collection, so tests cannot affect each other.
afterEach(async () => {
  await Problem.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('Problems API: create and validation', () => {
  test('1. POST a valid problem returns 201, trims the title and fills in the defaults', async () => {
    const res = await request(app)
      .post('/api/problems')
      .send(problemBody({ title: '  Two Sum  ', link: 'https://leetcode.com/problems/two-sum', minutesTaken: 20 }));

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Two Sum');
    expect(res.body.status).toBe('solved'); // default
    expect(res.body.minutesTaken).toBe(20);
    expect(res.body.solvedOn).toBeDefined(); // default = now
    expect(res.body._id).toBeDefined();
  });

  test('2. missing title, topic or level returns 400 with the field name in details', async () => {
    const noTitle = await request(app).post('/api/problems').send({ topic: 'arrays', level: 'easy' });
    expect(noTitle.status).toBe(400);
    expect(noTitle.body.error.details.title).toBeDefined();

    const noTopic = await request(app).post('/api/problems').send({ title: 'Two Sum', level: 'easy' });
    expect(noTopic.status).toBe(400);
    expect(noTopic.body.error.details.topic).toBeDefined();

    const noLevel = await request(app).post('/api/problems').send({ title: 'Two Sum', topic: 'arrays' });
    expect(noLevel.status).toBe(400);
    expect(noLevel.body.error.details.level).toBeDefined();
  });

  test('3. a topic, level or status that is not in the list returns 400', async () => {
    const badTopic = await request(app).post('/api/problems').send(problemBody({ topic: 'quantum' }));
    expect(badTopic.status).toBe(400);
    expect(badTopic.body.error.details.topic).toBeDefined();

    const badLevel = await request(app).post('/api/problems').send(problemBody({ level: 'impossible' }));
    expect(badLevel.status).toBe(400);
    expect(badLevel.body.error.details.level).toBeDefined();

    const badStatus = await request(app).post('/api/problems').send(problemBody({ status: 'maybe' }));
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error.details.status).toBeDefined();
  });

  test('4. a title of 1 or 121 characters returns 400', async () => {
    const tooShort = await request(app).post('/api/problems').send(problemBody({ title: 'A' }));
    expect(tooShort.status).toBe(400);

    const tooLong = await request(app).post('/api/problems').send(problemBody({ title: 'x'.repeat(121) }));
    expect(tooLong.status).toBe(400);
  });

  test('5. minutesTaken must be a whole number from 1 to 300', async () => {
    for (const bad of [0, 301, 12.5, 'lots']) {
      const res = await request(app).post('/api/problems').send(problemBody({ minutesTaken: bad }));
      expect(res.status).toBe(400);
      expect(res.body.error.details.minutesTaken).toBeDefined();
    }

    // The edges themselves are allowed.
    for (const good of [1, 300]) {
      const res = await request(app).post('/api/problems').send(problemBody({ minutesTaken: good }));
      expect(res.status).toBe(201);
      await Problem.deleteMany({});
    }
  });

  test('6. solvedOn in the future returns 400, a past date and today are fine', async () => {
    const future = await request(app).post('/api/problems').send(problemBody({ solvedOn: daysFromNow(3) }));
    expect(future.status).toBe(400);
    expect(future.body.error.details.solvedOn).toMatch(/future/i);

    const past = await request(app).post('/api/problems').send(problemBody({ solvedOn: daysFromNow(-5) }));
    expect(past.status).toBe(201);

    const now = await request(app).post('/api/problems').send(problemBody({ title: 'Today one', solvedOn: new Date().toISOString() }));
    expect(now.status).toBe(201);

    // Leaving solvedOn out is fine (it defaults to now), but an explicit null is not.
    const nullDate = await request(app).post('/api/problems').send(problemBody({ title: 'Null date', solvedOn: null }));
    expect(nullDate.status).toBe(400);
    expect(nullDate.body.error.details.solvedOn).toBeDefined();
  });

  // Test 6 above sends full timestamps. The form sends a plain "YYYY-MM-DD", so these two
  // check the real payload at the edge of "today". (The server's "today" is its own local day, so
  // the "tomorrow" check holds when the server is at UTC or east of it, like India. Known
  // limitation: in a time zone west of UTC the server accepts tomorrow's date for some hours.)
  test('6b. a plain date for today is accepted', async () => {
    const res = await request(app)
      .post('/api/problems')
      .send(problemBody({ solvedOn: localDate(0) }));

    expect(res.status).toBe(201);
  });

  test('6c. a plain date for tomorrow is rejected', async () => {
    const res = await request(app)
      .post('/api/problems')
      .send(problemBody({ solvedOn: localDate(1) }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.solvedOn).toMatch(/future/i);
  });

  test('7. a link that does not start with http:// or https:// returns 400', async () => {
    const res = await request(app).post('/api/problems').send(problemBody({ link: 'ftp://example.com' }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.link).toBeDefined();
  });

  test('7b. optional fields can be empty: minutesTaken null and link "" are accepted on create and on update', async () => {
    // The form sends null for an empty "minutes" box and "" for an empty link.
    const created = await request(app)
      .post('/api/problems')
      .send(problemBody({ minutesTaken: null, link: '' }));
    expect(created.status).toBe(201);

    const withMinutes = await createProblem({ title: 'Has minutes', minutesTaken: 30 });
    const cleared = await request(app)
      .put(`/api/problems/${withMinutes._id}`)
      .send({ minutesTaken: null, link: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.minutesTaken).toBeNull();
  });

  test('8. the same title can be logged twice (re-solving a problem is normal)', async () => {
    await createProblem({ title: 'Two Sum' });
    const again = await request(app).post('/api/problems').send(problemBody({ title: 'Two Sum' }));

    expect(again.status).toBe(201);
  });
});

describe('Problems API: list, filters, update, delete', () => {
  test('9. GET lists problems, newest solvedOn first', async () => {
    await createProblem({ title: 'Older one', solvedOn: daysFromNow(-10) });
    await createProblem({ title: 'Newer one', solvedOn: daysFromNow(-1) });

    const res = await request(app).get('/api/problems');

    expect(res.status).toBe(200);
    expect(res.body.map((p) => p.title)).toEqual(['Newer one', 'Older one']);
  });

  test('10. ?topic= and ?level= filter the list, and together they narrow it further', async () => {
    await createProblem({ title: 'Array easy', topic: 'arrays', level: 'easy' });
    await createProblem({ title: 'Array hard', topic: 'arrays', level: 'hard' });
    await createProblem({ title: 'Graph hard', topic: 'graphs', level: 'hard' });

    const arrays = await request(app).get('/api/problems?topic=arrays');
    expect(arrays.body.map((p) => p.title).sort()).toEqual(['Array easy', 'Array hard']);

    const hard = await request(app).get('/api/problems?level=hard');
    expect(hard.body.map((p) => p.title).sort()).toEqual(['Array hard', 'Graph hard']);

    const both = await request(app).get('/api/problems?topic=arrays&level=hard');
    expect(both.body.map((p) => p.title)).toEqual(['Array hard']);

    const none = await request(app).get('/api/problems?topic=heap');
    expect(none.status).toBe(200);
    expect(none.body).toEqual([]); // no matches is an empty list, not an error
  });

  test('11. a topic or level filter that is not in the list returns 400', async () => {
    const badTopic = await request(app).get('/api/problems?topic=quantum');
    expect(badTopic.status).toBe(400);
    expect(badTopic.body.error.message).toMatch(/topic/i);

    const badLevel = await request(app).get('/api/problems?level=impossible');
    expect(badLevel.status).toBe(400);
  });

  test('12. PUT changes a problem and runs the validators', async () => {
    const created = await createProblem();

    const ok = await request(app).put(`/api/problems/${created._id}`).send({ level: 'hard', minutesTaken: 45 });
    expect(ok.status).toBe(200);
    expect(ok.body.level).toBe('hard');
    expect(ok.body.minutesTaken).toBe(45);

    // runValidators: true means the same rules apply on update as on create.
    const bad = await request(app).put(`/api/problems/${created._id}`).send({ level: 'impossible' });
    expect(bad.status).toBe(400);
    const badMinutes = await request(app).put(`/api/problems/${created._id}`).send({ minutesTaken: 999 });
    expect(badMinutes.status).toBe(400);
  });

  test('13. PUT or DELETE with a bad id returns 400, with an unknown id returns 404', async () => {
    const unknown = '64b7f0f0f0f0f0f0f0f0f0f0';

    expect((await request(app).put('/api/problems/abc').send({ level: 'easy' })).status).toBe(400);
    expect((await request(app).put(`/api/problems/${unknown}`).send({ level: 'easy' })).status).toBe(404);
    expect((await request(app).delete('/api/problems/abc')).status).toBe(400);
    expect((await request(app).delete(`/api/problems/${unknown}`)).status).toBe(404);
  });

  test('14. DELETE returns 204, the problem is gone, and deleting again returns 404', async () => {
    const created = await createProblem();

    const del = await request(app).delete(`/api/problems/${created._id}`);
    expect(del.status).toBe(204);

    const list = await request(app).get('/api/problems');
    expect(list.body).toEqual([]);

    const again = await request(app).delete(`/api/problems/${created._id}`);
    expect(again.status).toBe(404);
  });
});

describe('Problems API: stats', () => {
  test('15. GET /stats with no problems returns zeros for every topic and level', async () => {
    const res = await request(app).get('/api/problems/stats');

    expect(res.status).toBe(200);
    expect(res.body.totalSolved).toBe(0);
    expect(res.body.byLevel).toEqual({ easy: 0, medium: 0, hard: 0 });
    expect(Object.keys(res.body.byTopic)).toEqual(TOPICS);
    expect(res.body.byTopic.arrays).toEqual({ easy: 0, medium: 0, hard: 0, total: 0 });
    // With nothing solved, the weakest topics are the first three in the list.
    expect(res.body.weakestTopics.map((t) => t.topic)).toEqual(['arrays', 'strings', 'hashing']);
  });

  test('16. GET /stats counts solved problems per topic and level, and skips attempted ones', async () => {
    await createProblem({ title: 'Arrays one', topic: 'arrays', level: 'easy' });
    await createProblem({ title: 'Arrays two', topic: 'arrays', level: 'easy' });
    await createProblem({ title: 'Arrays three', topic: 'arrays', level: 'hard' });
    await createProblem({ title: 'Graph one', topic: 'graphs', level: 'medium' });
    await createProblem({ title: 'String one', topic: 'strings', level: 'easy', status: 'attempted' });

    const res = await request(app).get('/api/problems/stats');

    expect(res.status).toBe(200);
    expect(res.body.totalSolved).toBe(4); // the attempted one is not counted
    expect(res.body.byTopic.arrays).toEqual({ easy: 2, medium: 0, hard: 1, total: 3 });
    expect(res.body.byTopic.graphs).toEqual({ easy: 0, medium: 1, hard: 0, total: 1 });
    expect(res.body.byTopic.strings).toEqual({ easy: 0, medium: 0, hard: 0, total: 0 });
    expect(res.body.byLevel).toEqual({ easy: 2, medium: 1, hard: 1 });
  });
});
