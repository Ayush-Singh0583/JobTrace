const mongoose = require('mongoose');
const { BRANCHES } = require('../config/constants');

// The details a student gives the placement office when applying to a campus drive.
// One profile per student. The email is not stored here: it is the account's email.
// Only a COPY of these fields (a snapshot, see models/Application.js) ever reaches the office, and only
// when the student applies to a specific drive.

// A percentage or CGPA may have at most 2 decimals (8.75 is fine, 8.755 is not).
function atMostTwoDecimals(value) {
  return value === undefined || value === null || Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      unique: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name must be at most 80 characters'],
    },
    // University seat number, like 1RV23IS001. Saved in capitals. It belongs to one student, so two
    // accounts cannot both use it.
    usn: {
      type: String,
      required: [true, 'USN is required'],
      trim: true,
      uppercase: true,
      match: [/^[A-Z0-9]{6,20}$/, 'USN must be 6 to 20 letters and digits, like 1RV23IS001'],
      unique: true,
    },
    branch: {
      type: String,
      required: [true, 'Branch is required'],
      trim: true,
      uppercase: true,
      enum: { values: BRANCHES, message: 'Branch must be one of: ' + BRANCHES.join(', ') },
    },
    // An Indian mobile number: 10 digits, starting with 6, 7, 8 or 9.
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Phone must be a 10-digit Indian mobile number'],
    },
    cgpa: {
      type: Number,
      cast: 'CGPA must be a number',
      required: [true, 'CGPA is required'],
      min: [0, 'CGPA must be between 0 and 10'],
      max: [10, 'CGPA must be between 0 and 10'],
      validate: [atMostTwoDecimals, 'CGPA can have at most 2 decimal places'],
    },
    tenthPercent: {
      type: Number,
      cast: '10th % must be a number',
      required: [true, '10th % is required'],
      min: [0, '10th % must be between 0 and 100'],
      max: [100, '10th % must be between 0 and 100'],
      validate: [atMostTwoDecimals, '10th % can have at most 2 decimal places'],
    },
    twelfthPercent: {
      type: Number,
      cast: '12th % must be a number',
      required: [true, '12th % is required'],
      min: [0, '12th % must be between 0 and 100'],
      max: [100, '12th % must be between 0 and 100'],
      validate: [atMostTwoDecimals, '12th % can have at most 2 decimal places'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Profile', profileSchema);
