const express = require('express');
const request = require('supertest');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');
const createAuthLimiter = require('../src/middleware/authLimiter');
const createAccountLimiter = require('../src/middleware/accountLimiter');
const mainApp = require('../src/app');
const { startsWithZeroBits } = require('../src/utils/humanCheck');
const {
  AUTH_RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MINUTES,
  REGISTER_RATE_LIMIT_MAX,
  WRONG_PASSWORDS_MAX,
} = require('../src/config/constants');

// A tiny app with only the limiter and a fake login route. No database is needed.
function buildApp(limiter) {
  const app = express();
  app.post('/login', limiter, (req, res) => res.status(401).json({ error: { message: 'wrong', details: null } }));
  return app;
}

describe('login and register rate limit', () => {
  // A whole campus can share one address, so that limit is high. Guessing one person's password is stopped
  // by the limit per account.
  test('1. the numbers per 15 minutes: 100 logins and 30 new accounts per address, 10 wrong passwords per account', () => {
    expect(AUTH_RATE_LIMIT_WINDOW_MINUTES).toBe(15);
    expect(AUTH_RATE_LIMIT_MAX).toBe(100);
    expect(REGISTER_RATE_LIMIT_MAX).toBe(30);
    expect(WRONG_PASSWORDS_MAX).toBe(10);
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

// On Render every request arrives through other computers (proxies) whose addresses keep changing. The
// limiter must count per VISITOR, and nobody may get extra tries by faking an address.
describe('who is counted', () => {
  afterEach(() => {
    delete process.env.RENDER;
  });

  const tryLogin = (app, headers) => request(app).post('/login').set(headers);

  test('4. on Render the count follows the visitor address from Cloudflare, whatever the proxies say', async () => {
    process.env.RENDER = 'true';
    const app = buildApp(createAuthLimiter({ max: 2, skipInTests: false }));
    const visitorA = { 'CF-Connecting-IP': '198.51.100.1' };

    expect((await tryLogin(app, { ...visitorA, 'X-Forwarded-For': '10.0.0.1' })).status).toBe(401);
    expect((await tryLogin(app, { ...visitorA, 'X-Forwarded-For': '10.0.0.2' })).status).toBe(401);
    expect((await tryLogin(app, { ...visitorA, 'X-Forwarded-For': '10.0.0.3' })).status).toBe(429);
    // Someone else is not locked out by visitor A.
    expect((await tryLogin(app, { 'CF-Connecting-IP': '198.51.100.2' })).status).toBe(401);
  });

  test('5. anywhere else that header is ignored, because anybody could fake it', async () => {
    const app = buildApp(createAuthLimiter({ max: 2, skipInTests: false }));
    expect((await tryLogin(app, { 'CF-Connecting-IP': '198.51.100.1' })).status).toBe(401);
    expect((await tryLogin(app, { 'CF-Connecting-IP': '198.51.100.2' })).status).toBe(401);
    expect((await tryLogin(app, { 'CF-Connecting-IP': '198.51.100.3' })).status).toBe(429);
  });
});

describe('wrong passwords per account', () => {
  const TOO_MANY = { error: { message: 'Too many wrong passwords for this account. Try again in 15 minutes.', details: null } };

  // A fake login: the password "right" works. A request with X-User counts as already logged in.
  function buildLogin(max) {
    const app = express();
    app.use(express.json());
    app.use((req, res, next) => {
      if (req.get('X-User')) req.user = { _id: req.get('X-User') };
      next();
    });
    app.post('/login', createAccountLimiter({ max, skipInTests: false }), (req, res) => {
      res.status(req.body.password === 'right' ? 200 : 401).json({});
    });
    return (body, headers = {}) => request(app).post('/login').set(headers).send(body);
  }

  test('8. after too many wrong ones the account is closed for a while, whoever asks and however the name is typed', async () => {
    const login = buildLogin(2);
    expect((await login({ username: 'asha', password: 'guess 1' })).status).toBe(401);
    expect((await login({ username: ' ASHA ', password: 'guess 2' })).status).toBe(401);
    const third = await login({ username: 'Asha', password: 'right' });
    expect(third.status).toBe(429);
    expect(third.body).toEqual(TOO_MANY);
    expect((await login({ username: 'bela', password: 'right' })).status).toBe(200); // nobody else is affected
  });

  test('9. a right password does not count, so a normal person never gets there', async () => {
    const login = buildLogin(2);
    for (let i = 0; i < 5; i++) expect((await login({ email: 'asha@test.com', password: 'right' })).status).toBe(200);
    expect((await login({ email: 'asha@test.com', password: 'guess' })).status).toBe(401);
    expect((await login({ email: 'asha@test.com', password: 'right' })).status).toBe(200);
  });

  test('10. for someone who is logged in, their own account counts, whatever the body says', async () => {
    const login = buildLogin(2);
    await login({ username: 'a' }, { 'X-User': 'id-1' });
    await login({ username: 'b' }, { 'X-User': 'id-1' });
    expect((await login({ username: 'c' }, { 'X-User': 'id-1' })).status).toBe(429);
    expect((await login({ username: 'a' }, { 'X-User': 'id-2' })).status).toBe(401);
  });

  // The limits do nothing in the test suite, so this turns them on for a moment to see that the real routes
  // have them. The login also needs a solved puzzle for every try then.
  test('11. the real routes use it: both logins, and every place that asks for the password again', async () => {
    await mongoose.connect(getTestUri());
    const before = process.env.NODE_ENV;
    try {
      const [student, office] = [await loginAs(mainApp), await loginAsAdmin(mainApp)];
      process.env.NODE_ENV = 'development';

      const wrongLogin = async (base, username) => {
        const { puzzle, bits } = (await request(mainApp).get('/api/human-check')).body;
        let n = 0;
        while (!startsWithZeroBits(crypto.createHash('sha256').update(`${puzzle}.${n}`).digest(), bits)) n += 1;
        return request(mainApp).post(`${base}/login`).set('X-Human-Check', `${puzzle}.${n}`).send({ username, password: 'guess' });
      };
      for (const [base, username] of [['/api/auth', student.user.username], ['/api/admin/auth', office.admin.username]]) {
        const statuses = [];
        for (let i = 0; i <= WRONG_PASSWORDS_MAX; i++) statuses.push((await wrongLogin(base, username)).status);
        expect(statuses).toEqual([...Array(WRONG_PASSWORDS_MAX).fill(401), 429]);
      }

      // One count for all of these together: otherwise each of them would give 10 more guesses.
      const wrong = { password: 'guess', currentPassword: 'guess', newPassword: 'new-password-1', email: 'new@test.com' };
      const asks = {
        student: [student.api.post, '/api/auth', ['/otp/setup', '/otp/backup-codes', '/change-password', '/delete-account']],
        office: [office.api.post, '/api/admin/auth', ['/otp/setup', '/otp/backup-codes', '/change-password']],
      };
      for (const [post, base, paths] of Object.values(asks)) {
        for (let i = 0; i < WRONG_PASSWORDS_MAX; i++) {
          expect((await post(`${base}${paths[i % paths.length]}`).send(wrong)).status).toBe(400);
        }
        for (const path of paths) expect((await post(`${base}${path}`).send(wrong)).body).toEqual(TOO_MANY);
      }
      expect((await student.api.put('/api/auth/email').send(wrong)).body).toEqual(TOO_MANY);
    } finally {
      process.env.NODE_ENV = before;
      await mongoose.connection.dropDatabase(); // removes the whole TEST database
      await mongoose.disconnect();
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

  test('6. trust proxy is on in production, for a host with one proxy in front', () => {
    expect(loadAppWith('production').get('trust proxy')).toBe(1);
  });

  test('7. trust proxy is off everywhere else (no proxy on your own computer)', () => {
    expect(loadAppWith('test').get('trust proxy')).toBeFalsy();
    expect(loadAppWith('development').get('trust proxy')).toBeFalsy();
  });
});
