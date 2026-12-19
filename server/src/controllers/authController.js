const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../utils/token');
const { assignPublishedSets } = require('../utils/publishSet');
const { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } = require('../config/constants');

const SALT_ROUNDS = 10; // how much work bcrypt does. More rounds = slower to hash and slower to crack.

// A hash of a password nobody has. A login for an email that does not exist still runs one bcrypt
// check against this, so that case takes as long as a wrong password and the time does not give
// away which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

function sendError(res, status, message, details = null) {
  return res.status(status).json({ error: { message, details } });
}

// "  Me@Mail.COM " -> "me@mail.com". Used before every email lookup.
function cleanEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

// POST /api/auth/register  { name, email, password }  ->  201 { token, user }
async function register(req, res) {
  const { name, email, password } = req.body ?? {};

  // Collect every problem first, so the form can show all its messages at once.
  const details = {};
  if (typeof password !== 'string' || password === '') {
    details.password = 'Password is required';
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    details.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    details.password = `Password must be at most ${MAX_PASSWORD_LENGTH} characters`;
  }

  // The name and email rules live in the User model. validate() runs them without saving.
  // The hash is not made yet, so a placeholder stands in for it here.
  const user = new User({ name, email: cleanEmail(email), passwordHash: 'placeholder' });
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

// POST /api/auth/login  { email, password }  ->  200 { token, user }
// A wrong email and a wrong password give the SAME answer, so nobody can use the login to find
// out which emails have an account.
async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || email === '' || password === '') {
    return sendError(res, 400, 'Email and password are required');
  }

  // passwordHash is hidden by default (select: false), so we ask for it here on purpose.
  const user = await User.findOne({ email: cleanEmail(email) }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordMatches) {
    return sendError(res, 401, 'Email or password is wrong');
  }

  res.json({ token: signToken(user._id), user });
}

// GET /api/auth/me -> the logged-in user. requireAuth has already found them (req.user).
// The client calls this when the page loads, to check that the saved token still works.
function getMe(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, getMe };
