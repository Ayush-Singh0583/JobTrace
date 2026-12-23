const { WRONG_PASSWORD, isRightPassword } = require('../utils/password');
const { makeSecret, findStep, setupLink } = require('../utils/totp');
const { encrypt, decrypt } = require('../utils/secrets');
const { makeBackupCodes, backupFields } = require('../utils/backupCodes');
const sendError = require('../utils/sendError');

// Setting up the reset codes: the 6 digits from an authenticator app, and the backup codes for a lost
// phone. (Using them to reset a password is in passwordController.js.) Users and admins work the same way,
// so this makes the handlers for either:
//   Account     the model (User or Admin)
//   getAccount  (req) => the logged-in account
function createOtpController(Account, getAccount) {
  // The name of the entry in the authenticator app, e.g. "asha@JobTrace". Microsoft Authenticator replaces
  // an entry that has the same name, so it also says which site and which kind of account it is.
  // At most 30 letters of the username (or of the email, for an old account): it has to fit in the QR code.
  const site = Account.modelName === 'Admin' ? 'JobTrace-Admin' : 'JobTrace';
  function entryName(account) {
    const name = account.username || account.email.split('@')[0];
    return `${name.slice(0, 30)}@${site}`;
  }

  // POST .../otp/setup  { password }  ->  { secret, link }
  // Asks for the password again: a stolen token alone must not be enough to take over the resets.
  async function setup(req, res) {
    const account = getAccount(req);
    if (!(await isRightPassword(Account, account._id, req.body?.password))) {
      return sendError(res, 400, 'Validation failed', { password: WRONG_PASSWORD });
    }
    const secret = makeSecret();
    // Only "pending": the old codes keep working until a code from the new secret is confirmed.
    await Account.updateOne({ _id: account._id }, { otpPendingSecret: encrypt(secret) });
    res.json({ secret, link: setupLink(secret, entryName(account)) });
  }

  // POST .../otp/confirm  { code }  ->  { otpEnabled: true, backupCodes: [8 codes] }
  // Proves that the app was set up correctly before anyone relies on it. The backup codes are sent only now.
  async function confirm(req, res) {
    const account = await Account.findById(getAccount(req)._id).select('+otpPendingSecret');
    if (!account.otpPendingSecret) {
      return sendError(res, 400, 'Start the setup first');
    }
    const step = findStep(decrypt(account.otpPendingSecret), req.body?.code);
    if (step === null) {
      return sendError(res, 400, 'Validation failed', { code: 'That code is not right. Wait for the next one and try again.' });
    }

    const backupCodes = makeBackupCodes();
    // The pending secret is part of the condition, so two clicks at the same moment do not make two lists
    // of backup codes, of which only the last one would work.
    const saved = await Account.updateOne(
      { _id: account._id, otpPendingSecret: account.otpPendingSecret },
      {
        $set: { otpSecret: account.otpPendingSecret, otpEnabled: true, otpLastStep: step, ...backupFields(backupCodes) },
        $unset: { otpPendingSecret: 1 },
      }
    );
    if (saved.modifiedCount === 0) {
      return sendError(res, 400, 'Start the setup first');
    }
    res.json({ otpEnabled: true, backupCodes });
  }

  // POST .../otp/backup-codes  { password }  ->  { backupCodes: [8 codes] }. The old ones stop working.
  async function renewBackupCodes(req, res) {
    const account = getAccount(req);
    if (!account.otpEnabled) {
      return sendError(res, 400, 'Turn on the reset codes first');
    }
    if (!(await isRightPassword(Account, account._id, req.body?.password))) {
      return sendError(res, 400, 'Validation failed', { password: WRONG_PASSWORD });
    }
    const backupCodes = makeBackupCodes();
    await Account.updateOne({ _id: account._id }, backupFields(backupCodes));
    res.json({ backupCodes });
  }

  return { setup, confirm, renewBackupCodes };
}

module.exports = createOtpController;
