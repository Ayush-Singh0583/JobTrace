const request = require('supertest');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const Problem = require('../src/models/Problem');
const ProblemSet = require('../src/models/ProblemSet');

// Four questions, like a tiny version of the DSA sheet.
function items() {
  return [
    { number: 1, title: 'Two Sum', topic: 'arrays', level: 'easy', link: 'https://example.com/two-sum', companies: 'Acme', notes: 'use a map' },
    { number: 2, title: 'Valid Parentheses', topic: 'stack-queue', level: 'easy' },
    { number: 3, title: 'Merge Intervals', topic: 'arrays', level: 'medium' },
    { number: 4, title: 'Edit Distance', topic: 'dp', level: 'hard' },
  ];
}

let admin; // { api } logged in as an admin

// Creates a set through the admin API and returns it.
async function createSet(overrides = {}) {
  const res = await admin.api.post('/api/admin/sets').send({ name: 'Top 4 DSA', description: 'A small sheet', items: items(), ...overrides });
  expect(res.status).toBe(201);
  return res.body.set;
}

// The logged-in user's problems that came from a set.
async function myProblems(user) {
  const res = await user.api.get('/api/problems');
  expect(res.status).toBe(200);
  return res.body;
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Problem.init(); // builds the unique user + source.itemId index before the tests use it
});

beforeEach(async () => {
  admin = await loginAsAdmin(app);
});

afterEach(async () => {
  await User.deleteMany({});
  await Admin.deleteMany({});
  await Problem.deleteMany({});
  await ProblemSet.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('creating and editing a set', () => {
  test('1. a set is created unpublished, and bad rows are reported by row number while the good ones are kept', async () => {
    const res = await admin.api.post('/api/admin/sets').send({
      name: 'Top 80 DSA',
      items: [
        ...items(),
        { title: 'Bad Topic', topic: 'cooking', level: 'easy' }, // row 5
        { title: 'two sum', topic: 'arrays', level: 'easy' }, // row 6: same title as row 1
        { title: 'No Level', topic: 'arrays' }, // row 7
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.set.isPublished).toBe(false);
    expect(res.body.set.items).toHaveLength(4);
    expect(res.body.errors.map((e) => e.row)).toEqual([5, 6, 7]);
    expect(res.body.errors[0].message).toMatch(/Topic must be one of/);
    expect(res.body.errors[1].message).toMatch(/same title/);
    expect(res.body.errors[2].message).toMatch(/Level is required/);
  });

  test('2. a set needs a name of 2 to 80 characters, and the name must be new', async () => {
    expect((await admin.api.post('/api/admin/sets').send({ name: 'A', items: [] })).status).toBe(400);
    await createSet();
    const again = await admin.api.post('/api/admin/sets').send({ name: 'top 4 dsa', items: [] });
    expect(again.status).toBe(409);
  });

  test('3. list, view one (with the number of users), and edit name and description', async () => {
    await loginAs(app);
    await loginAs(app);
    const set = await createSet();

    const list = await admin.api.get('/api/admin/sets');
    expect(list.body).toHaveLength(1);
    expect(list.body[0].itemCount).toBe(4);
    expect(list.body[0].items).toBeUndefined(); // the list does not carry the items

    const one = await admin.api.get(`/api/admin/sets/${set._id}`);
    expect(one.body.items).toHaveLength(4);
    expect(one.body.usersTotal).toBe(2);

    const put = await admin.api.put(`/api/admin/sets/${set._id}`).send({ name: 'Renamed', description: 'New text' });
    expect(put.status).toBe(200);
    expect(put.body.name).toBe('Renamed');
    expect(put.body.description).toBe('New text');
  });

  test('4. add, edit and remove items, with the item rules checked', async () => {
    const set = await createSet();
    const base = `/api/admin/sets/${set._id}/items`;

    const added = await admin.api.post(base).send({ title: 'Number of Islands', topic: 'graphs', level: 'medium', number: 5 });
    expect(added.status).toBe(201);
    expect((await admin.api.post(base).send({ title: 'number of islands', topic: 'graphs', level: 'medium' })).status).toBe(409);
    expect((await admin.api.post(base).send({ title: 'X', topic: 'graphs', level: 'medium' })).status).toBe(400);
    expect((await admin.api.post(base).send({ title: 'Bad Link', topic: 'graphs', level: 'medium', link: 'ftp://x' })).status).toBe(400);

    const edited = await admin.api.put(`${base}/${added.body._id}`).send({ title: 'Number of Islands II', level: 'hard' });
    expect(edited.status).toBe(200);
    expect(edited.body.title).toBe('Number of Islands II');
    expect(edited.body.level).toBe('hard');
    expect(edited.body.topic).toBe('graphs'); // not sent, so unchanged

    expect((await admin.api.delete(`${base}/${added.body._id}`)).status).toBe(204);
    expect((await admin.api.delete(`${base}/${added.body._id}`)).status).toBe(404);
    const after = await admin.api.get(`/api/admin/sets/${set._id}`);
    expect(after.body.items).toHaveLength(4);
  });
});

describe('publishing', () => {
  test('5. publish creates a todo problem for every user, remembering where it came from', async () => {
    const users = [await loginAs(app), await loginAs(app), await loginAs(app)];
    const set = await createSet();

    const res = await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ users: 3, added: 12, skipped: 0 });
    expect(res.body.set.isPublished).toBe(true);

    for (const user of users) {
      const problems = await myProblems(user);
      expect(problems).toHaveLength(4);
      for (const p of problems) {
        expect(p.status).toBe('todo');
        expect(p.solvedOn).toBeUndefined(); // a todo has no date
        expect(p.source.setId.name).toBe('Top 4 DSA');
      }
      const two = problems.find((p) => p.title === 'Two Sum');
      expect(two).toMatchObject({ number: 1, topic: 'arrays', level: 'easy', link: 'https://example.com/two-sum', companies: 'Acme', notes: 'use a map' });
    }
  });

  test('6. publishing twice adds nothing new', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    const second = await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    expect(second.status).toBe(200);
    expect(second.body).toMatchObject({ users: 1, added: 0, skipped: 0 });
    expect(await myProblems(user)).toHaveLength(4);
    expect(await Problem.countDocuments()).toBe(4);
  });

  test('7. publishing again after adding an item only adds that item', async () => {
    const userA = await loginAs(app);
    const userB = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    await admin.api.post(`/api/admin/sets/${set._id}/items`).send({ title: 'Number of Islands', topic: 'graphs', level: 'medium', number: 5 });
    const again = await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    expect(again.body).toMatchObject({ users: 2, added: 2, skipped: 0 }); // one new item for each user

    for (const user of [userA, userB]) {
      const titles = (await myProblems(user)).map((p) => p.title).sort();
      expect(titles).toEqual(['Edit Distance', 'Merge Intervals', 'Number of Islands', 'Two Sum', 'Valid Parentheses']);
    }
  });

  test('8. a user\'s progress and edits survive a republish', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    const two = (await myProblems(user)).find((p) => p.title === 'Two Sum');
    const solved = await user.api.patch(`/api/problems/${two._id}/status`).send({ status: 'solved' });
    expect(solved.body.status).toBe('solved');
    await user.api.put(`/api/problems/${two._id}`).send({ notes: 'my own remark', minutesTaken: 12 });

    // The admin changes that item and publishes again.
    await admin.api.put(`/api/admin/sets/${set._id}/items/${set.items[0]._id}`).send({ notes: 'admin changed this' });
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    const after = (await myProblems(user)).find((p) => p._id === two._id);
    expect(after.status).toBe('solved');
    expect(after.solvedOn).toBe(solved.body.solvedOn);
    expect(after.notes).toBe('my own remark');
    expect(after.minutesTaken).toBe(12);
    expect(await myProblems(user)).toHaveLength(4);
  });

  test('9. a user who already has a problem with the same title (any capitals) is skipped for that item', async () => {
    const user = await loginAs(app);
    await user.api.post('/api/problems').send({ title: 'two sum', topic: 'arrays', level: 'easy', status: 'solved' });
    const set = await createSet();

    const res = await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    expect(res.body).toMatchObject({ users: 1, added: 3, skipped: 1 });

    const problems = await myProblems(user);
    expect(problems).toHaveLength(4);
    const mine = problems.find((p) => p.title === 'two sum');
    expect(mine.status).toBe('solved'); // untouched
    expect(mine.source).toBeUndefined(); // still the user's own problem, not tagged
  });

  test('10. editing an item later does not change what users already have', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    await admin.api.put(`/api/admin/sets/${set._id}/items/${set.items[0]._id}`).send({ title: 'Two Sum (renamed)', level: 'hard' });
    await admin.api.delete(`/api/admin/sets/${set._id}/items/${set.items[1]._id}`);

    const problems = await myProblems(user);
    expect(problems).toHaveLength(4); // the removed item is still there too
    const two = problems.find((p) => p.number === 1);
    expect(two.title).toBe('Two Sum');
    expect(two.level).toBe('easy');
  });

  test('11. an empty set cannot be published', async () => {
    const set = await createSet({ items: [] });
    expect((await admin.api.post(`/api/admin/sets/${set._id}/publish`)).status).toBe(400);
  });
});

describe('new users, unpublish and delete', () => {
  test('12. a new user gets every published set with auto-assign on, and nothing else', async () => {
    const auto = await createSet({ name: 'Auto set', autoAssignNewUsers: true });
    const manual = await createSet({
      name: 'Manual set',
      autoAssignNewUsers: false,
      items: [{ title: 'Climbing Stairs', topic: 'dp', level: 'easy' }],
    });
    const draft = await createSet({
      name: 'Draft set',
      autoAssignNewUsers: true,
      items: [{ title: 'Word Break', topic: 'dp', level: 'medium' }],
    });
    await admin.api.post(`/api/admin/sets/${auto._id}/publish`);
    await admin.api.post(`/api/admin/sets/${manual._id}/publish`);
    // "draft" stays unpublished, even though auto-assign is on

    const newUser = await loginAs(app); // registers AFTER publishing
    const titles = (await myProblems(newUser)).map((p) => p.title).sort();
    expect(titles).toEqual(['Edit Distance', 'Merge Intervals', 'Two Sum', 'Valid Parentheses']); // only "Auto set"
    expect(draft.isPublished).toBe(false);
  });

  test('13. unpublishing stops new accounts from getting it, but users keep their problems', async () => {
    const user = await loginAs(app);
    const set = await createSet({ autoAssignNewUsers: true });
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    const off = await admin.api.post(`/api/admin/sets/${set._id}/unpublish`);
    expect(off.body.isPublished).toBe(false);
    expect(await myProblems(user)).toHaveLength(4);

    const later = await loginAs(app);
    expect(await myProblems(later)).toHaveLength(0);
  });

  test('14. a set can only be deleted when it is not published, and users keep their problems', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    const blocked = await admin.api.delete(`/api/admin/sets/${set._id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.message).toMatch(/Unpublish/);

    await admin.api.post(`/api/admin/sets/${set._id}/unpublish`);
    expect((await admin.api.delete(`/api/admin/sets/${set._id}`)).status).toBe(204);
    expect((await admin.api.get(`/api/admin/sets/${set._id}`)).status).toBe(404);

    const problems = await myProblems(user);
    expect(problems).toHaveLength(4);
    expect(problems[0].source.setId).toBeNull(); // the set is gone, so there is no name to show
  });
});

describe('stats (counts only)', () => {
  test('15. users assigned, average percent solved, and the most and least solved items', async () => {
    const userA = await loginAs(app);
    const userB = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    // A solves Two Sum and Valid Parentheses (2 of 4 = 50%). B solves Two Sum only (1 of 4 = 25%).
    const solve = async (user, title) => {
      const p = (await myProblems(user)).find((x) => x.title === title);
      await user.api.patch(`/api/problems/${p._id}/status`).send({ status: 'solved' });
    };
    await solve(userA, 'Two Sum');
    await solve(userA, 'Valid Parentheses');
    await solve(userB, 'Two Sum');

    const res = await admin.api.get(`/api/admin/sets/${set._id}/stats`);
    expect(res.status).toBe(200);
    expect(res.body.usersAssigned).toBe(2);
    expect(res.body.averageSolvedPercent).toBe(38); // (50 + 25) / 2 = 37.5, rounded
    expect(res.body.mostSolved[0]).toMatchObject({ title: 'Two Sum', solvedBy: 2 });
    expect(res.body.mostSolved[1]).toMatchObject({ title: 'Valid Parentheses', solvedBy: 1 });
    expect(res.body.mostSolved).toHaveLength(4); // the set only has 4 items (the top 5 are cut at 5)
    expect(res.body.leastSolved[0].solvedBy).toBe(0);

    // Counts only: nothing that identifies a user is in the answer.
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/@test\.com|passwordHash|"user"|"email"/);
    expect(Object.keys(res.body).sort()).toEqual(['averageSolvedPercent', 'leastSolved', 'mostSolved', 'usersAssigned']);
  });

  test('16. a set nobody has yet has zero users and 0 percent; the overview has totals only', async () => {
    await loginAs(app);
    const set = await createSet();
    const stats = await admin.api.get(`/api/admin/sets/${set._id}/stats`);
    expect(stats.body).toMatchObject({ usersAssigned: 0, averageSolvedPercent: 0 });

    const overview = await admin.api.get('/api/admin/overview');
    expect(overview.body).toEqual({ students: 1, publishedDrives: 0, problemSets: 1, applications: 0 });
  });
});

describe('the user side', () => {
  test('17. the Problems list shows the set name, /problems/sets lists the sets, and ?set= filters', async () => {
    const user = await loginAs(app);
    await user.api.post('/api/problems').send({ title: 'My Own Problem', topic: 'graphs', level: 'easy' });
    const set = await createSet();
    const other = await createSet({ name: 'Other set', items: [{ title: 'Climbing Stairs', topic: 'dp', level: 'easy' }] });
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    await admin.api.post(`/api/admin/sets/${other._id}/publish`);

    expect(await myProblems(user)).toHaveLength(6);

    const sets = await user.api.get('/api/problems/sets');
    expect(sets.body.map((s) => s.name)).toEqual(['Other set', 'Top 4 DSA']);

    const filtered = await user.api.get(`/api/problems?set=${set._id}`);
    expect(filtered.body).toHaveLength(4);
    expect(filtered.body.every((p) => p.source.setId.name === 'Top 4 DSA')).toBe(true);

    expect((await user.api.get('/api/problems?set=not-an-id')).status).toBe(400);
  });

  test('18. another user\'s sets list is not affected, and a user with no sets gets an empty list', async () => {
    const userA = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    const userB = await loginAs(app, 'late@test.com'); // not auto-assigned
    expect((await userA.api.get('/api/problems/sets')).body).toHaveLength(1);
    expect((await userB.api.get('/api/problems/sets')).body).toEqual([]);
  });

  test('19. users can tick, edit and delete their own copies', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);
    const [first, second] = await myProblems(user);

    expect((await user.api.patch(`/api/problems/${first._id}/status`).send({ status: 'solved' })).body.status).toBe('solved');
    const edited = await user.api.put(`/api/problems/${second._id}`).send({ notes: 'mine' });
    expect(edited.status).toBe(200);
    expect(edited.body.source.setId.name).toBe('Top 4 DSA'); // the tag survives an edit
    expect((await user.api.delete(`/api/problems/${second._id}`)).status).toBe(204);
    expect(await myProblems(user)).toHaveLength(3);
  });

  test('20. a user cannot fake a source: it is ignored on create and on update', async () => {
    const user = await loginAs(app);
    const set = await createSet();
    const fake = { setId: set._id, itemId: new mongoose.Types.ObjectId().toString() };

    const created = await user.api.post('/api/problems').send({ title: 'Faker', topic: 'arrays', level: 'easy', source: fake });
    expect(created.status).toBe(201);
    expect(created.body.source).toBeUndefined();

    const updated = await user.api.put(`/api/problems/${created.body._id}`).send({ source: fake, notes: 'x' });
    expect(updated.status).toBe(200);
    expect(updated.body.source).toBeUndefined();
    expect((await user.api.get('/api/problems/sets')).body).toEqual([]);
  });

  test('21. one user\'s problems are never touched by another user\'s progress', async () => {
    const userA = await loginAs(app);
    const userB = await loginAs(app);
    const set = await createSet();
    await admin.api.post(`/api/admin/sets/${set._id}/publish`);

    const a = (await myProblems(userA))[0];
    expect((await userB.api.patch(`/api/problems/${a._id}/status`).send({ status: 'solved' })).status).toBe(404);
    expect((await myProblems(userA)).every((p) => p.status === 'todo')).toBe(true);
  });
});
