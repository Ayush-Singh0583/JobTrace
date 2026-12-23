const { rateLimit } = require('express-rate-limit');
const visitorKey = require('../utils/visitorKey');
const { AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MINUTES } = require('../config/constants');

// Makes a "rate limiter": a gate that counts requests per IP address. Once an address has used up
// its tries in the time window, every further request gets a 429 ("Too many requests") until the
// window has passed. This slows down someone who tries thousands of passwords.
//
//   max           how many requests one IP may make in the window
//   skipInTests   the normal test suite sends many logins from one address, so the limiter does
//                 nothing when NODE_ENV is "test". The one rate-limit test passes false to turn it on.
function createAuthLimiter({ max = AUTH_RATE_LIMIT_MAX, skipInTests = true } = {}) {
  return rateLimit({
    windowMs: AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    limit: max,
    keyGenerator: visitorKey, // who is counted (see utils/visitorKey.js)
    standardHeaders: 'draft-7', // tells the browser how many tries are left (RateLimit headers)
    legacyHeaders: false,
    skip: () => skipInTests && process.env.NODE_ENV === 'test',
    // Our standard error shape, so the client shows the message like any other error.
    message: { error: { message: 'Too many attempts. Try again in a few minutes.', details: null } },
  });
}

module.exports = createAuthLimiter;
