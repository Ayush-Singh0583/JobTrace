const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { verifyToken } = require('../utils/token');
const { isTokenTooOld } = require('../utils/password');
const sendError = require('../utils/sendError');

// Put this in front of a route to make it private. It reads the header
//   Authorization: Bearer <token>
// checks the token, loads the user, and puts them on req.user. Later code (the controllers) uses
// req.user to see only that person's data. Without a good token the request ends here with 401.
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return sendError(res, 401, 'You need to log in');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    // A bad, changed or expired token is the caller's problem: 401. Anything else (like a missing
    // JWT_SECRET) is our problem, so it is passed on to errorHandler as a 500.
    if (err instanceof jwt.JsonWebTokenError) {
      return sendError(res, 401, 'Your session is not valid or has expired. Please log in again.');
    }
    throw err;
  }

  // The token is fine, but the account could have been deleted, or its password reset, since.
  const user = await User.findById(payload.sub);
  if (!user || isTokenTooOld(payload, user)) {
    return sendError(res, 401, 'Your session is not valid or has expired. Please log in again.');
  }

  req.user = user;
  next();
}

module.exports = requireAuth;
