const request = require('supertest');

// Tests sign tokens with a made-up secret, so they work without JWT_SECRET in .env.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret';

// Shared by the tests. Registers a user through the real API and gives back a small "api" object
// that works like supertest's request(app) but sends that user's token on every call:
//   const { api, user } = await loginAs(app, 'a@test.com');
//   const res = await api.get('/api/drives');
let counter = 0;

async function loginAs(app, email = `user${++counter}@test.com`) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'password123' });
  if (res.status !== 201) {
    throw new Error(`Could not register the test user: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const { token, user } = res.body;
  const withToken = (method) => (url) => request(app)[method](url).set('Authorization', `Bearer ${token}`);

  return {
    token,
    user,
    api: {
      get: withToken('get'),
      post: withToken('post'),
      put: withToken('put'),
      patch: withToken('patch'),
      delete: withToken('delete'),
    },
  };
}

module.exports = { loginAs };
