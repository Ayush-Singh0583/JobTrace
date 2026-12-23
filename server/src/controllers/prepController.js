// THE ONE PLACE where drive code and problem code meet.
//
// The drive tracker (Drive model, driveController, driveRoutes) and the practice log (Problem
// model, problemController, problemRoutes) do not import each other. The only feature that needs
// both is "prep for a drive's coding test": it reads one drive and your solved problems.
// That feature lives here, so the link between the two sections is one small file you can point at.
// (tests/separation.test.js checks that no other file crosses over.)
const Drive = require('../models/Drive');
const Problem = require('../models/Problem');
const { weakestTopics } = require('../utils/prep');
const { daysUntil } = require('../utils/plainDate');
const sendError = require('../utils/sendError');

// GET /api/drives/:id/prep -> what to practise before this drive's test.
// { weakestTopics: [{ topic, score }, ...], daysToTest: 5 }. daysToTest is null when no test date is set.
async function getDrivePrep(req, res) {
  // Both lookups are limited to the logged-in person (another person's drive is a 404).
  // A tracked campus drive has its test date on the campus drive, so that is loaded too.
  const drive = await Drive.findOne({ _id: req.params.id, user: req.user._id }).populate('campusDrive');
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }

  const testDate = drive.source === 'campus' ? drive.campusDrive?.testDate : drive.testDate;
  const solved = await Problem.find({ user: req.user._id, status: 'solved' });
  res.json({
    weakestTopics: weakestTopics(solved),
    daysToTest: testDate ? daysUntil(testDate) : null,
  });
}

module.exports = { getDrivePrep };
