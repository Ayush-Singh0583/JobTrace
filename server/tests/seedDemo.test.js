// Runs the real script behind "npm run seed:demo", on the TEST database.
const path = require('path');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);
const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs } = require('./authHelper');
const { plainDate } = require('./dateHelper');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Drive = require('../src/models/Drive');
const Problem = require('../src/models/Problem');

// The script reads MONGO_URI, so it gets the test database here. Its name does not end in "_dev", which is
// why the script needs the --allow-live flag.
const seed = () =>
  execFile('node', ['scripts/seedDemo.js', '--allow-live'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, MONGO_URI: testUri },
  });

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([User.init(), Drive.init(), Problem.init()]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

test('running it twice gives one fresh demo user, and leaves everybody else\'s data alone', async () => {
  const other = await loginAs(app);
  await other.api.post('/api/drives').send({ company: 'Acme', role: 'Intern', applyDeadline: plainDate(5) });
  await other.api.post('/api/problems').send({ title: 'Two Sum', topic: 'arrays', level: 'easy' });

  const countDemo = async () => {
    const demo = await User.findOne({ username: 'demo' });
    return [await User.countDocuments(), await Drive.countDocuments({ user: demo._id }), await Problem.countDocuments({ user: demo._id })];
  };
  await seed();
  const first = await countDemo();
  expect(first[0]).toBe(2);
  expect(first[1]).toBeGreaterThan(0);
  expect(first[2]).toBeGreaterThan(0);
  await seed();
  expect(await countDemo()).toEqual(first);

  expect((await other.api.get('/api/drives')).body).toHaveLength(1);
  expect((await other.api.get('/api/problems')).body).toHaveLength(1);
  expect(await Drive.countDocuments()).toBe(first[1] + 1); // nothing is left over from the first run
  expect(await Problem.countDocuments()).toBe(first[2] + 1);
});
