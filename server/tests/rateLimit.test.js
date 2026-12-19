const express = require('express');
const request = require('supertest');
const createAuthLimiter = require('../src/middleware/authLimiter');
const { AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MINUTES } = require('../src/config/constants');

// A tiny app with only the limiter and a fake login route. No database is needed.
function buildApp(limiter) {
  const app = express();
  app.post('/login', limiter, (req, res) => res.status(401).json({ error: { message: 'wrong', details: null } }));
  return app;
}

describe('login and register rate limit', () => {
  test('1. the numbers are 10 tries per 15 minutes', () => {
    expect(AUTH_RATE_LIMIT_MAX).toBe(10);
    expect(AUTH_RATE_LIMIT_WINDOW_MINUTES).toBe(15);
  });

  test('2. with a limit of 2, the 3rd request gets 429 in our error shape', async () => {
    const app = buildApp(createAuthLimiter({ max: 2, skipInTests: false }));

    expect((await request(app).post('/login')).status).toBe(401); // 1st: reaches the route
    expect((await request(app).post('/login')).status).toBe(401); // 2nd: still allowed
    const third = await request(app).post('/login');
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      error: { message: 'Too many attempts. Try again in a few minutes.', details: null },
    });
  });

  test('3. when NODE_ENV is "test" the normal limiter does nothing, so the other tests can log in freely', async () => {
    const app = buildApp(createAuthLimiter()); // the default: skipped in tests
    for (let i = 0; i < AUTH_RATE_LIMIT_MAX + 3; i++) {
      expect((await request(app).post('/login')).status).toBe(401);
    }
  });
});

describe('trust proxy', () => {
  // app.js reads NODE_ENV when it is first loaded, so each case loads a fresh copy of it.
  function loadAppWith(nodeEnv) {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = nodeEnv;
    try {
      let app;
      jest.isolateModules(() => {
        app = require('../src/app');
      });
      return app;
    } finally {
      process.env.NODE_ENV = before;
    }
  }

  test('4. trust proxy is on in production, so the limiter sees the real visitor address', () => {
    expect(loadAppWith('production').get('trust proxy')).toBe(1);
  });

  test('5. trust proxy is off everywhere else (no proxy on your own computer)', () => {
    expect(loadAppWith('test').get('trust proxy')).toBeFalsy();
    expect(loadAppWith('development').get('trust proxy')).toBeFalsy();
  });
});
