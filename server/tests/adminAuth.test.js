const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');

beforeAll(async () => {
  await mongoose.connect(testUri);
});

afterEach(async () => {
  await User.deleteMany({});
  await Admin.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('admin login', () => {
  test('1. the right username and password return a token and the admin, never the password hash', async () => {
    const { admin, token } = await loginAsAdmin(app, 'boss@example.com');
    expect(typeof token).toBe('string');
    expect(admin.email).toBe('boss@example.com');
    expect(admin.passwordHash).toBeUndefined();

    // The token says "admin" in its audience claim.
    expect(jwt.decode(token).aud).toBe('admin');
  });

  test('2. a wrong password and an unknown username give the very same 401', async () => {
    const { admin } = await loginAsAdmin(app, 'boss@example.com');
    const wrongPassword = await request(app).post('/api/admin/auth/login').send({ username: admin.username, password: 'nope-nope-1' });
    const wrongUsername = await request(app).post('/api/admin/auth/login').send({ username: 'nobody', password: 'adminpass123' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongUsername.status).toBe(401);
    expect(wrongUsername.body).toEqual(wrongPassword.body);
  });

  test('3. login without a password, or without a username or email, returns 400', async () => {
    expect((await request(app).post('/api/admin/auth/login').send({ username: 'boss' })).status).toBe(400);
    expect((await request(app).post('/api/admin/auth/login').send({ password: 'adminpass123' })).status).toBe(400);
  });

  test('3b. an admin can also log in with the email, but only on the admin login', async () => {
    const { admin } = await loginAsAdmin(app, 'boss@example.com');
    const byEmail = { email: 'Boss@Example.com', password: 'adminpass123' };
    const res = await request(app).post('/api/admin/auth/login').send(byEmail);
    expect(res.status).toBe(200);
    expect(res.body.admin._id).toBe(admin._id);
    expect((await request(app).post('/api/auth/login').send(byEmail)).status).toBe(401); // not a user
  });

  test('4. GET /me works with an admin token and not without one', async () => {
    const { api } = await loginAsAdmin(app, 'boss@example.com');
    const me = await api.get('/api/admin/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.admin.email).toBe('boss@example.com');
    expect((await request(app).get('/api/admin/auth/me')).status).toBe(401);
  });

  test('5. there is no admin register route: nobody can create an admin through the API', async () => {
    const body = { name: 'Mallory', email: 'm@example.com', password: 'password123' };
    // Without a token the admin guard answers first (401). With an admin token, the route simply does not exist.
    expect((await request(app).post('/api/admin/auth/register').send(body)).status).toBe(401);
    const { api } = await loginAsAdmin(app);
    expect((await api.post('/api/admin/auth/register').send(body)).status).toBe(404);
    expect(await Admin.countDocuments({ email: 'm@example.com' })).toBe(0);
  });
});

describe('user tokens and admin tokens do not cross over', () => {
  test('6. a USER token gets 401 on the admin routes', async () => {
    const { api } = await loginAs(app, 'u@example.com');
    for (const path of ['/api/admin/auth/me', '/api/admin/overview', '/api/admin/sets', '/api/admin/campus-drives']) {
      expect((await api.get(path)).status).toBe(401);
    }
    expect((await api.post('/api/admin/sets').send({ name: 'Sneaky set' })).status).toBe(401);
  });

  test('7. an ADMIN token gets 401 on the user routes', async () => {
    const { api } = await loginAsAdmin(app);
    for (const path of ['/api/auth/me', '/api/drives', '/api/drives/upcoming', '/api/campus-drives', '/api/profile', '/api/problems', '/api/problems/stats', '/api/problems/sets']) {
      expect((await api.get(path)).status).toBe(401);
    }
    expect((await api.post('/api/problems').send({ title: 'Two Sum', topic: 'arrays', level: 'easy' })).status).toBe(401);
  });

  test('8. even a token signed with the other secret is refused (wrong signature or wrong audience)', async () => {
    const user = await User.create({ username: 'asha', name: 'Asha', email: 'a@example.com', passwordHash: 'x' });
    const admin = await Admin.create({ username: 'boss', name: 'Boss', email: 'b@example.com', passwordHash: 'x' });
    const bearer = (token) => ({ Authorization: `Bearer ${token}` });

    // A token with the user's secret that CLAIMS to be an admin token: requireAdmin checks the
    // signature with the admin secret, so no.
    const forgedAdmin = jwt.sign({}, process.env.JWT_SECRET, { subject: String(admin._id), audience: 'admin' });
    expect((await request(app).get('/api/admin/auth/me').set(bearer(forgedAdmin))).status).toBe(401);

    // A token with the admin secret but no audience: not an admin token either.
    const noAudience = jwt.sign({}, process.env.ADMIN_JWT_SECRET, { subject: String(admin._id) });
    expect((await request(app).get('/api/admin/auth/me').set(bearer(noAudience))).status).toBe(401);

    // If the two secrets were ever the same text, a token with audience "admin" is still refused
    // on user routes. (Simulated here: signed with the USER secret, with the admin audience.)
    const adminAudienceUserSecret = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), audience: 'admin' });
    expect((await request(app).get('/api/auth/me').set(bearer(adminAudienceUserSecret))).status).toBe(401);

    // A plain user token, of course, works on user routes.
    const normal = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id) });
    expect((await request(app).get('/api/auth/me').set(bearer(normal))).status).toBe(200);
  });

  test('9. admins have no way to read user data: there are no such admin routes', async () => {
    const { api } = await loginAsAdmin(app);
    for (const path of ['/api/admin/users', '/api/admin/drives', '/api/admin/problems', '/api/admin/users/1']) {
      expect((await api.get(path)).status).toBe(404);
    }
  });

  test('10. every admin route except login needs an admin token', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const calls = [
      request(app).get('/api/admin/overview'),
      request(app).get('/api/admin/sets'),
      request(app).post('/api/admin/sets').send({}),
      request(app).get(`/api/admin/sets/${id}`),
      request(app).put(`/api/admin/sets/${id}`).send({}),
      request(app).delete(`/api/admin/sets/${id}`),
      request(app).post(`/api/admin/sets/${id}/items`).send({}),
      request(app).put(`/api/admin/sets/${id}/items/${id}`).send({}),
      request(app).delete(`/api/admin/sets/${id}/items/${id}`),
      request(app).post(`/api/admin/sets/${id}/publish`),
      request(app).post(`/api/admin/sets/${id}/unpublish`),
      request(app).get(`/api/admin/sets/${id}/stats`),
      request(app).get('/api/admin/campus-drives'),
      request(app).post('/api/admin/campus-drives').send({}),
      request(app).get(`/api/admin/campus-drives/${id}`),
      request(app).put(`/api/admin/campus-drives/${id}`).send({}),
      request(app).delete(`/api/admin/campus-drives/${id}`),
      request(app).post(`/api/admin/campus-drives/${id}/publish`),
      request(app).post(`/api/admin/campus-drives/${id}/close`),
      request(app).post(`/api/admin/campus-drives/${id}/cancel`),
      request(app).post(`/api/admin/campus-drives/${id}/archive`),
      request(app).get(`/api/admin/campus-drives/${id}/stats`),
      request(app).get(`/api/admin/campus-drives/${id}/applicants`),
      request(app).get(`/api/admin/campus-drives/${id}/export`),
      request(app).get(`/api/admin/campus-drives/${id}/exports`),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(401);
    }
  });
});
