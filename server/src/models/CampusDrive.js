const mongoose = require('mongoose');
const { CAMPUS_STATUSES, PLACEMENT_CAP_LPA } = require('../config/constants');

// A drive made by the placement office (an admin). Students do not own it: they "track" it, which
// creates their own Drive that points here (see models/Drive.js). The rules for the shared fields
// (company, role, ctcLPA, ...) are the same as for a student's own drive.

// "ise, CSE , ise" -> ["ise", "CSE"]: trimmed, no empty names, no repeats (capitals ignored).
function cleanBranches(list) {
  if (!Array.isArray(list)) return list; // not a list: Mongoose reports the cast error
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const name = typeof item === 'string' ? item.trim() : item;
    if (name === '' || name === undefined || name === null) continue;
    const key = String(name).toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  }
  return out;
}

const campusDriveSchema = new mongoose.Schema(
  {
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
    hasCodingTest: {
      type: Boolean,
      default: false,
    },
    link: {
      type: String,
      trim: true,
      match: [/^https?:\/\//, 'Link must start with http:// or https://'],
    },
    description: {
      type: String,
      maxlength: [2000, 'Description must be at most 2000 characters'],
    },
    // Who may apply. An empty branch list means "every branch"; no minCgpa means "any CGPA".
    eligibility: {
      branches: {
        type: [{ type: String, maxlength: [40, 'A branch name must be at most 40 characters'] }],
        set: cleanBranches,
        validate: [(list) => list.length <= 20, 'At most 20 branches'],
        default: [],
      },
      minCgpa: {
        type: Number,
        cast: 'Minimum CGPA must be a number',
        min: [0, 'Minimum CGPA must be between 0 and 10'],
        max: [10, 'Minimum CGPA must be between 0 and 10'],
      },
    },
    // draft -> published -> closed or cancelled. Only published drives are shown to students.
    status: {
      type: String,
      enum: { values: CAMPUS_STATUSES, message: 'Status must be one of: ' + CAMPUS_STATUSES.join(', ') },
      default: 'draft',
    },
    publishedAt: Date,
    // Archived = hidden from the office's normal list. A published drive is never deleted (students
    // may be tracking it), only closed or cancelled and then archived.
    isArchived: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

campusDriveSchema.virtual('isAboveCap').get(function () {
  return this.ctcLPA != null && this.ctcLPA >= PLACEMENT_CAP_LPA;
});

module.exports = mongoose.model('CampusDrive', campusDriveSchema);
