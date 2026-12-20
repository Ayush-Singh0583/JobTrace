// Central error handler. Any error thrown in a route ends up here.
// Express knows it is an error handler because it has 4 parameters (err, req, res, next).
// Every response has the same shape: { error: { message, details } }
function errorHandler(err, req, res, next) {
  // Bad id, e.g. /api/drives/abc (not a valid MongoDB ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: { message: `Invalid ${err.path}: ${err.value}`, details: null },
    });
  }

  // Schema rules broken, e.g. missing company or negative CTC.
  // details becomes { fieldName: "message" } so the form can show it under the field.
  if (err.name === 'ValidationError') {
    const details = {};
    for (const field in err.errors) {
      details[field] = err.errors[field].message;
    }
    return res.status(400).json({
      error: { message: 'Validation failed', details },
    });
  }

  // Duplicate key (error code 11000): a unique index was hit. keyPattern says which one.
  if (err.code === 11000) {
    // Two people registering the same email at the same moment (register checks first, this is the backstop).
    if (err.keyPattern && err.keyPattern.email) {
      return res.status(409).json({
        error: { message: 'An account with this email already exists', details: null },
      });
    }
    // A set item can only be copied to a user once (the index in models/Problem.js).
    if (err.keyPattern && err.keyPattern['source.itemId']) {
      return res.status(409).json({
        error: { message: 'You already have this problem from the set', details: null },
      });
    }
    // Two requests creating the first profile at the same moment (models/Profile.js: one per user).
    if (err.keyPattern && err.keyPattern.user && Object.keys(err.keyPattern).length === 1) {
      return res.status(409).json({
        error: { message: 'Your profile was saved by another request. Please try again.', details: null },
      });
    }
    // Tracking the same campus drive twice (the index in models/Drive.js).
    if (err.keyPattern && err.keyPattern.campusDrive) {
      return res.status(409).json({
        error: { message: 'You are already tracking this campus drive', details: null },
      });
    }
    // Otherwise it is the unique index on user + company + role.
    return res.status(409).json({
      error: {
        message: 'A drive with this company and role already exists',
        details: err.keyValue || null,
      },
    });
  }

  // Request body is not valid JSON (thrown by express.json()). That is the client's mistake.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { message: 'Request body is not valid JSON', details: null },
    });
  }

  // Anything else is our bug. Log it on the server only, and send a generic message.
  // No stack trace or internal details go to the client.
  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }
  res.status(500).json({
    error: { message: 'Something went wrong on the server', details: null },
  });
}

module.exports = errorHandler;
