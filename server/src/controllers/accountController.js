const mongoose = require('mongoose');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Drive = require('../models/Drive');
const Problem = require('../models/Problem');
const Application = require('../models/Application');
const { WRONG_PASSWORD, isRightPassword } = require('../utils/password');
const cleanEmail = require('../utils/cleanEmail');
const sendError = require('../utils/sendError');

// What only a student can do with the own account. (Admins are made and removed from the terminal.)
// Both ask for the password again, so a forgotten open laptop is not enough.

// PUT /api/auth/email  { email, password }  ->  { user }
// Applications that were already sent keep the old email: the office got a copy of the details.
async function changeEmail(req, res) {
  if (!(await isRightPassword(User, req.user._id, req.body?.password))) {
    return sendError(res, 400, 'Validation failed', { password: WRONG_PASSWORD });
  }
  // A bad email breaks a rule of the model (400) and a taken one hits the unique index (409). errorHandler
  // turns both into a message for the email box.
  const user = await User.findOneAndUpdate(
    { _id: req.user._id },
    { email: cleanEmail(req.body.email) },
    { returnDocument: 'after', runValidators: true }
  );
  res.json({ user });
}

// POST /api/auth/delete-account  { password }  ->  204
// Deletes the account and everything that belongs to it, in one transaction: all of it or nothing. The
// student also disappears from the placement office's applicant lists. (A list that the office already
// downloaded cannot be taken back.)
async function deleteAccount(req, res) {
  const user = req.user._id;
  if (!(await isRightPassword(User, user, req.body?.password))) {
    return sendError(res, 400, 'Validation failed', { password: WRONG_PASSWORD });
  }
  await mongoose.connection.transaction(async (session) => {
    for (const Model of [Profile, Drive, Problem, Application]) {
      await Model.deleteMany({ user }, { session });
    }
    await User.deleteOne({ _id: user }, { session });
  });
  res.status(204).send();
}

module.exports = { changeEmail, deleteAccount };
