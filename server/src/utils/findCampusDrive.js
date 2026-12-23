const CampusDrive = require('../models/CampusDrive');
const sendError = require('./sendError');

// Loads the campus drive in the URL for an admin route, or answers 404 (returns null, so the caller stops).
async function findCampusDrive(req, res) {
  const drive = await CampusDrive.findById(req.params.id);
  if (!drive) sendError(res, 404, 'Campus drive not found');
  return drive;
}

module.exports = findCampusDrive;
