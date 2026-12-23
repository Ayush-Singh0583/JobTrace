const crypto = require('crypto');

// Time-based one-time codes (TOTP, RFC 6238): the 6 digits an authenticator app shows.
//
// The phone and the server share one secret, given once when the student sets it up. After that both
// work out the same code by themselves from   secret + current time   . Nothing is emailed, and the
// secret never travels again: only a 6-digit code that stops working within about a minute does.

const STEP_SECONDS = 30;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; // the alphabet authenticator apps use for the secret

function toBase32(bytes) {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  return bits.match(/.{1,5}/g).map((five) => BASE32[parseInt(five.padEnd(5, '0'), 2)]).join('');
}

function fromBase32(text) {
  let bits = '';
  for (const letter of text) bits += BASE32.indexOf(letter).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g).map((eight) => parseInt(eight, 2)));
}

// 20 random bytes = 32 letters.
function makeSecret() {
  return toBase32(crypto.randomBytes(20));
}

// Which 30-second step a moment is in, counted from 1970.
function currentStep(now = Date.now()) {
  return Math.floor(now / 1000 / STEP_SECONDS);
}

// The code for one step: HMAC the step number with the secret, then take 6 digits out of the result.
function codeForStep(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = crypto.createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  const number = hash.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 1000000).padStart(6, '0');
}

// Returns the step the code belongs to, or null when it is wrong. The steps just before and after now
// are accepted too, because a phone's clock can be a little off. Steps up to lastStep are refused, so a
// code works only once.
function findStep(secret, code, lastStep = 0, now = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  for (const step of [currentStep(now) - 1, currentStep(now), currentStep(now) + 1]) {
    if (step > lastStep && crypto.timingSafeEqual(Buffer.from(codeForStep(secret, step)), Buffer.from(code))) {
      return step;
    }
  }
  return null;
}

// The link an authenticator app understands. The page shows it as a QR code. On a phone, opening it adds
// the entry too.
function setupLink(secret, entryName) {
  return `otpauth://totp/JobTrace:${encodeURIComponent(entryName)}?secret=${secret}&issuer=JobTrace`;
}

module.exports = { makeSecret, currentStep, codeForStep, findStep, setupLink, toBase32 };
