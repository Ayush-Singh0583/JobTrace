const crypto = require('crypto');
const request = require('supertest');
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin, apiWithToken } = require('./authHelper');
const { codeForStep, currentStep, findStep, toBase32 } = require('../src/utils/totp');
const { encrypt, decrypt } = require('../src/utils/secrets');
const { OTP_MAX_TRIES } = require('../src/config/constants');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');

jest.setTimeout(30000);

// What an authenticator app would show now (or some steps away). The setup uses up the current code, so the
// tests reset with the next one, which the server accepts too.
const codeNow = (secret, stepsAhead = 0) => codeForStep(secret, currentStep() + stepsAhead);

async function setUpCodes(person, password, base = '/api/auth') {
  const setup = await person.api.post(`${base}/otp/setup`).send({ password });
  expect(setup.status).toBe(200);
  const confirm = await person.api.post(`${base}/otp/confirm`).send({ code: codeNow(setup.body.secret) });
  expect(confirm.status).toBe(200);
  return setup.body.secret;
}

// The name an authenticator app shows: "otpauth://totp/JobTrace:asha%40JobTrace?secret=..." -> "JobTrace:asha@JobTrace"
const nameIn = (link) => decodeURIComponent(new URL(link).pathname.slice(1));

const reset = (body, base = '/api/auth') => request(app).post(`${base}/reset-password`).send(body);

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([User.init(), Admin.init()]);
});

afterEach(async () => {
  await Promise.all([User.deleteMany({}), Admin.deleteMany({})]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('the codes (no database needed)', () => {
  test('1. they match the official examples of RFC 6238, so any authenticator app agrees with us', () => {
    const secret = toBase32(Buffer.from('12345678901234567890'));
    const examples = { 59: '287082', 1111111109: '081804', 1234567890: '005924', 20000000000: '353130' };
    for (const [seconds, code] of Object.entries(examples)) {
      expect(codeForStep(secret, currentStep(seconds * 1000))).toBe(code);
    }
  });

  test('2. a code works one step early or late, not further away, and not twice', () => {
    const secret = toBase32(crypto.randomBytes(20));
    const now = Date.now();
    const step = currentStep(now);
    expect(findStep(secret, codeForStep(secret, step - 1), 0, now)).toBe(step - 1);
    expect(findStep(secret, codeForStep(secret, step + 1), 0, now)).toBe(step + 1);
    expect(findStep(secret, codeForStep(secret, step + 3), 0, now)).toBeNull();
    expect(findStep(secret, codeForStep(secret, step), step, now)).toBeNull(); // already used
    for (const bad of [undefined, 123456, '12345', 'abcdef', { $gt: '' }]) {
      expect(findStep(secret, bad, 0, now)).toBeNull();
    }
  });

  test('3. the secret is encrypted, and a changed copy is refused', () => {
    const saved = encrypt('MYSECRET');
    expect(saved).not.toContain('MYSECRET');
    expect(decrypt(saved)).toBe('MYSECRET');
    const [iv, tag] = saved.split('.');
    expect(() => decrypt([iv, tag, Buffer.from('EVILTEXT').toString('base64')].join('.'))).toThrow();
  });
});

describe('setting up the codes', () => {
  test('4. it needs the password and a correct first code, and the secret is never readable later', async () => {
    const person = await loginAs(app);
    expect((await person.api.post('/api/auth/otp/confirm').send({ code: '123456' })).status).toBe(400); // not started
    expect((await person.api.post('/api/auth/otp/setup').send({ password: 'wrong-password' })).status).toBe(400);
    expect((await request(app).post('/api/auth/otp/setup').send({ password: 'password123' })).status).toBe(401);

    const setup = await person.api.post('/api/auth/otp/setup').send({ password: 'password123' });
    expect(setup.body.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(setup.body.link).toContain(`secret=${setup.body.secret}`);
    expect((await person.api.get('/api/auth/me')).body.user.otpEnabled).toBe(false); // not until confirmed

    await person.api.post('/api/auth/otp/confirm').send({ code: codeNow(setup.body.secret) });
    const me = (await person.api.get('/api/auth/me')).body.user;
    expect(me.otpEnabled).toBe(true);
    expect(Object.keys(me).filter((key) => /^otp(?!Enabled)|password/i.test(key))).toEqual([]);
    const saved = await User.findById(person.user._id).select('+otpSecret');
    expect(saved.otpSecret).not.toContain(setup.body.secret);
  });

  // Microsoft Authenticator replaces an entry that has the same name, so a student and an admin with the
  // same username need different names in the app.
  test('4b. the name in the app says which site and which kind of account, and the link fits in the QR code', async () => {
    const username = 'u'.repeat(30); // the longest one allowed
    const student = await loginAs(app);
    const office = await loginAsAdmin(app);
    await User.updateOne({ _id: student.user._id }, { username });
    await Admin.updateOne({ _id: office.admin._id }, { username });
    const { link } = (await student.api.post('/api/auth/otp/setup').send({ password: 'password123' })).body;
    const { link: adminLink } = (await office.api.post('/api/admin/auth/otp/setup').send({ password: 'adminpass123' })).body;

    expect(nameIn(link)).toBe(`JobTrace:${username}@JobTrace`);
    expect(nameIn(adminLink)).toBe(`JobTrace:${username}@JobTrace-Admin`);
    expect(adminLink.length).toBeLessThanOrEqual(134); // what the QR code holds (client/src/utils/qrCode.js)
  });

  test('4c. an old account without a username gets the first part of its email as the name', async () => {
    const person = await loginAs(app, `${'a'.repeat(40)}@test.com`);
    await User.updateOne({ _id: person.user._id }, { $unset: { username: 1 } });
    const { link } = (await person.api.post('/api/auth/otp/setup').send({ password: 'password123' })).body;
    expect(nameIn(link)).toBe(`JobTrace:${'a'.repeat(30)}@JobTrace`);
  });
});

describe('resetting the password', () => {
  test('5. a good code changes the password, logs out every device and cannot be used again', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    const secret = await setUpCodes(person, 'password123');
    await User.updateOne({ _id: person.user._id }, { otpLastStep: 0 });
    // Pretend the login happened a few seconds ago (a token only knows whole seconds).
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const code = codeNow(secret);
    expect((await reset({ username, code, newPassword: 'new-password-1' })).status).toBe(200);
    expect((await person.api.get('/api/auth/me')).status).toBe(401); // the old token is dead

    const login = (password) => request(app).post('/api/auth/login').send({ username, password });
    expect((await login('password123')).status).toBe(401);
    const fresh = await login('new-password-1');
    expect(fresh.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${fresh.body.token}`)).status).toBe(200);

    expect((await reset({ username, code, newPassword: 'new-password-2' })).status).toBe(400);
  });

  test('5b. the email works in place of the username', async () => {
    const person = await loginAs(app, 'by.email@test.com');
    const secret = await setUpCodes(person, 'password123');
    await User.updateOne({ _id: person.user._id }, { otpLastStep: 0 });

    const body = { code: codeNow(secret), newPassword: 'new-password-1' };
    expect((await reset({ email: 'someone.else@test.com', ...body })).status).toBe(400);
    expect((await reset({ email: 'By.Email@test.com', ...body })).status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: 'by.email@test.com', password: 'new-password-1' });
    expect(login.status).toBe(200);
  });

  test('6. unknown username, no codes set up and a wrong code all give the same answer', async () => {
    const without = await loginAs(app);
    const withCodes = await loginAs(app);
    await setUpCodes(withCodes, 'password123');
    const answers = [];
    for (const username of ['nobody_here', without.user.username, withCodes.user.username]) {
      answers.push(await reset({ username, code: '000000', newPassword: 'new-password-1' }));
    }
    for (const answer of answers) {
      expect(answer.status).toBe(400);
      expect(answer.body).toEqual(answers[0].body);
    }
    const short = await reset({ username: 'nobody_here', code: '000000', newPassword: 'short' });
    expect(short.body.error.details.newPassword).toMatch(/at least 8/);
    expect((await reset({ username: { $gt: '' }, code: '000000', newPassword: 'new-password-1' })).status).toBe(400);
  });

  test('7. after too many wrong codes even the right one is refused, also when they come all at once', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    const secret = await setUpCodes(person, 'password123');
    await Promise.all(
      Array.from({ length: OTP_MAX_TRIES + 3 }, () => reset({ username, code: 'wrong!', newPassword: 'new-password-1' }))
    );
    expect((await User.findById(person.user._id).select('+otpTries')).otpTries).toBe(OTP_MAX_TRIES);
    expect((await reset({ username, code: codeNow(secret, 1), newPassword: 'new-password-1' })).status).toBe(400);

    // When the hour is over it works again.
    await User.updateOne({ _id: person.user._id }, { otpTriesResetAt: new Date(Date.now() - 1000) });
    expect((await reset({ username, code: codeNow(secret, 1), newPassword: 'new-password-1' })).status).toBe(200);
  });

  test('8. the same code sent twice at the same moment works once', async () => {
    const person = await loginAs(app);
    const secret = await setUpCodes(person, 'password123');
    const body = { username: person.user.username, code: codeNow(secret, 1), newPassword: 'new-password-1' };
    const results = await Promise.all([reset(body), reset(body)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  test('9. admins have their own codes, and a user code does nothing for an admin', async () => {
    const office = await loginAsAdmin(app);
    const secret = await setUpCodes(office, 'adminpass123', '/api/admin/auth');
    const body = { username: office.admin.username, code: codeNow(secret, 1), newPassword: 'new-password-1' };
    expect((await reset(body)).status).toBe(400); // the user route does not know this account
    expect((await reset(body, '/api/admin/auth')).status).toBe(200);
    const login = await request(app).post('/api/admin/auth/login').send({ username: body.username, password: 'new-password-1' });
    expect(login.status).toBe(200);
  });
});

// For a lost phone: 8 codes that each work once, instead of a code from the app.
describe('backup codes', () => {
  // Turns reset codes on and gives back the 8 backup codes, which are sent only this once.
  async function turnOn(person, password = 'password123', base = '/api/auth') {
    const setup = await person.api.post(`${base}/otp/setup`).send({ password });
    const confirm = await person.api.post(`${base}/otp/confirm`).send({ code: codeNow(setup.body.secret) });
    expect(confirm.status).toBe(200);
    return confirm.body;
  }
  const codesLeft = async (person) => (await person.api.get('/api/auth/me')).body.user.backupCodesLeft;

  test('10. turning codes on gives 8 different ones, and the database only has fingerprints of them', async () => {
    const person = await loginAs(app);
    expect(person.user.backupCodesLeft).toBe(0);
    const { otpEnabled, backupCodes } = await turnOn(person);
    expect(otpEnabled).toBe(true);
    expect(new Set(backupCodes).size).toBe(8);
    for (const code of backupCodes) expect(code).toMatch(/^[A-Z2-7]{5}-[A-Z2-7]{5}$/);

    const { user } = (await person.api.get('/api/auth/me')).body;
    expect(user.backupCodesLeft).toBe(8);
    expect(user.otpBackupCodes).toBeUndefined();
    const saved = JSON.stringify(await User.findById(person.user._id).select('+otpBackupCodes').lean());
    for (const code of backupCodes) {
      expect(saved).not.toContain(code);
      expect(saved).not.toContain(code.replace('-', ''));
    }
  });

  test('11. one resets the password, typed in any way, and works once', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    const { backupCodes } = await turnOn(person);
    const typed = ` ${backupCodes[3].toLowerCase().replace('-', ' ')} `;

    expect((await reset({ username, code: typed, newPassword: 'new-password-1' })).status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ username, password: 'new-password-1' });
    expect(login.status).toBe(200);
    expect(login.body.user.backupCodesLeft).toBe(7);
    expect((await reset({ username, code: backupCodes[3], newPassword: 'new-password-2' })).status).toBe(400);
    expect((await reset({ username, code: backupCodes[4], newPassword: 'new-password-2' })).status).toBe(200);
  });

  test('12. new ones need the password, and the old ones stop working', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    let { api } = person;
    const askNew = (password) => api.post('/api/auth/otp/backup-codes').send({ password });
    expect((await askNew('password123')).status).toBe(400); // reset codes are not on yet

    const { backupCodes: old } = await turnOn(person);
    const wrong = await askNew('not-my-password');
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toEqual({ password: 'That is not your password' });

    await reset({ username, code: old[0], newPassword: 'password123' }); // 7 left, and every device is logged out
    const login = await request(app).post('/api/auth/login').send({ username, password: 'password123' });
    api = apiWithToken(app, login.body.token);
    expect(await codesLeft({ api })).toBe(7);
    const fresh = await askNew('password123');
    expect(fresh.status).toBe(200);
    expect(fresh.body.backupCodes).toHaveLength(8);
    expect(await codesLeft({ api })).toBe(8);
    expect((await reset({ username, code: old[1], newPassword: 'new-password-1' })).status).toBe(400);
    expect((await reset({ username, code: fresh.body.backupCodes[0], newPassword: 'new-password-1' })).status).toBe(200);
  });

  test('13. a wrong one counts as a try, like a wrong code from the app', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    const { backupCodes } = await turnOn(person);
    for (let i = 0; i < OTP_MAX_TRIES; i++) {
      expect((await reset({ username, code: 'AAAAA-AAAAA', newPassword: 'new-password-1' })).status).toBe(400);
    }
    expect((await reset({ username, code: backupCodes[0], newPassword: 'new-password-1' })).status).toBe(400);
    expect(await codesLeft(person)).toBe(8); // it was refused, so it is not used up
  });

  test('14. the same one sent twice at the same moment works once', async () => {
    const person = await loginAs(app);
    const { backupCodes } = await turnOn(person);
    const body = { username: person.user.username, code: backupCodes[0], newPassword: 'new-password-1' };
    const results = await Promise.all([reset(body), reset(body)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const saved = await User.findById(person.user._id).select('+otpBackupCodes');
    expect(saved.otpBackupCodes).toHaveLength(7);
    expect(saved.backupCodesLeft).toBe(7);
  });

  test('14b. confirming twice at the same moment gives one list of codes, not two', async () => {
    const person = await loginAs(app);
    const setup = await person.api.post('/api/auth/otp/setup').send({ password: 'password123' });
    const confirm = () => person.api.post('/api/auth/otp/confirm').send({ code: codeNow(setup.body.secret) });
    const results = await Promise.all([confirm(), confirm()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const { backupCodes } = results.find((r) => r.status === 200).body;
    const body = { username: person.user.username, code: backupCodes[7], newPassword: 'new-password-1' };
    expect((await reset(body)).status).toBe(200);
  });

  test('15. admins have their own', async () => {
    const office = await loginAsAdmin(app);
    const { username } = office.admin;
    const { backupCodes } = await turnOn(office, 'adminpass123', '/api/admin/auth');
    const body = { username, code: backupCodes[0], newPassword: 'new-password-1' };
    expect((await reset(body)).status).toBe(400); // the student route does not know this account
    expect((await reset(body, '/api/admin/auth')).status).toBe(200);
    const login = await request(app).post('/api/admin/auth/login').send({ username, password: 'new-password-1' });
    expect(login.body.admin.backupCodesLeft).toBe(7);
  });
});
