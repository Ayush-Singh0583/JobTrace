const bcrypt = require('bcryptjs');
const { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } = require('../config/constants');

const SALT_ROUNDS = 10; // how much work bcrypt does. More rounds = slower to hash and slower to crack.

// Why this password cannot be used, or '' when it is fine.
function passwordProblem(password) {
  if (typeof password !== 'string' || password === '') return 'Password is required';
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  if (password.length > MAX_PASSWORD_LENGTH) return `Password must be at most ${MAX_PASSWORD_LENGTH} characters`;
  return '';
}

const WRONG_PASSWORD = 'That is not your password';

// Is this the password of the logged-in account? It is asked again before anything important, because a
// stolen token (or a forgotten open laptop) must not be enough. Account is the model, User or Admin.
async function isRightPassword(Account, id, password) {
  if (typeof password !== 'string') return false;
  const { passwordHash } = await Account.findById(id).select('+passwordHash'); // hidden unless asked for
  return bcrypt.compare(password, passwordHash);
}

// True when a token was made before the password was last changed: it must not work any more.
// "iat" (issued at) is the time inside the token, in whole seconds.
function isTokenTooOld(payload, account) {
  if (!account.passwordChangedAt) return false;
  return payload.iat < Math.floor(account.passwordChangedAt.getTime() / 1000);
}

module.exports = { SALT_ROUNDS, WRONG_PASSWORD, passwordProblem, isRightPassword, isTokenTooOld };
