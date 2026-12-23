const sendError = require('../utils/sendError');

// What to say when a unique index was hit: the field that gives the index away, and the message.
const DUPLICATE_MESSAGES = [
  // Two people registering the same email or username at the same moment. (Register checks first, this
  // is the backstop.) The USN is only checked here.
  ['email', 'An account with this email already exists'],
  ['username', 'This username is already taken'],
  ['usn', 'This USN is already used by another account'],
  // A set item can only be copied to a user once (the index in models/Problem.js).
  ['source.itemId', 'You already have this problem from the set'],
  // Tracking the same campus drive twice (the index in models/Drive.js).
  ['campusDrive', 'You are already tracking this campus drive'],
  // The student's own drives: one per company and role (models/Drive.js).
  ['company', 'A drive with this company and role already exists'],
  // Two requests creating the first profile at the same moment (models/Profile.js: one per user).
  // Last, because the user is also a part of the other indexes.
  ['user', 'Your profile was saved by another request. Please try again.'],
];

// Fields that are a box in a form: there the message is also shown under the box.
const FORM_FIELDS = ['email', 'username', 'usn'];

// Central error handler. Any error thrown in a route ends up here.
// Express knows it is an error handler because it has 4 parameters, so "next" has to stay although it is
// not used.
// Every response has the same shape: { error: { message, details } }
function errorHandler(err, req, res, next) {
  // Bad id, e.g. /api/drives/abc (not a valid MongoDB ObjectId)
  if (err.name === 'CastError') {
    return sendError(res, 400, `Invalid ${err.path}: ${err.value}`);
  }

  // Schema rules broken, e.g. missing company or negative CTC.
  // details becomes { fieldName: "message" } so the form can show it under the field.
  if (err.name === 'ValidationError') {
    const details = {};
    for (const field in err.errors) {
      details[field] = err.errors[field].message;
    }
    return sendError(res, 400, 'Validation failed', details);
  }

  // Duplicate key (error code 11000): a unique index was hit. keyPattern says which one.
  if (err.code === 11000) {
    const [field, message] = DUPLICATE_MESSAGES.find(([name]) => err.keyPattern?.[name]) ?? ['', 'This already exists'];
    return sendError(res, 409, message, FORM_FIELDS.includes(field) ? { [field]: message } : null);
  }

  // Request body is not valid JSON (thrown by express.json()). That is the client's mistake.
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Request body is not valid JSON');
  }

  // The body is bigger than the limit in app.js.
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'That is too much data for one request');
  }

  // Anything else is our bug. Log it on the server only, and send a generic message.
  // No stack trace or internal details go to the client.
  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }
  sendError(res, 500, 'Something went wrong on the server');
}

module.exports = errorHandler;
