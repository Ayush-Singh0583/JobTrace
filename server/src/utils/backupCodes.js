const crypto = require('crypto');
const { BACKUP_CODE_COUNT } = require('../config/constants');
const { fingerprint } = require('./secrets');
const { toBase32 } = require('./totp');

// Backup codes, for a lost phone. The person writes them down when they turn reset codes on. Each one can
// be typed in place of the 6 digits, once. The server sends them a single time and keeps only fingerprints.

// 8 codes like "K7QFA-2MXPD": 10 random letters each, so guessing one is hopeless.
function makeBackupCodes() {
  return Array.from({ length: BACKUP_CODE_COUNT }, () => {
    const letters = toBase32(crypto.randomBytes(10)).slice(0, 10);
    return `${letters.slice(0, 5)}-${letters.slice(5)}`;
  });
}

// "k7qfa 2mxpd" and "K7QFA-2MXPD" are the same code.
function backupFingerprint(code) {
  return fingerprint(String(code).toUpperCase().replace(/[\s-]/g, ''));
}

// What is saved on the account for a new list of codes.
function backupFields(codes) {
  return { otpBackupCodes: codes.map(backupFingerprint), backupCodesLeft: codes.length };
}

module.exports = { makeBackupCodes, backupFingerprint, backupFields };
