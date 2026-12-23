const request = require('supertest');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs } = require('./authHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Drive = require('../src/models/Drive');
const Problem = require('../src/models/Problem');

const goodUser = { username: 'Asha_Rao', name: 'Asha Rao', email: 'asha@example.com', password: 'password123' };

beforeAll(async () => {
  await mongoose.connect(testUri);
  await User.init(); // builds the unique username and email indexes
  await Drive.init(); // builds the user + company + role index before the tests use it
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

describe('register', () => {
  test('1. a valid registration returns 201 with a token and the user, and never the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(goodUser);
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.username).toBe('Asha_Rao'); // shown with the capitals that were typed
    expect(res.body.user.name).toBe('Asha Rao');
    expect(res.body.user.email).toBe('asha@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);

    // The password itself is not stored, only a bcrypt hash.
    const saved = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(saved.passwordHash).not.toBe('password123');
    expect(saved.passwordHash).toMatch(/^\$2[aby]\$10\$/); // 10 rounds
  });

  test('2. the email is saved in lower case and trimmed', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...goodUser, email: '  Asha@Example.COM ' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('asha@example.com');
  });

  test('3. a short password, bad username, bad email and short name return 400 with a message for each field', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'a b', name: 'A', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.username).toMatch(/3 to 30/);
    expect(res.body.error.details.name).toBeDefined();
    expect(res.body.error.details.email).toBeDefined();
    expect(res.body.error.details.password).toMatch(/at least 8/);
  });

  test('4. an empty body returns 400', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.details.password).toBeDefined();
    expect(res.body.error.details.email).toBeDefined();
  });

  test('5. registering the same email twice returns 409 (even with different capitals)', async () => {
    await request(app).post('/api/auth/register').send(goodUser);
    const again = await request(app)
      .post('/api/auth/register')
      .send({ ...goodUser, username: 'someone_else', email: 'ASHA@example.com' });
    expect(again.status).toBe(409);
    expect(again.body.error.details.email).toBeDefined();
  });

  test('5b. a username can only be used once, also with other capitals and in two requests at once', async () => {
    await request(app).post('/api/auth/register').send(goodUser);
    const again = await request(app)
      .post('/api/auth/register')
      .send({ ...goodUser, username: 'asha_rao', email: 'other@example.com' });
    expect(again.status).toBe(409);
    expect(again.body.error.details.username).toMatch(/already taken/);

    // Both pass the "is it taken?" check at the same moment: the unique index lets only one through.
    const both = await Promise.all(
      ['one@example.com', 'two@example.com'].map((email) =>
        request(app).post('/api/auth/register').send({ ...goodUser, username: 'same_name', email })
      )
    );
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});

describe('login and /me', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(goodUser);
  });

  test('6. the right username (any capitals) and password return 200 with a token and the user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ASHA_RAO', password: 'password123' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('asha@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('7. a wrong password returns 401, and an unknown username returns the very same 401', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: 'asha_rao', password: 'wrong-password' });
    const wrongUsername = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'password123' });

    expect(wrongPassword.status).toBe(401);
    expect(wrongUsername.status).toBe(401);
    expect(wrongUsername.body).toEqual(wrongPassword.body); // nobody can tell which part was wrong
  });

  test('8. login without a password, or without a username or email, returns 400', async () => {
    const login = (body) => request(app).post('/api/auth/login').send(body);
    expect((await login({ username: 'asha_rao' })).status).toBe(400);
    expect((await login({ email: 'asha@example.com' })).status).toBe(400);
    expect((await login({ password: 'password123' })).status).toBe(400);
    // An object instead of text must never reach the database as a query.
    expect((await login({ username: { $gt: '' }, password: 'password123' })).status).toBe(400);
    expect((await login({ email: { $gt: '' }, password: 'password123' })).status).toBe(400);
  });

  test('8b. the email is the other way to log in (any capitals), also for an account without a username', async () => {
    const login = (body) => request(app).post('/api/auth/login').send(body);
    const res = await login({ email: ' ASHA@Example.com ', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('Asha_Rao');

    // A wrong password and an unknown email look the same, like with usernames.
    const wrongPassword = await login({ email: 'asha@example.com', password: 'wrong-password' });
    const unknown = await login({ email: 'nobody@example.com', password: 'password123' });
    expect(wrongPassword.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrongPassword.body);

    // The two are never mixed up: an email in the username box is not an email login.
    expect((await login({ username: 'asha@example.com', password: 'password123' })).status).toBe(401);

    // Accounts made before usernames existed can still get in.
    await User.collection.updateOne({ email: 'asha@example.com' }, { $unset: { username: 1 } });
    expect((await login({ email: 'asha@example.com', password: 'password123' })).status).toBe(200);
  });

  test('9. GET /me with a good token returns the user; without one, or with a bad one, returns 401', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'asha_rao', password: 'password123' });

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Asha Rao');

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.token');
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBeDefined();
    expect(bad.body.error.details).toBeNull();
  });
});

describe('protected routes', () => {
  test('10. every drive, problem and prep route returns 401 without a token', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const calls = [
      request(app).get('/api/drives'),
      request(app).get('/api/drives/upcoming'),
      request(app).get(`/api/drives/${id}`),
      request(app).post('/api/drives').send({}),
      request(app).put(`/api/drives/${id}`).send({}),
      request(app).patch(`/api/drives/${id}/stage`).send({ stage: 'applied' }),
      request(app).delete(`/api/drives/${id}`),
      request(app).get(`/api/drives/${id}/prep`),
      request(app).get('/api/problems'),
      request(app).get('/api/problems/stats'),
      request(app).post('/api/problems').send({}),
      request(app).post('/api/problems/import').send({ rows: [] }),
      request(app).put(`/api/problems/${id}`).send({}),
      request(app).patch(`/api/problems/${id}/status`).send({ status: 'solved' }),
      request(app).delete(`/api/problems/${id}`),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(401);
      expect(res.body.error.message).toBeDefined();
    }
  });

  test('11. the health check stays open', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).not.toBe(401);
  });
});

describe('one user cannot see or change another user\'s data', () => {
  let a; // user A
  let b; // user B
  let drive; // belongs to A
  let problem; // belongs to A

  beforeEach(async () => {
    a = await loginAs(app, 'a@example.com');
    b = await loginAs(app, 'b@example.com');
    drive = (
      await a.api.post('/api/drives').send({ company: 'Acme Corp', role: 'SDE Intern', applyDeadline: '2030-01-15' })
    ).body;
    problem = (await a.api.post('/api/problems').send({ title: 'Two Sum', topic: 'arrays', level: 'easy' })).body;
  });

  test('12. the owner is set from the token, and a "user" in the body is ignored', async () => {
    const res = await b.api
      .post('/api/drives')
      .send({ company: 'Other Co', role: 'Intern', applyDeadline: '2030-01-15', user: a.user._id });
    expect(res.status).toBe(201);
    expect(res.body.user).toBe(b.user._id);
  });

  test('13. B cannot read A\'s drive: 404 on one, empty lists, nothing in upcoming or prep', async () => {
    expect((await b.api.get(`/api/drives/${drive._id}`)).status).toBe(404);
    expect((await b.api.get(`/api/drives/${drive._id}/prep`)).status).toBe(404);
    expect((await b.api.get('/api/drives')).body).toEqual([]);
    expect((await a.api.get('/api/drives')).body).toHaveLength(1); // A still sees it
  });

  test('14. B cannot edit A\'s drive (PUT or PATCH stage): 404, and the drive is unchanged', async () => {
    const put = await b.api.put(`/api/drives/${drive._id}`).send({ company: 'Hacked Inc' });
    const patch = await b.api.patch(`/api/drives/${drive._id}/stage`).send({ stage: 'applied' });
    expect(put.status).toBe(404);
    expect(patch.status).toBe(404);

    const after = (await a.api.get(`/api/drives/${drive._id}`)).body;
    expect(after.company).toBe('Acme Corp');
    expect(after.stage).toBe('interested');
  });

  test('15. B cannot delete A\'s drive: 404, and it is still there', async () => {
    expect((await b.api.delete(`/api/drives/${drive._id}`)).status).toBe(404);
    expect((await a.api.get(`/api/drives/${drive._id}`)).status).toBe(200);
  });

  test('16. B cannot read A\'s problems: empty list, empty stats', async () => {
    expect((await b.api.get('/api/problems')).body).toEqual([]);
    const stats = (await b.api.get('/api/problems/stats')).body;
    expect(stats.all.total).toBe(0);
    expect((await a.api.get('/api/problems')).body).toHaveLength(1);
  });

  test('17. B cannot edit A\'s problem (PUT or PATCH status): 404, and it is unchanged', async () => {
    const put = await b.api.put(`/api/problems/${problem._id}`).send({ title: 'Hacked' });
    const patch = await b.api.patch(`/api/problems/${problem._id}/status`).send({ status: 'todo' });
    expect(put.status).toBe(404);
    expect(patch.status).toBe(404);

    const after = (await a.api.get('/api/problems')).body[0];
    expect(after.title).toBe('Two Sum');
    expect(after.status).toBe('solved');
  });

  test('18. B cannot delete A\'s problem: 404, and it is still there', async () => {
    expect((await b.api.delete(`/api/problems/${problem._id}`)).status).toBe(404);
    expect((await a.api.get('/api/problems')).body).toHaveLength(1);
  });

  test('19. both users can have the same company + role, and the same problem title, but not twice each', async () => {
    const sameDrive = { company: 'Acme Corp', role: 'SDE Intern', applyDeadline: '2030-01-15' };
    expect((await b.api.post('/api/drives').send(sameDrive)).status).toBe(201);
    expect((await a.api.post('/api/drives').send(sameDrive)).status).toBe(409); // A already has it

    // Import skips a title only when the SAME user already has it.
    const row = { title: 'Two Sum', topic: 'arrays', level: 'easy', status: 'todo' };
    const forB = await b.api.post('/api/problems/import').send({ rows: [row] });
    expect(forB.body).toEqual({ added: 1, skipped: 0, errors: [] });
    const forA = await a.api.post('/api/problems/import').send({ rows: [row] });
    expect(forA.body).toEqual({ added: 0, skipped: 1, errors: [] });
  });

  test('20. the drive prep uses only the owner\'s problems', async () => {
    await b.api.post('/api/problems').send({ title: 'Course Schedule', topic: 'graphs', level: 'hard' });
    const prep = await a.api.get(`/api/drives/${drive._id}/prep`);
    expect(prep.status).toBe(200);
    const stats = (await a.api.get('/api/problems/stats')).body;
    expect(stats.all.total).toBe(1);
  });
});
