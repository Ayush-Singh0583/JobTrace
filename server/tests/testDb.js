const path = require('path');
const dotenv = require('dotenv');

// app.js does not load .env (only server.js does), so the tests load it here.
// dotenv never overrides a variable that is already set, so values passed on the
// command line win over the file.
dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// "mongodb+srv://user:pass@host/jobtrace?retryWrites=true" -> "jobtrace"
// Returns '' when the URI has no database name.
function getDbName(uri) {
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return match ? match[1] : '';
}

// Returns the URI the tests are allowed to connect to, or throws.
// The tests delete data and drop the whole database, so they must NEVER run
// against the real one. Every rule below exists to make that impossible.
function getTestUri() {
  const testUri = (process.env.MONGO_URI_TEST || '').trim();
  const realUri = (process.env.MONGO_URI || '').trim();

  if (!testUri) {
    throw new Error(
      'MONGO_URI_TEST is not set. Tests wipe their database, so they need a separate one. ' +
        'Add MONGO_URI_TEST to server/.env (see .env.example). Nothing was touched.'
    );
  }

  if (testUri === realUri) {
    throw new Error(
      'MONGO_URI_TEST is the same as MONGO_URI. Tests would wipe your real data, so they stop here. ' +
        'Point MONGO_URI_TEST at a different database. Nothing was touched.'
    );
  }

  // Two URIs can differ in their options but still point at the same database.
  if (realUri && getDbName(testUri) === getDbName(realUri)) {
    throw new Error(
      `MONGO_URI_TEST and MONGO_URI both use the database "${getDbName(testUri)}". ` +
        'Tests would wipe your real data, so they stop here. Use a different database name for tests. ' +
        'Nothing was touched.'
    );
  }

  return testUri;
}

module.exports = { getTestUri };
