const jwt = require('jsonwebtoken');

// A JWT ("token") is a signed note that says "this is user 123". The server signs it with a secret
// that only the server knows, so nobody can make a fake one. It stops working after 7 days.

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is missing. Add it to server/.env (see .env.example).');
  }
  return secret;
}

// Makes the token for one user. "subject" is the place a JWT keeps "who this is about".
function signToken(userId) {
  return jwt.sign({}, getSecret(), { subject: String(userId), expiresIn: '7d', algorithm: 'HS256' });
}

// Checks the signature and the expiry. Returns the payload ({ sub, iat, exp }) or throws a
// JsonWebTokenError (wrong or changed token) or TokenExpiredError (too old).
function verifyToken(token) {
  const payload = jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
  // Admin tokens carry an "aud" (audience) claim and user tokens never do. Even if the two secrets
  // were ever set to the same text by mistake, an admin token is still refused here.
  if (payload.aud) {
    throw new jwt.JsonWebTokenError('This is not a user token');
  }
  return payload;
}

module.exports = { signToken, verifyToken };
