const jwt = require('jsonwebtoken');

// Admin tokens are made and checked here, apart from user tokens (utils/token.js):
//   - a different secret, ADMIN_JWT_SECRET
//   - an "aud" (audience) claim of "admin", which a user token never has
// So a user token fails on admin routes (wrong signature, no audience) and an admin token fails on
// user routes (wrong signature, and token.js refuses any token that has an audience).
const AUDIENCE = 'admin';

function getSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) {
    throw new Error('ADMIN_JWT_SECRET is missing. Add it to server/.env (see .env.example).');
  }
  return secret;
}

function signAdminToken(adminId) {
  return jwt.sign({}, getSecret(), {
    subject: String(adminId),
    audience: AUDIENCE,
    expiresIn: '1d',
    algorithm: 'HS256',
  });
}

// Returns the payload, or throws a JsonWebTokenError (wrong secret, wrong audience, changed) or
// TokenExpiredError.
function verifyAdminToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'], audience: AUDIENCE });
}

module.exports = { signAdminToken, verifyAdminToken };
