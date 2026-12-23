// The login fields that User and Admin have in common, as a Mongoose "plugin" (a function that adds
// fields to a schema). The two stay separate collections: they only share these rules.

// "Ayush_Singh" and "ayush_singh" count as the same username. strength 2 = ignore capitals.
// A query must use the same collation as the index, so look accounts up with findByUsername.
const IGNORE_CASE = { locale: 'en', strength: 2 };

// Never sent to the browser.
const PRIVATE_FIELDS = [
  'passwordHash',
  'passwordChangedAt',
  'otpSecret',
  'otpPendingSecret',
  'otpBackupCodes',
  'otpLastStep',
  'otpTries',
  'otpTriesResetAt',
];

function accountFields(schema) {
  schema.add({
    // The main way to log in (the email is the other one). MongoDB keeps its own _id as the real key,
    // because every drive and problem points at it. The unique index below is what stops two accounts
    // sharing a username.
    username: {
      type: String,
      required: [true, 'Username is required'],
      trim: true,
      match: [/^[A-Za-z0-9_]{3,30}$/, 'Username must be 3 to 30 letters, digits or underscores'],
    },
    // Tokens made before this moment stop working (see requireAuth and requireAdmin).
    passwordChangedAt: { type: Date },

    // Reset codes from an authenticator app (see utils/totp.js, utils/backupCodes.js and controllers/otpController.js).
    otpEnabled: { type: Boolean, default: false },
    otpSecret: { type: String, select: false }, // encrypted
    otpPendingSecret: { type: String, select: false }, // encrypted, until the first code is confirmed
    otpBackupCodes: { type: [String], select: false }, // fingerprints of the unused backup codes
    backupCodesLeft: { type: Number, default: 0 }, // how many of them there are, to show on the page
    otpLastStep: { type: Number, default: 0, select: false }, // the last code used, so none works twice
    otpTries: { type: Number, default: 0, select: false },
    otpTriesResetAt: { type: Date, select: false },
  });

  // Only accounts that have a username are in the index, so accounts made before usernames existed do
  // not clash with each other (scripts/addUsernames.js gives them one).
  schema.index(
    { username: 1 },
    { unique: true, collation: IGNORE_CASE, partialFilterExpression: { username: { $exists: true } } }
  );

  schema.statics.findByUsername = function findByUsername(username) {
    return this.findOne({ username: String(username).trim() }).collation(IGNORE_CASE);
  };

  // Which account is this login or reset about? Looks for the username, or for the email when the
  // request has no username. String() turns a MongoDB command like { $gt: "" } into harmless text.
  schema.statics.findByLogin = function findByLogin({ username, email }) {
    if (username != null) return this.findByUsername(username);
    return this.findOne({ email: String(email).trim().toLowerCase() });
  };

  schema.set('toJSON', {
    transform(doc, ret) {
      for (const field of PRIVATE_FIELDS) delete ret[field];
      delete ret.__v;
      return ret;
    },
  });
}

module.exports = accountFields;
