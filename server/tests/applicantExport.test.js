const mongoose = require('mongoose');
const { getTestUri } = require('./testDb');
const { loginAs, loginAsAdmin } = require('./authHelper');
const { plainDate } = require('./dateHelper');
const { csvCell, toCsv } = require('../src/utils/csv');

// Safety first: throws (and Jest stops) if the test database is missing or could be the real one.
const testUri = getTestUri();

const app = require('../src/app');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const Drive = require('../src/models/Drive');
const CampusDrive = require('../src/models/CampusDrive');
const Application = require('../src/models/Application');
const Profile = require('../src/models/Profile');
const ExportLog = require('../src/models/ExportLog');

jest.setTimeout(30000); // many requests to a remote test database


let admin;

async function makeCampusDrive(overrides = {}) {
  const created = await admin.api.post('/api/admin/campus-drives').send({
    company: 'Northwind',
    role: 'Software Engineer',
    applyDeadline: plainDate(10),
    ...overrides,
  });
  expect(created.status).toBe(201);
  const published = await admin.api.post(`/api/admin/campus-drives/${created.body._id}/publish`);
  expect(published.status).toBe(200);
  return published.body;
}

// A student with a complete profile who has applied to the drive.
let usnCounter = 100;
async function applied(campus, profile = {}, email) {
  const student = await loginAs(app, email);
  const saved = await student.api.put('/api/profile').send({
    fullName: 'Asha Rao',
    usn: `1RV23IS${++usnCounter}`, // every student has their own
    branch: 'ISE',
    phone: '9876543210',
    cgpa: 8.5,
    tenthPercent: 92.4,
    twelfthPercent: 88,
    ...profile,
  });
  expect(saved.status).toBe(200);
  const res = await student.api.post(`/api/campus-drives/${campus._id}/apply`);
  expect(res.status).toBe(201);
  return student;
}

// Reads a CSV text into rows of cells (handles quoted cells). Only for these tests.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const body = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && body[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else {
      cell += ch;
    }
  }
  return rows;
}

const exportCsv = (campus) => admin.api.get(`/api/admin/campus-drives/${campus._id}/export`);

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([Drive.init(), CampusDrive.init(), Application.init(), Profile.init(), ExportLog.init()]);
});

beforeEach(async () => {
  admin = await loginAsAdmin(app);
});

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Admin.deleteMany({}),
    Drive.deleteMany({}),
    CampusDrive.deleteMany({}),
    Application.deleteMany({}),
    Profile.deleteMany({}),
    ExportLog.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase(); // removes the whole TEST database
  }
  await mongoose.disconnect();
});

describe('the CSV helper (no database needed)', () => {
  test('1. a cell that starts with = + - @ tab or a carriage return gets a quote in front', () => {
    for (const bad of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1', '=HYPERLINK("http://x","y")']) {
      expect(csvCell(bad).replace(/^"/, '')[0]).toBe("'");
    }
    expect(csvCell('=1+1')).toBe("'=1+1");
    // Only the START matters: these are normal text.
    expect(csvCell('a=b')).toBe('a=b');
    expect(csvCell('Asha - Rao')).toBe('Asha - Rao');
    expect(csvCell('9876543210')).toBe('9876543210');
  });

  test('2. commas, quotes and line breaks are wrapped in quotes, and missing values are empty', () => {
    expect(csvCell('Rao, Asha')).toBe('"Rao, Asha"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(null)).toBe('');
    expect(csvCell(8.5)).toBe('8.5');
    expect(csvCell(0)).toBe('0');
    expect(toCsv(['A', 'B'], [['1', '=2']])).toBe("\uFEFFA,B\r\n1,'=2\r\n");
  });
});

describe('the applicant export', () => {
  test('3. the CSV has a header and one row per applicant, with the snapshot values', async () => {
    const campus = await makeCampusDrive();
    await applied(campus, { fullName: 'Asha Rao', usn: '1RV23IS001' }, 'asha@test.com');
    await applied(campus, { fullName: 'Bela Nair', usn: '1RV23IS002', cgpa: 9.25 }, 'bela@test.com');

    const res = await exportCsv(campus);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toBe('attachment; filename="applicants-northwind.csv"');
    const rows = parseCsv(res.text);
    expect(rows[0]).toEqual(['Full name', 'USN', 'Branch', 'Phone', 'Email', 'CGPA', '10th %', '12th %', 'Applied at']);
    expect(rows).toHaveLength(3);
    expect(rows[1].slice(0, 8)).toEqual(['Asha Rao', '1RV23IS001', 'ISE', '9876543210', 'asha@test.com', '8.5', '92.4', '88']);
    expect(rows[2].slice(0, 8)).toEqual(['Bela Nair', '1RV23IS002', 'ISE', '9876543210', 'bela@test.com', '9.25', '92.4', '88']);
    expect(new Date(rows[1][8]).toString()).not.toBe('Invalid Date');
    // The same people, in the same order, as the table on the page.
    const table = (await admin.api.get(`/api/admin/campus-drives/${campus._id}/applicants`)).body;
    expect(table.map((a) => a.fullName)).toEqual(rows.slice(1).map((r) => r[0]));
  });

  test('4. a name like =1+1 is exported as text, not as a formula', async () => {
    const campus = await makeCampusDrive();
    await applied(campus, { fullName: '=1+1' }, 'evil@test.com');
    await applied(campus, { fullName: '-2+3' }, 'evil2@test.com');
    // Branches come from a fixed list now, but an application from before that can hold any text.
    const setBranch = (email, branch) => Application.updateOne({ 'profileSnapshot.email': email }, { 'profileSnapshot.branch': branch });
    await setBranch('evil@test.com', '@SUM(A1)');
    await setBranch('evil2@test.com', '+CSE');
    await applied(campus, { fullName: 'Rao, "Asha"' }, 'comma@test.com');

    const text = (await exportCsv(campus)).text;
    const rows = parseCsv(text);
    expect(rows[1][0]).toBe("'=1+1");
    expect(rows[1][2]).toBe("'@SUM(A1)");
    expect(rows[2][0]).toBe("'-2+3");
    expect(rows[2][2]).toBe("'+CSE");
    expect(rows[3][0]).toBe('Rao, "Asha"'); // quoted correctly, nothing lost
    // No cell of the whole file starts with a formula character.
    for (const row of rows) {
      for (const cell of row) {
        expect(/^[=+\-@\t\r]/.test(cell)).toBe(false);
      }
    }
  });

  test('5. withdrawn students are not exported, and a student who only tracks is not either', async () => {
    const campus = await makeCampusDrive();
    const stays = await applied(campus, { fullName: 'Stays In' }, 'stays@test.com');
    const leaves = await applied(campus, { fullName: 'Leaves Early' }, 'leaves@test.com');
    const tracker = await loginAs(app, 'tracker@test.com');
    await tracker.api.post(`/api/campus-drives/${campus._id}/track`);
    await leaves.api.post(`/api/campus-drives/${campus._id}/withdraw`);

    const rows = parseCsv((await exportCsv(campus)).text);
    expect(rows.map((r) => r[0])).toEqual(['Full name', 'Stays In']);
    expect(stays.user.email).toBe('stays@test.com');
    expect(rows.flat().join('|')).not.toMatch(/Leaves Early|leaves@test\.com|tracker@test\.com/);
  });

  test('6. the file holds only the 9 columns: no user id, notes, stage or problem data', async () => {
    const campus = await makeCampusDrive();
    const student = await applied(campus, {}, 'asha@test.com');
    const mine = (await student.api.get('/api/drives')).body[0];
    await student.api.put(`/api/drives/${mine._id}`).send({ notes: 'private note about this drive' });
    await student.api.post('/api/problems').send({ title: 'Secret Problem', topic: 'arrays', level: 'easy' });

    const text = (await exportCsv(campus)).text;
    expect(parseCsv(text)[0]).toHaveLength(9);
    for (const secret of [student.user._id, 'private note', 'Secret Problem']) {
      expect(text).not.toContain(secret);
    }
  });

  test('7. a drive with no applicants exports just the header', async () => {
    const campus = await makeCampusDrive();
    const res = await exportCsv(campus);
    expect(res.status).toBe(200);
    expect(parseCsv(res.text)).toHaveLength(1);
  });

  test('8. an unknown drive is 404, a bad id is 400, and nothing is logged for them', async () => {
    expect((await admin.api.get(`/api/admin/campus-drives/${new mongoose.Types.ObjectId()}/export`)).status).toBe(404);
    expect((await admin.api.get('/api/admin/campus-drives/not-an-id/export')).status).toBe(400);
    expect(await ExportLog.countDocuments()).toBe(0);
  });

  test('9. the file name cannot be broken by the company name', async () => {
    const campus = await makeCampusDrive({ company: 'A "B"; C\r\nX-Evil: 1 / Ltd' });
    const res = await exportCsv(campus);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="applicants-[a-z0-9-]+\.csv"$/);
    expect(res.headers['x-evil']).toBeUndefined();
  });
});

describe('the export history', () => {
  test('10. each download is logged with the admin, the drive, the time and the number of students', async () => {
    const campus = await makeCampusDrive();
    await applied(campus, {}, 'a@test.com');
    await applied(campus, {}, 'b@test.com');
    expect((await admin.api.get(`/api/admin/campus-drives/${campus._id}/exports`)).body).toEqual([]);

    const before = Date.now();
    await exportCsv(campus);
    const log = await ExportLog.findOne({ campusDrive: campus._id }).lean();
    expect(String(log.admin)).toBe(admin.admin._id || admin.admin.id);
    expect(log.rowCount).toBe(2);
    expect(log.exportedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);

    const history = (await admin.api.get(`/api/admin/campus-drives/${campus._id}/exports`)).body;
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ adminName: 'Test Admin', rowCount: 2 });
    expect(Object.keys(history[0]).sort()).toEqual(['_id', 'adminName', 'exportedAt', 'rowCount']);
  });

  test('11. history is per drive, newest first, and records a later, smaller file', async () => {
    const one = await makeCampusDrive({ company: 'One Co' });
    const two = await makeCampusDrive({ company: 'Two Co' });
    const student = await applied(one, {}, 'a@test.com');
    await exportCsv(one);
    await student.api.post(`/api/campus-drives/${one._id}/withdraw`);
    await exportCsv(one);
    await exportCsv(two);

    const history = (await admin.api.get(`/api/admin/campus-drives/${one._id}/exports`)).body;
    expect(history.map((h) => h.rowCount)).toEqual([0, 1]); // newest first
    expect((await admin.api.get(`/api/admin/campus-drives/${two._id}/exports`)).body).toHaveLength(1);
  });

  test('12. no file is sent when the log cannot be saved', async () => {
    const campus = await makeCampusDrive();
    await applied(campus, {}, 'a@test.com');
    const spy = jest.spyOn(ExportLog, 'create').mockRejectedValueOnce(new Error('disk full'));
    const res = await exportCsv(campus);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.text).not.toMatch(/Full name/);
  });
});

describe('who can use it', () => {
  test('13. a student token cannot export or read the history, and an admin cannot read any user route', async () => {
    const campus = await makeCampusDrive();
    const student = await applied(campus, {}, 'asha@test.com');
    expect((await student.api.get(`/api/admin/campus-drives/${campus._id}/export`)).status).toBe(401);
    expect((await student.api.get(`/api/admin/campus-drives/${campus._id}/exports`)).status).toBe(401);
    expect(await ExportLog.countDocuments()).toBe(0);

    for (const path of ['/api/drives', '/api/drives/upcoming', '/api/campus-drives', '/api/profile', '/api/problems', '/api/problems/stats', '/api/auth/me']) {
      expect((await admin.api.get(path)).status).toBe(401);
    }
    // and no admin route lists students, profiles or a student's drives
    for (const path of ['/api/admin/users', '/api/admin/students', '/api/admin/profiles', '/api/admin/drives', '/api/admin/applications']) {
      expect((await admin.api.get(path)).status).toBe(404);
    }
  });

  test('14. one admin can see another admin\'s exports in the history', async () => {
    const campus = await makeCampusDrive();
    const other = await loginAsAdmin(app, 'second-office@test.com');
    await other.api.get(`/api/admin/campus-drives/${campus._id}/export`);
    const history = (await admin.api.get(`/api/admin/campus-drives/${campus._id}/exports`)).body;
    expect(history).toHaveLength(1);
    expect(history[0].adminName).toBe('Test Admin');
  });
});
