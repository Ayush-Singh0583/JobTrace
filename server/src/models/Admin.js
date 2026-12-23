const mongoose = require('mongoose');
const accountFields = require('./accountFields');

// An admin account. Admins are a separate thing from users: their own collection, their own login,
// their own token. An admin is not a "role" on a user, so there is nothing a user can switch on.
// There is no public register route: admins are created only from the terminal (npm run create:admin).
const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name must be at most 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email is not valid'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // left out of queries unless asked for (see login)
    },
  },
  { timestamps: true }
);

// username, the reset codes, and a toJSON that never sends the password hash or the code secrets.
adminSchema.plugin(accountFields);

module.exports = mongoose.model('Admin', adminSchema);
