const { rateLimit } = require('express-rate-limit');
const visitorKey = require('../utils/visitorKey');
const { API_RATE_LIMIT_PER_MINUTE } = require('../config/constants');

// A generous limit on ALL API requests from one IP address, so one script cannot keep the server and the
// database busy. It is high because a whole hostel or campus can share one address.
function createApiLimiter({ max = API_RATE_LIMIT_PER_MINUTE, skipInTests = true } = {}) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: max,
    keyGenerator: visitorKey, // who is counted (see utils/visitorKey.js)
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => skipInTests && process.env.NODE_ENV === 'test',
    message: { error: { message: 'Too many requests. Wait a minute and try again.', details: null } },
  });
}

module.exports = createApiLimiter;
