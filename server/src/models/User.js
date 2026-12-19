const mongoose = require('mongoose');

// A person who has an account. We never store the password itself, only passwordHash:
// a scrambled version made with bcrypt that cannot be turned back into the password.
const userSchema = new mongoose.Schema(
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
      unique: true, // two accounts cannot share an email (MongoDB rejects it with error 11000)
      lowercase: true, // "Me@Mail.com" is saved as "me@mail.com", so the same email is never twice
      trim: true,
      // Something, then @, then something, then a dot and something. A simple check, not a perfect one.
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email is not valid'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      // select: false = queries leave this field out unless we ask for it on purpose (see login).
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      // Runs whenever a user is turned into JSON for a response. Even if the hash was loaded by
      // mistake, it is removed here, so it can never be sent to the browser.
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
