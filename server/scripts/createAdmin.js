// Creates an admin account. There is no admin register page on purpose: only someone with access to
// this server's terminal (and its .env) can make an admin. Run it with:
//
//   npm run create:admin -- --username your_name --email you@example.com --name "Your Name"
//
// It asks for the password in the terminal (the letters are not shown) and asks twice.
// It uses MONGO_URI from server/.env, so the admin is created in that database, and it refuses to
// run unless the database name ends in "_dev" (add --allow-live to create an admin on purpose in
// another one, see scripts/dbGuard.js).
const path = require('path');
const readline = require('readline');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Admin = require('../src/models/Admin');
const { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } = require('../src/config/constants');
const { ALLOW_FLAG, assertSafeDatabase, databaseNameFromUri } = require('./dbGuard');

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// "--email a@b.c --name Asha" -> { email: "a@b.c", name: "Asha" }
function readArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === ALLOW_FLAG) continue; // a flag with no value
    if (argv[i].startsWith('--')) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

// One reader for the whole script. It works when you type in a terminal, and also when the
// answers are piped in (printf 'pw\npw\n' | npm run create:admin -- ...).
const isTTY = Boolean(process.stdin.isTTY);
const reader = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: isTTY });
const lines = reader[Symbol.asyncIterator]();
let hideTyping = false;
if (isTTY) {
  // The reader draws every typed letter with this function. While a password is being typed it
  // draws nothing, so the password is not shown on the screen.
  reader._writeToOutput = (text) => {
    if (!hideTyping) process.stdout.write(text);
  };
}

// Asks one question and returns the line that was typed. hidden = true for a password.
async function ask(question, hidden) {
  process.stdout.write(question);
  hideTyping = hidden && isTTY;
  const { value } = await lines.next();
  hideTyping = false;
  if (isTTY && hidden) process.stdout.write('\n');
  return value ?? '';
}

async function main() {
  const { username, email, name } = readArgs(process.argv.slice(2));
  if (!username || !email || !name) {
    throw new Error('Usage: npm run create:admin -- --username your_name --email you@example.com --name "Your Name"');
  }
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Add it to server/.env (see .env.example).');
  }
  // Check the database before asking for a password, so a wrong database fails at once.
  assertSafeDatabase(databaseNameFromUri(process.env.MONGO_URI), process.argv.slice(2));

  const password = await ask('Password: ', true);
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`The password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`);
  }
  const again = await ask('Password again: ', true);
  if (again !== password) {
    throw new Error('The two passwords are not the same. Nothing was created.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to database "${mongoose.connection.name}".`);
  assertSafeDatabase(mongoose.connection.name, process.argv.slice(2)); // the name MongoDB really uses

  const cleanEmail = email.trim().toLowerCase();
  if (await Admin.findOne({ email: cleanEmail })) {
    throw new Error(`An admin with the email ${cleanEmail} already exists.`);
  }

  if (await Admin.findByUsername(username)) {
    throw new Error(`An admin with the username ${username} already exists.`);
  }

  const admin = new Admin({ username, name, email: cleanEmail, passwordHash: 'placeholder' });
  await admin.validate(); // username, name and email rules, before the password is hashed
  admin.passwordHash = await bcrypt.hash(password, 10);
  await admin.save();
  console.log(`Admin created: ${admin.username} (${admin.name}, ${admin.email}). Log in at /admin with the username or the email.`);
}

main()
  .catch((err) => {
    console.error('Could not create the admin:', err.message);
    process.exitCode = 1;
  })
  .finally(() => {
    reader.close();
    return mongoose.disconnect();
  });
