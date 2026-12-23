const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs } = require('./authHelper');
const { plainDate } = require('./dateHelper');

// Safety first: this throws (and Jest stops) if the test database is missing or
// could be the real one. It runs before anything connects to a database.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');

// The logged-in test user and an api object that sends their token (see authHelper.js). A fresh one per test.
let api;
let testUser;
const Problem = require('../src/models/Problem');
const { TOPICS } = require('../src/config/constants');

const DAY = 24 * 60 * 60 * 1000;

// ISO date string n days from now (negative n = in the past).
function daysFromNow(n) {
  return new Date(Date.now() + n * DAY).toISOString();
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
  const res = await api.post('/api/problems').send(problemBody(overrides));
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
});

// Every test starts with an empty problems collection, so tests cannot affect each other.
beforeEach(async () => {
  ({ api, user: testUser } = await loginAs(app));
});

afterEach(async () => {
  await User.deleteMany({});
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
    const res = await api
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
    const noTitle = await api.post('/api/problems').send({ topic: 'arrays', level: 'easy' });
    expect(noTitle.status).toBe(400);
    expect(noTitle.body.error.details.title).toBeDefined();

    const noTopic = await api.post('/api/problems').send({ title: 'Two Sum', level: 'easy' });
    expect(noTopic.status).toBe(400);
    expect(noTopic.body.error.details.topic).toBeDefined();

    const noLevel = await api.post('/api/problems').send({ title: 'Two Sum', topic: 'arrays' });
    expect(noLevel.status).toBe(400);
    expect(noLevel.body.error.details.level).toBeDefined();
  });

  test('3. a topic, level or status that is not in the list returns 400', async () => {
    const badTopic = await api.post('/api/problems').send(problemBody({ topic: 'quantum' }));
    expect(badTopic.status).toBe(400);
    expect(badTopic.body.error.details.topic).toBeDefined();

    const badLevel = await api.post('/api/problems').send(problemBody({ level: 'impossible' }));
    expect(badLevel.status).toBe(400);
    expect(badLevel.body.error.details.level).toBeDefined();

    const badStatus = await api.post('/api/problems').send(problemBody({ status: 'maybe' }));
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error.details.status).toBeDefined();
  });

  test('3b. a status cannot be emptied', async () => {
    const problem = await createProblem();
    const res = await api.put(`/api/problems/${problem._id}`).send({ status: null });

    expect(res.status).toBe(400);
    expect(res.body.error.details.status).toBeDefined();
  });

  test('4. a title of 1 or 121 characters returns 400', async () => {
    const tooShort = await api.post('/api/problems').send(problemBody({ title: 'A' }));
    expect(tooShort.status).toBe(400);

    const tooLong = await api.post('/api/problems').send(problemBody({ title: 'x'.repeat(121) }));
    expect(tooLong.status).toBe(400);
  });

  test('5. minutesTaken must be a whole number from 1 to 300', async () => {
    for (const bad of [0, 301, 12.5, 'lots']) {
      const res = await api.post('/api/problems').send(problemBody({ minutesTaken: bad }));
      expect(res.status).toBe(400);
      expect(res.body.error.details.minutesTaken).toBeDefined();
    }

    // The edges themselves are allowed.
    for (const good of [1, 300]) {
      const res = await api.post('/api/problems').send(problemBody({ minutesTaken: good }));
      expect(res.status).toBe(201);
      await Problem.deleteMany({});
    }
  });

  test('6. solvedOn in the future returns 400, a past date and today are fine', async () => {
    const future = await api.post('/api/problems').send(problemBody({ solvedOn: daysFromNow(3) }));
    expect(future.status).toBe(400);
    expect(future.body.error.details.solvedOn).toMatch(/future/i);

    const past = await api.post('/api/problems').send(problemBody({ solvedOn: daysFromNow(-5) }));
    expect(past.status).toBe(201);

    const now = await api.post('/api/problems').send(problemBody({ title: 'Today one', solvedOn: new Date().toISOString() }));
    expect(now.status).toBe(201);

    // Leaving solvedOn out is fine (it defaults to now), but an explicit null is not.
    const nullDate = await api.post('/api/problems').send(problemBody({ title: 'Null date', solvedOn: null }));
    expect(nullDate.status).toBe(400);
    expect(nullDate.body.error.details.solvedOn).toBeDefined();
  });

  // Test 6 above sends full timestamps. The form sends a plain "YYYY-MM-DD", so these two
  // check the real payload at the edge of "today" (the day in India, see dates.test.js).
  test('6b. a plain date for today is accepted', async () => {
    const res = await api
      .post('/api/problems')
      .send(problemBody({ solvedOn: plainDate(0) }));

    expect(res.status).toBe(201);
  });

  test('6c. a plain date for tomorrow is rejected', async () => {
    const res = await api
      .post('/api/problems')
      .send(problemBody({ solvedOn: plainDate(1) }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.solvedOn).toMatch(/future/i);
  });

  test('7. a link that does not start with http:// or https:// returns 400', async () => {
    const res = await api.post('/api/problems').send(problemBody({ link: 'ftp://example.com' }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.link).toBeDefined();
  });

  test('7b. optional fields can be empty: minutesTaken null and link "" are accepted on create and on update', async () => {
    // The form sends null for an empty "minutes" box and "" for an empty link.
    const created = await api
      .post('/api/problems')
      .send(problemBody({ minutesTaken: null, link: '' }));
    expect(created.status).toBe(201);

    const withMinutes = await createProblem({ title: 'Has minutes', minutesTaken: 30 });
    const cleared = await api
      .put(`/api/problems/${withMinutes._id}`)
      .send({ minutesTaken: null, link: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.minutesTaken).toBeNull();
  });

  test('8. the same title can be logged twice (re-solving a problem is normal)', async () => {
    await createProblem({ title: 'Two Sum' });
    const again = await api.post('/api/problems').send(problemBody({ title: 'Two Sum' }));

    expect(again.status).toBe(201);
  });
});

describe('Problems API: list, filters, update, delete', () => {
  test('9. GET lists problems, newest solvedOn first', async () => {
    await createProblem({ title: 'Older one', solvedOn: daysFromNow(-10) });
    await createProblem({ title: 'Newer one', solvedOn: daysFromNow(-1) });

    const res = await api.get('/api/problems');

    expect(res.status).toBe(200);
    expect(res.body.map((p) => p.title)).toEqual(['Newer one', 'Older one']);
  });

  test('10. ?topic= and ?level= filter the list, and together they narrow it further', async () => {
    await createProblem({ title: 'Array easy', topic: 'arrays', level: 'easy' });
    await createProblem({ title: 'Array hard', topic: 'arrays', level: 'hard' });
    await createProblem({ title: 'Graph hard', topic: 'graphs', level: 'hard' });

    const arrays = await api.get('/api/problems?topic=arrays');
    expect(arrays.body.map((p) => p.title).sort()).toEqual(['Array easy', 'Array hard']);

    const hard = await api.get('/api/problems?level=hard');
    expect(hard.body.map((p) => p.title).sort()).toEqual(['Array hard', 'Graph hard']);

    const both = await api.get('/api/problems?topic=arrays&level=hard');
    expect(both.body.map((p) => p.title)).toEqual(['Array hard']);

    const none = await api.get('/api/problems?topic=heap');
    expect(none.status).toBe(200);
    expect(none.body).toEqual([]); // no matches is an empty list, not an error
  });

  test('11. a topic or level filter that is not in the list returns 400', async () => {
    const badTopic = await api.get('/api/problems?topic=quantum');
    expect(badTopic.status).toBe(400);
    expect(badTopic.body.error.message).toMatch(/topic/i);

    const badLevel = await api.get('/api/problems?level=impossible');
    expect(badLevel.status).toBe(400);
  });

  test('12. PUT changes a problem and runs the validators', async () => {
    const created = await createProblem();

    const ok = await api.put(`/api/problems/${created._id}`).send({ level: 'hard', minutesTaken: 45 });
    expect(ok.status).toBe(200);
    expect(ok.body.level).toBe('hard');
    expect(ok.body.minutesTaken).toBe(45);

    // runValidators: true means the same rules apply on update as on create.
    const bad = await api.put(`/api/problems/${created._id}`).send({ level: 'impossible' });
    expect(bad.status).toBe(400);
    const badMinutes = await api.put(`/api/problems/${created._id}`).send({ minutesTaken: 999 });
    expect(badMinutes.status).toBe(400);
  });

  test('13. PUT or DELETE with a bad id returns 400, with an unknown id returns 404', async () => {
    const unknown = '64b7f0f0f0f0f0f0f0f0f0f0';

    expect((await api.put('/api/problems/abc').send({ level: 'easy' })).status).toBe(400);
    expect((await api.put(`/api/problems/${unknown}`).send({ level: 'easy' })).status).toBe(404);
    expect((await api.delete('/api/problems/abc')).status).toBe(400);
    expect((await api.delete(`/api/problems/${unknown}`)).status).toBe(404);
  });

  test('14. DELETE returns 204, the problem is gone, and deleting again returns 404', async () => {
    const created = await createProblem();

    const del = await api.delete(`/api/problems/${created._id}`);
    expect(del.status).toBe(204);

    const list = await api.get('/api/problems');
    expect(list.body).toEqual([]);

    const again = await api.delete(`/api/problems/${created._id}`);
    expect(again.status).toBe(404);
  });
});

describe('Problems API: stats', () => {
  test('15. GET /stats with no problems returns zeros for every topic and level', async () => {
    const res = await api.get('/api/problems/stats');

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

    const res = await api.get('/api/problems/stats');

    expect(res.status).toBe(200);
    expect(res.body.totalSolved).toBe(4); // the attempted one is not counted
    expect(res.body.byTopic.arrays).toEqual({ easy: 2, medium: 0, hard: 1, total: 3 });
    expect(res.body.byTopic.graphs).toEqual({ easy: 0, medium: 1, hard: 0, total: 1 });
    expect(res.body.byTopic.strings).toEqual({ easy: 0, medium: 0, hard: 0, total: 0 });
    expect(res.body.byLevel).toEqual({ easy: 2, medium: 1, hard: 1 });
  });
});

describe('Problems API: todo, the new fields and the status route', () => {
  test('17. a todo problem needs no date and gets none; a solved one gets today', async () => {
    const todo = await createProblem({ title: 'Course Schedule', status: 'todo' });
    expect(todo.status).toBe('todo');
    expect(todo.solvedOn).toBeUndefined();

    const solved = await createProblem({ title: 'Valid Anagram' });
    expect(solved.solvedOn.slice(0, 10)).toBe(plainDate(0));
  });

  test('18. number, companies and notes are saved, and their rules are checked', async () => {
    const saved = await createProblem({ number: 7, companies: 'Amazon, Google', notes: 'use a heap' });
    expect(saved).toMatchObject({ number: 7, companies: 'Amazon, Google', notes: 'use a heap' });

    const bad = await api
      .post('/api/problems')
      .send(problemBody({ title: 'Too much', number: 0, companies: 'c'.repeat(301), notes: 'n'.repeat(501) }));
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.details).sort()).toEqual(['companies', 'notes', 'number']);

    const fraction = await api.post('/api/problems').send(problemBody({ title: 'Half', number: 1.5 }));
    expect(fraction.body.error.details.number).toBe('Number must be a whole number');
  });

  test('19. the status filter works, and a bad status returns 400', async () => {
    await createProblem({ title: 'Done one' });
    await createProblem({ title: 'Todo one', status: 'todo' });
    await createProblem({ title: 'Tried one', status: 'attempted' });

    const todo = await api.get('/api/problems?status=todo');
    expect(todo.body.map((p) => p.title)).toEqual(['Todo one']);

    const solved = await api.get('/api/problems?status=solved');
    expect(solved.body.map((p) => p.title)).toEqual(['Done one']);

    const bad = await api.get('/api/problems?status=maybe');
    expect(bad.status).toBe(400);
  });

  test('20. in the list, problems without a date come last', async () => {
    await createProblem({ title: 'Todo one', status: 'todo' });
    await createProblem({ title: 'Done one' });
    const res = await api.get('/api/problems');
    expect(res.body.map((p) => p.title)).toEqual(['Done one', 'Todo one']);
  });

  test('20b. problems with the same date (or none) are listed by their number, lowest first', async () => {
    await createProblem({ title: 'Third', status: 'todo', number: 3 });
    await createProblem({ title: 'First', status: 'todo', number: 1 });
    await createProblem({ title: 'Second', status: 'todo', number: 2 });
    const res = await api.get('/api/problems');
    expect(res.body.map((p) => p.title)).toEqual(['First', 'Second', 'Third']);
  });

  test('21. PATCH status solved sets today as the date; todo removes the date again', async () => {
    const todo = await createProblem({ title: 'Course Schedule', status: 'todo' });

    const solved = await api.patch(`/api/problems/${todo._id}/status`).send({ status: 'solved' });
    expect(solved.status).toBe(200);
    expect(solved.body.status).toBe('solved');
    expect(solved.body.solvedOn.slice(0, 10)).toBe(plainDate(0));

    const back = await api.patch(`/api/problems/${todo._id}/status`).send({ status: 'todo' });
    expect(back.body.status).toBe('todo');
    expect(back.body.solvedOn).toBeUndefined();
    const inDb = await Problem.findById(todo._id);
    expect(inDb.solvedOn).toBeUndefined();
  });

  test('22. PATCH solved on a problem that is already solved keeps its date', async () => {
    const old = await createProblem({ title: 'Old one', solvedOn: plainDate(-10) });
    const res = await api.patch(`/api/problems/${old._id}/status`).send({ status: 'solved' });
    expect(res.body.solvedOn.slice(0, 10)).toBe(plainDate(-10));
  });

  test('23. PATCH status rejects other statuses, a bad id and an unknown id', async () => {
    const problem = await createProblem();
    for (const body of [{ status: 'attempted' }, { status: 'nope' }, {}]) {
      const res = await api.patch(`/api/problems/${problem._id}/status`).send(body);
      expect(res.status).toBe(400);
    }
    const badId = await api.patch('/api/problems/abc/status').send({ status: 'solved' });
    expect(badId.status).toBe(400);
    const unknown = await api
      .patch(`/api/problems/${new mongoose.Types.ObjectId()}/status`)
      .send({ status: 'solved' });
    expect(unknown.status).toBe(404);
  });

  test('24. PUT moving a todo to solved without a date gives it today; to todo removes the date', async () => {
    const todo = await createProblem({ title: 'Course Schedule', status: 'todo' });
    const solved = await api.put(`/api/problems/${todo._id}`).send({ status: 'solved' });
    expect(solved.status).toBe(200);
    expect(solved.body.solvedOn.slice(0, 10)).toBe(plainDate(0));

    const back = await api.put(`/api/problems/${todo._id}`).send({ status: 'todo' });
    expect(back.body.solvedOn).toBeUndefined();
  });

  test('25. PUT with solvedOn null on a solved problem is still an error', async () => {
    const problem = await createProblem();
    const res = await api.put(`/api/problems/${problem._id}`).send({ solvedOn: null });
    expect(res.status).toBe(400);
    expect(res.body.error.details.solvedOn).toBe('Solved date is required');
  });
});

describe('Problems API: stats with todo problems', () => {
  test('26. solved counts ignore todo, and "all" counts every status', async () => {
    await createProblem({ title: 'Solved easy array', topic: 'arrays', level: 'easy' });
    await createProblem({ title: 'Solved hard dp', topic: 'dp', level: 'hard' });
    await createProblem({ title: 'Todo medium array', topic: 'arrays', level: 'medium', status: 'todo' });
    await createProblem({ title: 'Todo easy tries', topic: 'tries', level: 'easy', status: 'todo' });
    await createProblem({ title: 'Tried graph', topic: 'graphs', level: 'hard', status: 'attempted' });

    const res = await api.get('/api/problems/stats');
    expect(res.status).toBe(200);
    expect(res.body.totalSolved).toBe(2);
    expect(res.body.byLevel).toEqual({ easy: 1, medium: 0, hard: 1 });
    expect(res.body.byTopic.arrays).toEqual({ easy: 1, medium: 0, hard: 0, total: 1 });
    expect(res.body.byTopic.tries.total).toBe(0);

    expect(res.body.all.total).toBe(5);
    expect(res.body.all.byLevel).toEqual({ easy: 2, medium: 1, hard: 2 });
    expect(res.body.all.byTopic.arrays).toBe(2);
    expect(res.body.all.byTopic.tries).toBe(1);
    expect(res.body.all.byTopic.graphs).toBe(1);
    expect(res.body.all.byTopic.greedy).toBe(0);
  });

  test('27. every topic, including the new ones, is in the stats; todo problems do not change the weakest topics', async () => {
    const empty = await api.get('/api/problems/stats');
    expect(Object.keys(empty.body.byTopic)).toEqual(TOPICS);
    expect(Object.keys(empty.body.all.byTopic)).toEqual(TOPICS);
    expect(TOPICS).toEqual(expect.arrayContaining(['2d-arrays', 'searching-sorting', 'backtracking', 'binary-search-trees', 'tries', 'bit-manipulation']));

    await createProblem({ title: 'Todo array', topic: 'arrays', status: 'todo' });
    const withTodo = await api.get('/api/problems/stats');
    expect(withTodo.body.weakestTopics).toEqual(empty.body.weakestTopics);
  });
});

describe('Problems API: page by page', () => {
  // 45 to-do problems saved at the same moment (like an imported sheet, but without numbers), and 2 solved ones.
  async function fillList() {
    const row = (i) => ({ user: testUser._id, title: `Problem ${i}`, topic: i < 25 ? 'arrays' : 'graphs', level: 'easy', status: 'todo' });
    await Problem.insertMany(Array.from({ length: 45 }, (_, i) => row(i)));
    await createProblem({ title: 'Solved today' });
    await createProblem({ title: 'Solved before', solvedOn: daysFromNow(-3) });
  }
  const page = async (query) => (await api.get(`/api/problems?${query}`)).body;

  test('28. the pages together are the whole list: same order, nothing twice, nothing missing', async () => {
    await fillList();
    const all = (await api.get('/api/problems')).body;
    const pages = [await page('page=1&limit=20'), await page('page=2&limit=20'), await page('page=3&limit=20')];

    expect(pages.map((p) => p.items.length)).toEqual([20, 20, 7]);
    expect(pages[1]).toMatchObject({ total: 47, page: 2, pages: 3 });
    expect(pages.flatMap((p) => p.items).map((p) => p._id)).toEqual(all.map((p) => p._id));
    expect(pages[0].items[0].title).toBe('Solved today');
    expect((await page('page=1')).items).toHaveLength(20); // the size when no limit is sent
  });

  test('29. the filters count too', async () => {
    await fillList();
    const graphs = await page('page=1&limit=5&topic=graphs&status=todo');
    expect(graphs).toMatchObject({ total: 20, page: 1, pages: 4 });
    expect(graphs.items).toHaveLength(5);
    expect(graphs.items.every((p) => p.topic === 'graphs')).toBe(true);
  });

  test('30. a page after the last one gives the last page; an empty list is one empty page', async () => {
    expect(await page('page=1')).toEqual({ items: [], total: 0, page: 1, pages: 1 });
    await fillList();
    const last = await page('page=99&limit=20');
    expect(last).toMatchObject({ total: 47, page: 3, pages: 3 });
    expect(last.items).toHaveLength(7);
  });

  test('31. page and limit must be whole numbers, and a page has at most 100 problems', async () => {
    for (const query of ['page=0', 'page=-1', 'page=1.5', 'page=abc', 'page=', 'page=1&limit=0', 'page=1&limit=101', 'page=1&limit=x']) {
      const res = await api.get(`/api/problems?${query}`);
      expect({ query, status: res.status }).toEqual({ query, status: 400 });
    }
    expect((await api.get('/api/problems?page=1&limit=100')).status).toBe(200);
  });
});
