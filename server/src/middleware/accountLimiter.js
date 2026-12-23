const { rateLimit } = require('express-rate-limit');
const { AUTH_RATE_LIMIT_WINDOW_MINUTES, WRONG_PASSWORDS_MAX } = require('../config/constants');

// Counts WRONG passwords per account, whatever address they come from. The limit per address
// (authLimiter.js) does not stop somebody who guesses one person's password from many addresses, and it
// has to be high, because a whole campus can share one address.
//
// The price: somebody can lock a student out for 15 minutes by typing 10 wrong passwords on purpose. Every
// try needs a solved puzzle, and who is still logged in stays logged in.
function createAccountLimiter({ max = WRONG_PASSWORDS_MAX, skipInTests = true } = {}) {
  return rateLimit({
    windowMs: AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    limit: max,
    keyGenerator: whichAccount,
    skipSuccessfulRequests: true, // a right password does not count
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => skipInTests && process.env.NODE_ENV === 'test',
    message: {
      error: {
        message: `Too many wrong passwords for this account. Try again in ${AUTH_RATE_LIMIT_WINDOW_MINUTES} minutes.`,
        details: null,
      },
    },
  });
}

// The account of whoever is logged in, or else the name typed in the login form. It is counted without
// looking it up, so an unknown name gets the same answer as a real one. (Cut off after 100 letters, so
// nobody can fill the memory with very long names.)
function whichAccount(req) {
  const loggedIn = req.user ?? req.admin;
  if (loggedIn) return String(loggedIn._id);
  const { username, email } = req.body ?? {};
  return String(username ?? email).trim().toLowerCase().slice(0, 100);
}

module.exports = createAccountLimiter;
