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
const Problem = require('../src/models/Problem');
const { MAX_IMPORT_ROWS } = require('../src/config/constants');

// A row as the client sends it after reading the CSV. Each test changes only what it needs.
function row(overrides = {}) {
  return { title: 'Maximum Subarray', topic: 'arrays', level: 'easy', status: 'solved', ...overrides };
}

function importRows(rows) {
  return api.post('/api/problems/import').send({ rows });
}

beforeAll(async () => {
  await mongoose.connect(testUri);
});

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

describe('POST /api/problems/import', () => {
  test('1. valid rows are added: solved rows get today, todo rows get no date, number/companies/notes are kept', async () => {
    const res = await importRows([
      row({ number: 3, companies: 'Amazon', notes: "use Kadane's Algorithm" }),
      row({ title: 'Course Schedule', topic: 'graphs', level: 'medium', status: 'todo', link: 'https://example.com/cs' }),
    ]);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ added: 2, skipped: 0, errors: [] });

    const solved = await Problem.findOne({ title: 'Maximum Subarray' });
    expect(solved.status).toBe('solved');
    expect(solved.solvedOn).toBeInstanceOf(Date);
    expect(solved.number).toBe(3);
    expect(solved.companies).toBe('Amazon');
    expect(solved.notes).toBe("use Kadane's Algorithm");

    const todo = await Problem.findOne({ title: 'Course Schedule' });
    expect(todo.status).toBe('todo');
    expect(todo.solvedOn).toBeUndefined();
  });

  test('2. a bad topic is reported in errors with its row number, and the good rows still go in', async () => {
    const res = await importRows([
      row({ title: 'Good one' }),
      row({ title: 'Bad topic', topic: 'cooking' }),
      row({ title: 'Another good one', topic: 'dp' }),
    ]);
    expect(res.status).toBe(200);
    expect(res.body.added).toBe(2);
    expect(res.body.skipped).toBe(0);
    expect(res.body.errors).toHaveLength(1);
    expect(res.body.errors[0].row).toBe(2);
    expect(res.body.errors[0].message).toMatch(/Topic must be one of/);
    expect(await Problem.countDocuments()).toBe(2);
  });

  test('3. a title that already exists is skipped, whatever its capital letters', async () => {
    await Problem.create({ user: testUser._id, title: 'Two Sum', topic: 'arrays', level: 'easy' });

    const res = await importRows([
      row({ title: 'two sum' }),
      row({ title: '  TWO SUM  ' }),
      row({ title: 'Three Sum' }),
    ]);
    expect(res.body).toEqual({ added: 1, skipped: 2, errors: [] });
    expect(await Problem.countDocuments()).toBe(2); // Two Sum (old) + Three Sum
  });

  test('4. the same title twice in one upload is added once and skipped once', async () => {
    const res = await importRows([row({ title: 'Climbing Stairs' }), row({ title: 'climbing stairs' })]);
    expect(res.body).toEqual({ added: 1, skipped: 1, errors: [] });
  });

  test('5. importing the same rows twice adds nothing the second time', async () => {
    const rows = [row({ title: 'A one' }), row({ title: 'A two' })];
    await importRows(rows);
    const second = await importRows(rows);
    expect(second.body).toEqual({ added: 0, skipped: 2, errors: [] });
  });

  test('6. every model rule is checked: missing title, bad level, bad link, long notes, bad number', async () => {
    const res = await importRows([
      row({ title: undefined }),
      row({ title: 'Bad level', level: 'impossible' }),
      row({ title: 'Bad link', link: 'ftp://nope' }),
      row({ title: 'Long notes', notes: 'x'.repeat(501) }),
      row({ title: 'Bad number', number: 'abc' }),
      'not an object',
    ]);
    expect(res.body.added).toBe(0);
    expect(res.body.errors.map((e) => e.row)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(res.body.errors[0].message).toMatch(/Title is required/);
    expect(res.body.errors[3].message).toMatch(/at most 500/);
    expect(res.body.errors[5].message).toBe('Row must be an object');
  });

  test('7. a date sent in a row is ignored: only the model decides the date', async () => {
    await importRows([row({ solvedOn: '2000-01-01' })]);
    const saved = await Problem.findOne();
    expect(saved.solvedOn.getUTCFullYear()).toBeGreaterThan(2000);
  });

  test('8. rows must be a non-empty array of at most 500', async () => {
    for (const body of [{}, { rows: 'x' }, { rows: [] }, undefined]) {
      const res = await api.post('/api/problems/import').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/at least one row/);
    }

    const tooMany = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => row({ title: `Problem ${i}` }));
    const res = await importRows(tooMany);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at most 500/);
    expect(await Problem.countDocuments()).toBe(0);
  });

  test('9. exactly 500 rows are accepted (the body is bigger than the default 100 kb limit)', async () => {
    const rows = Array.from({ length: MAX_IMPORT_ROWS }, (_, i) =>
      row({ title: `Problem number ${i}`, notes: 'n'.repeat(400), link: `https://example.com/${i}` })
    );
    const res = await importRows(rows);
    expect(res.status).toBe(200);
    expect(res.body.added).toBe(MAX_IMPORT_ROWS);
  });
});
