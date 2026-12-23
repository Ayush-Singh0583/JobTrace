const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { verifyAdminToken } = require('../utils/adminToken');
const { isTokenTooOld } = require('../utils/password');
const sendError = require('../utils/sendError');

// Like requireAuth, but for the admin panel: it only accepts ADMIN tokens and puts the admin on
// req.admin. A user token is answered with 401, the same as no token at all.
async function requireAdmin(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return sendError(res, 401, 'You need to log in as an admin');
  }

  let payload;
  try {
    payload = verifyAdminToken(token);
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) {
      return sendError(res, 401, 'Your session is not valid or has expired. Please log in again.');
    }
    throw err; // a missing ADMIN_JWT_SECRET is our problem: errorHandler turns it into a 500
  }

  const admin = await Admin.findById(payload.sub);
  if (!admin || isTokenTooOld(payload, admin)) {
    return sendError(res, 401, 'Your session is not valid or has expired. Please log in again.');
  }

  req.admin = admin;
  next();
}

module.exports = requireAdmin;
