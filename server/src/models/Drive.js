const mongoose = require('mongoose');
const { DRIVE_SOURCES, PLACEMENT_CAP_LPA, STAGES } = require('../config/constants');

// A drive the student tracks from the placement office has no company, role or deadline of its own:
// those come from the CampusDrive. So they are only required for the student's own (off-campus) drives.
// (On an update there is no document, so the rule applies: updates come from the student's own form
// and must keep a company and a role. The controller never sends official fields for a campus drive.)
function isOffCampus() {
  return !(this && this.source === 'campus');
}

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
    // "campus": tracked from the placement office (official fields come from the CampusDrive through
    // populate, the student owns only stage and notes). "offcampus": typed in by the student.
    // Drives saved before this field existed have no source, and count as off-campus.
    source: {
      type: String,
      enum: { values: DRIVE_SOURCES, message: 'Source must be one of: ' + DRIVE_SOURCES.join(', ') },
      default: 'offcampus',
    },
    campusDrive: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CampusDrive',
    },
    company: {
      type: String,
      required: [isOffCampus, 'Company is required'],
      trim: true,
      minlength: [2, 'Company must be at least 2 characters'],
      maxlength: [80, 'Company must be at most 80 characters'],
    },
    role: {
      type: String,
      required: [isOffCampus, 'Role is required'],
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
      required: [isOffCampus, 'Apply deadline is required'],
    },
    testDate: {
      type: Date,
      cast: 'Test date must be a valid date',
    },
    stage: {
      type: String,
      required: [true, 'Stage is required'], // so it cannot be emptied later (a new drive gets the default)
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
// error 11000). Two different people can both track "Acme Labs, Intern". The collation with strength 2
// ignores capitals, so "google" is the same company as "Google".
// Only drives that have a company are in this index: tracked campus drives have none, and without
// the filter all of a student's campus drives would count as the same (empty) company + role.
driveSchema.index(
  { user: 1, company: 1, role: 1 },
  {
    name: 'one_drive_per_company_and_role',
    unique: true,
    collation: { locale: 'en', strength: 2 },
    partialFilterExpression: { company: { $exists: true } },
  }
);

// A student can track a campus drive only once.
driveSchema.index(
  { user: 1, campusDrive: 1 },
  { unique: true, partialFilterExpression: { campusDrive: { $exists: true } } }
);

// For the placement office's counts ("how many students track this drive?"). Without it MongoDB would
// have to read every drive of every student.
driveSchema.index({ campusDrive: 1 }, { partialFilterExpression: { campusDrive: { $exists: true } } });

module.exports = mongoose.model('Drive', driveSchema);
