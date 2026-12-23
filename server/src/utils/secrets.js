const crypto = require('crypto');

// Keeps secrets safe in the database with a key that is only in the environment (OTP_SECRET_KEY). A copy
// of the database alone is then not enough to use them.

function getKey() {
  if (!process.env.OTP_SECRET_KEY) {
    throw new Error('OTP_SECRET_KEY is missing. Add it to server/.env (see .env.example).');
  }
  return crypto.createHash('sha256').update(process.env.OTP_SECRET_KEY).digest(); // always 32 bytes
}

// For the authenticator secret. Unlike a password it cannot be hashed: the server needs it back to work
// out the 6 digits. The "tag" makes decrypt fail when somebody changed the saved text.
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64')).join('.');
}

function decrypt(saved) {
  const [iv, tag, body] = saved.split('.').map((part) => Buffer.from(part, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}

// For the backup codes. They only have to be compared, so a one-way fingerprint is enough. bcrypt (made
// slow on purpose, because people pick weak passwords) is not needed: these codes are random and long.
function fingerprint(text) {
  return crypto.createHmac('sha256', getKey()).update(text).digest('hex');
}

module.exports = { encrypt, decrypt, fingerprint };
