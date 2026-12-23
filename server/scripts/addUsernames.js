// Gives a username to every account made before usernames existed. (Without one, those people can only
// log in with their email.) Run it once per database:  npm run add:usernames
//
// The username is the part of the email before the @, with other characters turned into "_":
//   asha.rao@example.com -> asha_rao        (asha_rao_2 when that one is taken)
// Accounts that already have a username are not touched. It prints every change, so people can be told.
// It refuses to run unless the database name ends in "_dev"; for the live one add --allow-live.
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Admin = require('../src/models/Admin');
const { assertSafeDatabase, databaseNameFromUri } = require('./dbGuard');

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

function usernameFromEmail(email) {
  const base = email.split('@')[0].replace(/[^A-Za-z0-9_]/g, '_').slice(0, 26);
  return base.padEnd(3, '_');
}

async function addTo(Account) {
  await Account.init(); // the unique index has to exist first
  const accounts = await Account.find({ username: { $exists: false } });
  for (const account of accounts) {
    const base = usernameFromEmail(account.email);
    let username = base;
    for (let n = 2; await Account.findByUsername(username); n += 1) username = `${base}_${n}`;
    await Account.updateOne({ _id: account._id }, { username }, { runValidators: true });
    console.log(`${Account.modelName}: ${account.email} -> ${username}`);
  }
  console.log(`${Account.modelName}: ${accounts.length} updated.`);
}

async function main() {
  const flags = process.argv.slice(2);
  assertSafeDatabase(databaseNameFromUri(process.env.MONGO_URI), flags);
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Database: "${mongoose.connection.name}"`);
  assertSafeDatabase(mongoose.connection.name, flags);
  await addTo(User);
  await addTo(Admin);
}

main()
  .catch((err) => {
    console.error('Could not add usernames:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
