const bcrypt = require('bcryptjs');
const { OTP_MAX_TRIES, OTP_TRIES_WINDOW_MINUTES } = require('../config/constants');
const { SALT_ROUNDS, WRONG_PASSWORD, passwordProblem, isRightPassword } = require('../utils/password');
const { findStep } = require('../utils/totp');
const { decrypt } = require('../utils/secrets');
const { backupFingerprint } = require('../utils/backupCodes');
const sendError = require('../utils/sendError');

// One message for every failed reset, so it does not say which accounts exist or use reset codes.
const RESET_FAILED =
  'That did not work. Check the username or email, and use a fresh code from your authenticator app or an unused backup code. ' +
  `After ${OTP_MAX_TRIES} wrong codes you have to wait up to an hour.`;

// Changing a password while logged in, and resetting a forgotten one with a code. Users and admins work
// the same way, so this makes the handlers for either:
//   Account     the model (User or Admin)
//   getAccount  (req) => the logged-in account
//   signToken   (id) => a new login token for that kind of account
function createPasswordController(Account, getAccount, signToken) {
  // What is saved with a new password. Every token from before this moment stops working (isTokenTooOld).
  async function newPasswordFields(password) {
    return { passwordHash: await bcrypt.hash(password, SALT_ROUNDS), passwordChangedAt: new Date() };
  }

  // POST .../change-password  { currentPassword, newPassword }  ->  { token }
  // All devices are logged out. The new token is for the one that made the change.
  // A wrong password is a 400: a 401 means "log in again", and the page would throw the person out.
  async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.body ?? {};
    let problem = passwordProblem(newPassword);
    if (!problem && newPassword === currentPassword) problem = 'Choose a password that is different from the current one';
    if (problem) {
      return sendError(res, 400, 'Validation failed', { newPassword: problem });
    }

    const { _id } = getAccount(req);
    if (!(await isRightPassword(Account, _id, currentPassword))) {
      return sendError(res, 400, 'Validation failed', { currentPassword: WRONG_PASSWORD });
    }
    await Account.updateOne({ _id }, await newPasswordFields(newPassword));
    res.json({ token: signToken(_id) });
  }

  // POST .../reset-password  { username (or email), code, newPassword }  ->  { ok: true }
  // The code is the 6 digits from the authenticator app, or one of the backup codes.
  async function resetPassword(req, res) {
    const { username, email, code, newPassword } = req.body ?? {};
    const problem = passwordProblem(newPassword);
    if (problem) {
      return sendError(res, 400, 'Validation failed', { newPassword: problem });
    }

    const account = await Account.findByLogin({ username, email });
    if (!account || !account.otpEnabled) {
      return sendError(res, 400, RESET_FAILED);
    }

    // Count the try BEFORE checking the code, in one database step. Otherwise someone could send
    // hundreds of guesses at the same moment and all of them would be checked.
    const now = new Date();
    await Account.updateOne(
      { _id: account._id, otpTriesResetAt: { $not: { $gt: now } } },
      { otpTries: 0, otpTriesResetAt: new Date(now.getTime() + OTP_TRIES_WINDOW_MINUTES * 60 * 1000) }
    );
    const counted = await Account.findOneAndUpdate(
      { _id: account._id, otpTries: { $lt: OTP_MAX_TRIES } },
      { $inc: { otpTries: 1 } }
    ).select('+otpSecret +otpLastStep +otpBackupCodes');
    if (!counted) {
      return sendError(res, 400, RESET_FAILED);
    }

    // Which code is it, and how is it used up? Each works once. The condition is checked again while
    // saving, so the same code sent twice at the same moment changes the password only once.
    let stillUnused;
    let useUp;
    const step = findStep(decrypt(counted.otpSecret), code, counted.otpLastStep);
    const backup = backupFingerprint(code);
    if (step !== null) {
      stillUnused = { otpLastStep: { $lt: step } };
      useUp = { $set: { otpLastStep: step } };
    } else if (counted.otpBackupCodes.includes(backup)) {
      stillUnused = { otpBackupCodes: backup };
      useUp = { $pull: { otpBackupCodes: backup }, $inc: { backupCodesLeft: -1 } };
    } else {
      return sendError(res, 400, RESET_FAILED);
    }

    const changed = await Account.updateOne(
      { _id: account._id, ...stillUnused },
      { ...useUp, $set: { ...useUp.$set, ...(await newPasswordFields(newPassword)), otpTries: 0 } }
    );
    if (changed.modifiedCount === 0) {
      return sendError(res, 400, RESET_FAILED);
    }
    res.json({ ok: true });
  }

  return { changePassword, resetPassword };
}

module.exports = createPasswordController;
