// The app has two sections: the drive tracker and the DSA practice log.
// This test reads the source files (it does not start the app or touch the database) and checks
// that the two sections do not import each other. There are two allowed meeting points:
// controllers/prepController.js, which serves GET /api/drives/:id/prep, and
// controllers/accountController.js, which deletes a whole account.
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');

const DRIVE_FILES = ['models/Drive.js', 'controllers/driveController.js', 'routes/driveRoutes.js'];
const PROBLEM_FILES = [
  'models/Problem.js',
  'controllers/problemController.js',
  'routes/problemRoutes.js',
  'utils/prep.js', // the scoring rules belong to the practice log
];
// Files that are allowed to know about both sections.
const MAY_TOUCH_BOTH = ['controllers/prepController.js', 'controllers/accountController.js', 'app.js'];

// All .js files under src, as paths like "models/Drive.js".
function listFiles(dir = SRC) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full);
    return entry.name.endsWith('.js') ? [path.relative(SRC, full)] : [];
  });
}

// The project files this file requires, as paths like "models/Problem.js".
// Only relative requires count ('./x', '../x'); packages like express are ignored.
function localRequires(file) {
  const code = fs.readFileSync(path.join(SRC, file), 'utf8');
  const found = [];
  for (const match of code.matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const target = path.join(path.dirname(file), match[1]);
    found.push(target.endsWith('.js') ? target : `${target}.js`);
  }
  return found;
}

describe('drive code and problem code stay separate', () => {
  test('the files we check exist (so a rename cannot silently skip the test)', () => {
    const files = listFiles();
    for (const file of [...DRIVE_FILES, ...PROBLEM_FILES, ...MAY_TOUCH_BOTH, 'routes/prepRoutes.js']) {
      expect(files).toContain(file);
    }
  });

  test('drive files do not import problem files', () => {
    for (const file of DRIVE_FILES) {
      const crossing = localRequires(file).filter((target) => PROBLEM_FILES.includes(target));
      expect({ file, crossing }).toEqual({ file, crossing: [] });
    }
  });

  test('problem files do not import drive files', () => {
    for (const file of PROBLEM_FILES) {
      const crossing = localRequires(file).filter((target) => DRIVE_FILES.includes(target));
      expect({ file, crossing }).toEqual({ file, crossing: [] });
    }
  });

  test('only prepController and accountController (and app.js) use both sections', () => {
    const bothSections = listFiles().filter((file) => {
      const targets = localRequires(file);
      return (
        targets.some((t) => DRIVE_FILES.includes(t)) && targets.some((t) => PROBLEM_FILES.includes(t))
      );
    });
    expect(bothSections.filter((file) => !MAY_TOUCH_BOTH.includes(file))).toEqual([]);
    // And prepController really is the bridge: it needs the Drive model and the Problem model.
    expect(localRequires('controllers/prepController.js')).toEqual(
      expect.arrayContaining(['models/Drive.js', 'models/Problem.js'])
    );
  });

  test('only prepRoutes and app.js know about prepController', () => {
    const users = listFiles().filter((file) => localRequires(file).includes('controllers/prepController.js'));
    expect(users.sort()).toEqual(['routes/prepRoutes.js']);
  });
});
