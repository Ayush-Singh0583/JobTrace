const request = require('supertest');
const bcrypt = require('bcryptjs');

// Tests sign tokens with a made-up secret, so they work without JWT_SECRET in .env.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret';
process.env.ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'test-only-admin-secret';
process.env.OTP_SECRET_KEY = process.env.OTP_SECRET_KEY || 'test-only-otp-key';

// Shared by the tests. Registers a user through the real API and gives back a small "api" object
// that works like supertest's request(app) but sends that user's token on every call:
//   const { api, user } = await loginAs(app, 'a@test.com');
//   const res = await api.get('/api/drives');
let counter = 0;
let usernameCounter = 0;

async function loginAs(app, email = `user${++counter}@test.com`) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: `student_${++usernameCounter}`, name: 'Test User', email, password: 'password123' });
  if (res.status !== 201) {
    throw new Error(`Could not register the test user: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const { token, user } = res.body;
  return { token, user, api: apiWithToken(app, token) };
}

// Like request(app), but every call sends "Authorization: Bearer <token>".
function apiWithToken(app, token) {
  const withToken = (method) => (url) => request(app)[method](url).set('Authorization', `Bearer ${token}`);
  return {
    get: withToken('get'),
    post: withToken('post'),
    put: withToken('put'),
    patch: withToken('patch'),
    delete: withToken('delete'),
  };
}

// Admins cannot register through the API (there is no such route), so the test creates one in the
// database, like scripts/createAdmin.js does, and then logs in through the real admin login.
let adminCounter = 0;
async function loginAsAdmin(app, email = `admin${++adminCounter}@test.com`) {
  const Admin = require('../src/models/Admin'); // loaded here so tests that never use it do not need it
  const username = `office_${++usernameCounter}`;
  await Admin.create({ username, name: 'Test Admin', email, passwordHash: await bcrypt.hash('adminpass123', 4) });
  const res = await request(app).post('/api/admin/auth/login').send({ username, password: 'adminpass123' });
  if (res.status !== 200) {
    throw new Error(`Could not log in the test admin: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { token: res.body.token, admin: res.body.admin, api: apiWithToken(app, res.body.token) };
}

module.exports = { loginAs, loginAsAdmin, apiWithToken };
