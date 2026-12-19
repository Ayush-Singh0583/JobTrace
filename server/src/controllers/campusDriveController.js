// The student's side of campus drives: see what the placement office published, and track a drive.
// (The office's own screens are in adminCampusDriveController.js.)
const CampusDrive = require('../models/CampusDrive');
const Drive = require('../models/Drive');
const { WITH_CAMPUS, toDriveView } = require('../utils/driveView');

function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// GET /api/campus-drives -> the published drives, newest first. Each one says whether THIS student
// already tracks it: tracked is the id of their own drive, or null.
async function listCampusDrives(req, res) {
  const drives = await CampusDrive.find({ status: 'published', isArchived: { $ne: true } }).sort({
    publishedAt: -1,
    createdAt: -1,
  });
  const mine = await Drive.find({ user: req.user._id, campusDrive: { $in: drives.map((d) => d._id) } }, 'campusDrive');
  const trackedBy = new Map(mine.map((d) => [String(d.campusDrive), String(d._id)]));

  res.json(drives.map((drive) => ({ ...drive.toJSON(), tracked: trackedBy.get(String(drive._id)) || null })));
}

// POST /api/campus-drives/:id/track -> start tracking. Creates the student's own Drive, which holds
// only the stage (starts at "interested") and notes; the official details are read from the campus drive.
async function trackCampusDrive(req, res) {
  const campusDrive = await CampusDrive.findOne({ _id: req.params.id, status: { $ne: 'draft' }, isArchived: { $ne: true } });
  if (!campusDrive) {
    return sendError(res, 404, 'Campus drive not found');
  }
  if (campusDrive.status !== 'published') {
    return sendError(res, 409, `This drive is ${campusDrive.status}, so it can no longer be tracked`);
  }
  if (await Drive.exists({ user: req.user._id, campusDrive: campusDrive._id })) {
    return sendError(res, 409, 'You are already tracking this campus drive');
  }

  const drive = await Drive.create({ user: req.user._id, source: 'campus', campusDrive: campusDrive._id });
  await drive.populate(WITH_CAMPUS);
  res.status(201).json(toDriveView(drive));
}

module.exports = { listCampusDrives, trackCampusDrive };
