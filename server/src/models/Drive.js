const mongoose = require('mongoose');
const { PLACEMENT_CAP_LPA, STAGES } = require('../config/constants');

// Each field below has rules. The text in [brackets] is the error message
// the user sees when that rule is broken.
const driveSchema = new mongoose.Schema(
  {
    // Whose drive this is. Every query in driveController filters by it, so people only see their own.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      minlength: [2, 'Company must be at least 2 characters'],
      maxlength: [80, 'Company must be at most 80 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      minlength: [2, 'Role must be at least 2 characters'],
      maxlength: [80, 'Role must be at most 80 characters'],
    },
    // Package in lakhs per annum. Optional, because many drives do not announce it early.
    ctcLPA: {
      type: Number,
      cast: 'CTC must be a number',
      min: [0, 'CTC cannot be negative'],
      max: [100, 'CTC cannot be more than 100 LPA'],
    },
    stipendPerMonth: {
      type: Number,
      cast: 'Stipend must be a number',
      min: [0, 'Stipend cannot be negative'],
    },
    applyDeadline: {
      type: Date,
      cast: 'Apply deadline must be a valid date',
      required: [true, 'Apply deadline is required'],
    },
    testDate: {
      type: Date,
      cast: 'Test date must be a valid date',
    },
    stage: {
      type: String,
      enum: { values: STAGES, message: 'Stage must be one of: ' + STAGES.join(', ') },
      default: 'interested',
    },
    hasCodingTest: {
      type: Boolean,
      default: false,
    },
    link: {
      type: String,
      trim: true,
      match: [/^https?:\/\//, 'Link must start with http:// or https://'],
    },
    notes: {
      type: String,
      maxlength: [500, 'Notes must be at most 500 characters'],
    },
  },
  {
    timestamps: true, // Mongoose adds createdAt and updatedAt for us.
    toJSON: { virtuals: true }, // Include virtual fields (isAboveCap) when sending JSON.
  }
);

// A virtual is a field that is calculated, not stored in the database.
// True when the package is at or above the college cap. No CTC means no warning.
driveSchema.virtual('isAboveCap').get(function () {
  return this.ctcLPA != null && this.ctcLPA >= PLACEMENT_CAP_LPA;
});

// The same company + role pair cannot be saved twice BY THE SAME PERSON (MongoDB rejects it with
// error 11000). Two different people can both track "Acme Labs, Intern".
driveSchema.index({ user: 1, company: 1, role: 1 }, { unique: true });

module.exports = mongoose.model('Drive', driveSchema);
