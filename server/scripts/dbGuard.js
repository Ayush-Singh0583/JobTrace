// A safety check shared by the scripts that WRITE to the database (seed:demo, seed:office, create:admin, add:usernames).
// They run only on a database whose name ends in "_dev", so a script can never hit the live
// database by accident (for example when .env points at it). To run one on purpose anyway, add
// --allow-live:  npm run create:admin -- --allow-live --email ... --name ...

const ALLOW_FLAG = '--allow-live';

// The database name is the path part of the connection string:
// mongodb+srv://user:pass@host/placement_prep_dev?options  ->  "placement_prep_dev"
// A string with no name gives "" (MongoDB would then use its default database, "test").
function databaseNameFromUri(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri || '');
  return match ? decodeURIComponent(match[1]) : '';
}

// Throws unless the database name ends in "_dev" or the --allow-live flag was given.
function assertSafeDatabase(name, argv) {
  if (argv.includes(ALLOW_FLAG)) {
    console.log(`--allow-live was given: running on the database "${name || '(no name)'}" on purpose.`);
    return;
  }
  if (!name.endsWith('_dev')) {
    throw new Error(
      `Refusing to run on the database "${name || '(no name in MONGO_URI)'}": only databases whose name ends in "_dev" ` +
        `are allowed. Point MONGO_URI in server/.env at a _dev database, or add ${ALLOW_FLAG} if you really mean it.`,
    );
  }
}

module.exports = { ALLOW_FLAG, databaseNameFromUri, assertSafeDatabase };
