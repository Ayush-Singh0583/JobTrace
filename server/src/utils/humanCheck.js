const crypto = require('crypto');
const { HUMAN_CHECK_BITS, HUMAN_CHECK_MINUTES } = require('../config/constants');

// Our own small captcha, a "proof of work". Before a login, register or reset, the browser must solve
// a puzzle: find a number so that   sha256(puzzle + "." + number)   starts with HUMAN_CHECK_BITS zero
// bits. The only way is to try thousands of numbers, which a browser does in well under a second. Checking
// the answer takes the server one hash. So one login costs a person nothing they notice, but a bot sending
// thousands has to do thousands of times the work.
//
// What it does NOT do: stop a real DDoS. That has to be stopped in front of the server (see README).

// Signs the puzzles, so nobody can make up an easy one. New on every start: an open puzzle then stops
// working and the browser simply asks for another.
const KEY = crypto.randomBytes(32);

// Puzzles already used, with the time they expire. Each works once.
const used = new Map();

function sign(text) {
  return crypto.createHmac('sha256', KEY).update(text).digest('hex');
}

// A puzzle is "salt.expires.signature". The server does not have to remember it.
function makePuzzle(now = Date.now()) {
  const text = `${crypto.randomBytes(16).toString('hex')}.${now + HUMAN_CHECK_MINUTES * 60 * 1000}`;
  return { puzzle: `${text}.${sign(text)}`, bits: HUMAN_CHECK_BITS };
}

function startsWithZeroBits(hash, bits) {
  return hash.readUInt32BE(0) >>> (32 - bits) === 0;
}

// answer = "salt.expires.signature.number"
function isSolved(answer, now = Date.now()) {
  if (typeof answer !== 'string' || answer.length > 200) return false;
  const parts = answer.split('.');
  if (parts.length !== 4) return false;
  const [salt, expires, signature] = parts;

  const expected = Buffer.from(sign(`${salt}.${expires}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;
  if (Number(expires) < now || used.has(salt)) return false;
  if (!startsWithZeroBits(crypto.createHash('sha256').update(answer).digest(), HUMAN_CHECK_BITS)) return false;

  for (const [oldSalt, oldExpires] of used) {
    if (oldExpires < now) used.delete(oldSalt);
  }
  used.set(salt, Number(expires));
  return true;
}

module.exports = { makePuzzle, isSolved, startsWithZeroBits };
