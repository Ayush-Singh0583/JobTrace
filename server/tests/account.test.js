// What a logged-in person can do with their own account: change the password or the email, or delete it all.
const mongoose = require('mongoose');
const request = require('supertest');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin, apiWithToken } = require('./authHelper');
const { plainDate } = require('./dateHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const Drive = require('../src/models/Drive');
const Problem = require('../src/models/Problem');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');
const Profile = require('../src/models/Profile');

const MODELS = [User, Admin, Drive, Problem, CampusDrive, Application, Profile];

const login = (body, base = '/api/auth') => request(app).post(`${base}/login`).send(body);
// A token only knows whole seconds, so this makes sure that the next one is really newer.
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all(MODELS.map((model) => model.init()));
});

afterEach(async () => {
  await Promise.all(MODELS.map((model) => model.deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('changing the password', () => {
  test('1. it needs the current password and a good new one, and says which of the two is wrong', async () => {
    const person = await loginAs(app);
    const change = (body) => person.api.post('/api/auth/change-password').send(body);

    // Wrong is 400 and not 401: a 401 means "log in again", and the page would throw the person out.
    const wrong = await change({ currentPassword: 'not-my-password', newPassword: 'new-password-1' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toEqual({ currentPassword: 'That is not your password' });

    const short = await change({ currentPassword: 'password123', newPassword: 'short' });
    expect(short.status).toBe(400);
    expect(short.body.error.details.newPassword).toMatch(/at least 8/);
    const same = await change({ currentPassword: 'password123', newPassword: 'password123' });
    expect(same.body.error.details.newPassword).toMatch(/different/);
    for (const bad of [undefined, {}, { currentPassword: { $gt: '' }, newPassword: 'new-password-1' }]) {
      expect((await change(bad)).status).toBe(400);
    }
    expect((await login({ username: person.user.username, password: 'password123' })).status).toBe(200); // still the old one
    expect((await request(app).post('/api/auth/change-password').send({})).status).toBe(401);
  });

  test('2. it logs out every other device; the answer has a new token for this one', async () => {
    const person = await loginAs(app);
    const { username } = person.user;
    await nextSecond();

    const res = await person.api.post('/api/auth/change-password').send({ currentPassword: 'password123', newPassword: 'new-password-1' });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['token']);
    expect((await person.api.get('/api/auth/me')).status).toBe(401); // the old token
    expect((await apiWithToken(app, res.body.token).get('/api/auth/me')).status).toBe(200);
    expect((await login({ username, password: 'password123' })).status).toBe(401);
    expect((await login({ username, password: 'new-password-1' })).status).toBe(200);
  });

  test('3. admins have their own route, and get an admin token back', async () => {
    const office = await loginAsAdmin(app);
    const student = await loginAs(app);
    const body = { currentPassword: 'adminpass123', newPassword: 'new-password-1' };
    expect((await student.api.post('/api/admin/auth/change-password').send(body)).status).toBe(401);

    const res = await office.api.post('/api/admin/auth/change-password').send(body);
    expect(res.status).toBe(200);
    expect((await apiWithToken(app, res.body.token).get('/api/admin/auth/me')).status).toBe(200);
    expect((await apiWithToken(app, res.body.token).get('/api/auth/me')).status).toBe(401);
    expect((await login({ username: office.admin.username, password: 'new-password-1' }, '/api/admin/auth')).status).toBe(200);
  });
});

describe('changing the email', () => {
  test('4. it needs the password and a valid email that is still free', async () => {
    const person = await loginAs(app, 'asha@test.com');
    await loginAs(app, 'taken@test.com');
    const change = (body) => person.api.put('/api/auth/email').send(body);

    const wrong = await change({ email: 'new@test.com', password: 'not-my-password' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toEqual({ password: 'That is not your password' });
    for (const email of ['not an email', '', undefined, { $gt: '' }]) {
      const bad = await change({ email, password: 'password123' });
      expect(bad.status).toBe(400);
      expect(Object.keys(bad.body.error.details)).toEqual(['email']);
    }
    const taken = await change({ email: 'Taken@Test.com', password: 'password123' });
    expect(taken.status).toBe(409);
    expect(taken.body.error.details.email).toMatch(/already exists/);
    expect((await User.findById(person.user._id)).email).toBe('asha@test.com');
  });

  test('5. the new email is saved in lower case, and works for logging in', async () => {
    const person = await loginAs(app, 'asha@test.com');
    const res = await person.api.put('/api/auth/email').send({ email: ' Asha.Rao@Test.com ', password: 'password123', username: 'hacker', name: 'Hacker' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'asha.rao@test.com', username: person.user.username, name: 'Test User' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect((await person.api.get('/api/auth/me')).body.user.email).toBe('asha.rao@test.com'); // still logged in
    expect((await login({ email: 'asha.rao@test.com', password: 'password123' })).status).toBe(200);
    expect((await login({ email: 'asha@test.com', password: 'password123' })).status).toBe(401);
  });
});

describe('deleting the account', () => {
  // A student with one of everything: a profile, an own drive, a problem, and an application to a campus drive.
  async function studentWithEverything(campus, email, usn) {
    const student = await loginAs(app, email);
    await student.api.put('/api/profile').send({
      fullName: 'Asha Rao', usn, branch: 'ISE', phone: '9876543210', cgpa: 8.5, tenthPercent: 92, twelfthPercent: 88,
    });
    await student.api.post('/api/drives').send({ company: 'Acme', role: 'Intern', applyDeadline: plainDate(5) });
    await student.api.post('/api/problems').send({ title: 'Two Sum', topic: 'arrays', level: 'easy' });
    expect((await student.api.post(`/api/campus-drives/${campus._id}/apply`)).status).toBe(201);
    return student;
  }

  async function setup() {
    const office = await loginAsAdmin(app);
    const { body: campus } = await office.api.post('/api/admin/campus-drives').send({ company: 'Northwind', role: 'Engineer', applyDeadline: plainDate(9) });
    await office.api.post(`/api/admin/campus-drives/${campus._id}/publish`);
    const student = await studentWithEverything(campus, 'asha@test.com', '1RV23IS001');
    const other = await studentWithEverything(campus, 'bela@test.com', '1RV23IS002');
    return { office, campus, student, other };
  }

  // How many documents of each kind this student has. A drive for the own one and one for the campus drive.
  async function countAll(person) {
    const user = person.user._id;
    return [
      await User.countDocuments({ _id: user }),
      await Profile.countDocuments({ user }),
      await Drive.countDocuments({ user }),
      await Problem.countDocuments({ user }),
      await Application.countDocuments({ user }),
    ];
  }

  test('6. it needs the password', async () => {
    const { student } = await setup();
    const remove = (body) => student.api.post('/api/auth/delete-account').send(body);
    const wrong = await remove({ password: 'not-my-password' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toEqual({ password: 'That is not your password' });
    expect((await remove()).status).toBe(400);
    expect(await countAll(student)).toEqual([1, 1, 2, 1, 1]);
  });

  test('7. it deletes everything of this student, and nothing of anybody else', async () => {
    const { office, campus, student, other } = await setup();
    const res = await student.api.post('/api/auth/delete-account').send({ password: 'password123' });
    expect(res.status).toBe(204);

    expect(await countAll(student)).toEqual([0, 0, 0, 0, 0]);
    expect(await countAll(other)).toEqual([1, 1, 2, 1, 1]);
    expect((await student.api.get('/api/auth/me')).status).toBe(401);
    const applicants = await office.api.get(`/api/admin/campus-drives/${campus._id}/applicants`);
    expect(applicants.body.map((a) => a.usn)).toEqual(['1RV23IS002']);
    expect((await loginAs(app, 'asha@test.com')).user.email).toBe('asha@test.com'); // the email is free again
  });

  test('8. when one part fails, nothing is deleted', async () => {
    const { student } = await setup();
    const spy = jest.spyOn(Problem, 'deleteMany').mockImplementationOnce(() => {
      throw new Error('the connection was lost');
    });
    try {
      expect((await student.api.post('/api/auth/delete-account').send({ password: 'password123' })).status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(await countAll(student)).toEqual([1, 1, 2, 1, 1]);
  });

  test('9. there is no such route for admins: they are made and removed from the terminal', async () => {
    const office = await loginAsAdmin(app);
    expect((await office.api.post('/api/admin/auth/delete-account').send({ password: 'adminpass123' })).status).toBe(404);
    expect((await office.api.put('/api/admin/auth/email').send({ email: 'x@test.com', password: 'adminpass123' })).status).toBe(404);
  });
});
