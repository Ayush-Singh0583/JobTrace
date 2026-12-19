const { assertSafeDatabase, databaseNameFromUri } = require('../scripts/dbGuard');

// These tests never connect to a database: they only check the rule that decides whether a script
// may run (a database name ending in "_dev", or the --allow-live flag).
describe('database guard for the scripts', () => {
  test('1. the database name is read from the connection string', () => {
    expect(databaseNameFromUri('mongodb+srv://user:pass@cluster0.example.net/placement_prep_dev?retryWrites=true')).toBe('placement_prep_dev');
    expect(databaseNameFromUri('mongodb://localhost:27017/placement_prep')).toBe('placement_prep');
    expect(databaseNameFromUri('mongodb+srv://user:pass@cluster0.example.net/?appName=x')).toBe('');
    expect(databaseNameFromUri('mongodb+srv://user:pass@cluster0.example.net')).toBe('');
    expect(databaseNameFromUri('')).toBe('');
    expect(databaseNameFromUri(undefined)).toBe('');
  });

  test('2. a name ending in _dev is allowed', () => {
    expect(() => assertSafeDatabase('placement_prep_dev', [])).not.toThrow();
  });

  test('3. the live name, the test name and a missing name are refused without the flag', () => {
    expect(() => assertSafeDatabase('placement_prep', [])).toThrow(/Refusing to run on the database "placement_prep"/);
    expect(() => assertSafeDatabase('placement_prep_test', ['--email', 'a@b.c'])).toThrow(/Refusing/);
    expect(() => assertSafeDatabase('', [])).toThrow(/no name in MONGO_URI/);
    expect(() => assertSafeDatabase('dev', [])).toThrow(/Refusing/); // must END in "_dev", with the underscore
    expect(() => assertSafeDatabase('placement_prep_dev_old', [])).toThrow(/Refusing/);
  });

  test('4. --allow-live lets a script run on purpose', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    expect(() => assertSafeDatabase('placement_prep', ['--allow-live'])).not.toThrow();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('--allow-live was given'));
    log.mockRestore();
  });

  test('5. the refusal message says how to fix it', () => {
    expect(() => assertSafeDatabase('placement_prep', [])).toThrow(/_dev.*--allow-live/s);
  });
});
