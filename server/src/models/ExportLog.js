const mongoose = require('mongoose');

// One row each time an admin downloads the applicants of a campus drive as CSV.
// The office can see who exported what and when; it is a record of the downloads, not of the data.
const exportLogSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  campusDrive: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusDrive', required: true },
  // How many students were in the file.
  rowCount: { type: Number, required: true, min: 0 },
  exportedAt: { type: Date, default: Date.now },
});

exportLogSchema.index({ campusDrive: 1, exportedAt: -1 });

module.exports = mongoose.model('ExportLog', exportLogSchema);
