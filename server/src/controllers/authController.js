const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../utils/token');
const { assignPublishedSets } = require('../utils/publishSet');
const { SALT_ROUNDS, passwordProblem } = require('../utils/password');
const cleanEmail = require('../utils/cleanEmail');
const sendError = require('../utils/sendError');

// A hash of a password nobody has. A login for an account that does not exist still runs one bcrypt
// check against this, so that case takes as long as a wrong password and the time does not give
// away who has an account.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

// POST /api/auth/register  { username, name, email, password }  ->  201 { token, user }
async function register(req, res) {
  const { username, name, email, password } = req.body ?? {};

  // Collect every problem first, so the form can show all its messages at once.
  const details = {};
  const problem = passwordProblem(password);
  if (problem) details.password = problem;

  // The username, name and email rules live in the User model. validate() runs them without saving.
  // The hash is not made yet, so a placeholder stands in for it here.
  const user = new User({ username, name, email: cleanEmail(email), passwordHash: 'placeholder' });
  try {
    await user.validate();
  } catch (err) {
    for (const field in err.errors) {
      details[field] = err.errors[field].message;
    }
  }
  delete details.passwordHash; // the placeholder is not the user's mistake

  if (Object.keys(details).length > 0) {
    return sendError(res, 400, 'Validation failed', details);
  }

  if (await User.findByUsername(user.username)) {
    return sendError(res, 409, 'This username is already taken', { username: 'This username is already taken' });
  }
  const taken = await User.findOne({ email: user.email });
  if (taken) {
    return sendError(res, 409, 'An account with this email already exists', {
      email: 'An account with this email already exists',
    });
  }

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await user.save();

  // A new account starts with every published problem set that the admin marked "auto-assign".
  // If this fails the account is still fine (the admin can publish again later), so it is only logged.
  try {
    await assignPublishedSets(user._id);
  } catch (err) {
    console.error('Could not assign the published problem sets:', err.message);
  }

  res.status(201).json({ token: signToken(user._id), user });
}

// POST /api/auth/login  { username, password }  or  { email, password }  ->  200 { token, user }
// An unknown account and a wrong password give the SAME answer, so nobody can use the login to find
// out who has an account.
async function login(req, res) {
  const { username, email, password } = req.body ?? {};
  const who = username ?? email; // the username is the main way, the email is the other option
  if (typeof who !== 'string' || typeof password !== 'string' || who === '' || password === '') {
    return sendError(res, 400, 'Username (or email) and password are required');
  }

  // passwordHash is hidden by default (select: false), so we ask for it here on purpose.
  const user = await User.findByLogin({ username, email }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordMatches) {
    return sendError(res, 401, `${username == null ? 'Email' : 'Username'} or password is wrong`);
  }

  res.json({ token: signToken(user._id), user });
}

// GET /api/auth/me -> the logged-in user. requireAuth has already found them (req.user).
// The client calls this when the page loads, to check that the saved token still works.
function getMe(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, getMe };
