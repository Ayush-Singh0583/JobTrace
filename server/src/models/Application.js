const mongoose = require('mongoose');

// A student's application to a campus drive through the placement office.
// profileSnapshot is a COPY of the profile fields at the moment of applying: it is the only
// personal data an admin ever sees.
const profileSnapshotSchema = new mongoose.Schema(
  {
    fullName: String,
    usn: String,
    branch: String,
    phone: String,
    email: String,
    cgpa: Number,
    tenthPercent: Number,
    twelfthPercent: Number,
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    campusDrive: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusDrive', required: true },
    profileSnapshot: { type: profileSnapshotSchema, required: true },
    appliedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['applied', 'withdrawn'], default: 'applied' },
  },
  { timestamps: true }
);

// One application per student per campus drive.
applicationSchema.index({ user: 1, campusDrive: 1 }, { unique: true });

// For the office's applicants list and its counts: all applications of one drive.
applicationSchema.index({ campusDrive: 1, status: 1 });

module.exports = mongoose.model('Application', applicationSchema);
