const { isSolved } = require('../utils/humanCheck');
const sendError = require('../utils/sendError');

// Put this in front of a public route that does expensive or sensitive work (login, register, reset).
// The browser sends the solved puzzle in the X-Human-Check header (see utils/humanCheck.js).
// Like the login limiter it does nothing in the normal test suite; its own test passes false.
function createHumanCheck({ skipInTests = true } = {}) {
  return function requireHumanCheck(req, res, next) {
    if (skipInTests && process.env.NODE_ENV === 'test') return next();
    if (isSolved(req.get('X-Human-Check'))) return next();
    return sendError(res, 400, 'The "are you human" check failed or expired. Please try again.');
  };
}

module.exports = createHumanCheck;
