const Drive = require('../models/Drive');
const { DRIVE_SOURCES, STAGES } = require('../config/constants');
const { WITH_CAMPUS, toDriveView } = require('../utils/driveView');

// Every function below only touches the logged-in person's drives. requireAuth (see app.js) has
// already put that person on req.user. A drive that belongs to someone else is answered with
// 404 "not found", the same as a drive that does not exist, so nobody can learn that it is there.

// Sends an error in our standard shape. Used for errors we detect ourselves.
// Mongoose errors (bad id, validation, duplicate) are handled by errorHandler.js instead.
function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// A student's drive comes in two kinds (see utils/driveView.js). The deadline of a campus drive lives
// on the CampusDrive, so lists are sorted here and not in the database.
const byDeadline = (a, b) => new Date(a.applyDeadline) - new Date(b.applyDeadline);

// The fields a request may never set: the owner is the token, the kind and the campus link are
// only set by "Track". (Whatever the body says about them is dropped.)
function withoutProtectedFields(body) {
  const clean = { ...body };
  delete clean.user;
  delete clean.source;
  delete clean.campusDrive;
  return clean;
}

// GET /api/drives?stage=applied&source=campus  -> all drives, earliest deadline first.
// Both filters are optional. source is "campus" or "offcampus".
async function getDrives(req, res) {
  const filter = { user: req.user._id };
  if (req.query.stage) {
    if (!STAGES.includes(req.query.stage)) {
      return sendError(res, 400, 'Stage must be one of: ' + STAGES.join(', '));
    }
    filter.stage = req.query.stage;
  }
  if (req.query.source) {
    if (!DRIVE_SOURCES.includes(req.query.source)) {
      return sendError(res, 400, 'Source must be one of: ' + DRIVE_SOURCES.join(', '));
    }
    // Older drives have no source field, and they are off-campus.
    filter.source = req.query.source === 'campus' ? 'campus' : { $ne: 'campus' };
  }
  const drives = await Drive.find(filter).populate(WITH_CAMPUS);
  res.json(drives.map(toDriveView).sort(byDeadline));
}

// GET /api/drives/upcoming?days=7 -> drives not applied to yet, with a deadline in the next N days.
async function getUpcomingDrives(req, res) {
  const days = req.query.days === undefined ? 7 : Number(req.query.days);
  if (!Number.isInteger(days) || days < 1) {
    return sendError(res, 400, 'days must be a whole number of 1 or more');
  }

  // The window starts at midnight today (server local time) and covers N more days.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfWindow = new Date(startOfToday.getTime() + (days + 1) * 24 * 60 * 60 * 1000);

  // The deadline of a campus drive is on the CampusDrive, so the window is applied after loading.
  // A closed or cancelled campus drive is not worth a reminder.
  const drives = await Drive.find({ user: req.user._id, stage: 'interested' }).populate(WITH_CAMPUS); // "not applied yet"
  const upcoming = drives
    .map(toDriveView)
    .filter((drive) => !drive.campusStatus || drive.campusStatus === 'published')
    .filter((drive) => new Date(drive.applyDeadline) >= startOfToday && new Date(drive.applyDeadline) < endOfWindow);
  res.json(upcoming.sort(byDeadline));
}

// GET /api/drives/:id -> one drive.
// A badly formed id makes Mongoose throw a CastError, which errorHandler turns into a 400.
async function getDriveById(req, res) {
  const drive = await Drive.findOne({ _id: req.params.id, user: req.user._id }).populate(WITH_CAMPUS);
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.json(toDriveView(drive));
}

// POST /api/drives -> create the student's OWN drive (off-campus). 201 means "created".
// Campus drives are made by the placement office and tracked with POST /api/campus-drives/:id/track.
async function createDrive(req, res) {
  // The owner is set here from the token, and the kind is always off-campus.
  const drive = await Drive.create({ ...withoutProtectedFields(req.body), user: req.user._id, source: 'offcampus' });
  res.status(201).json(toDriveView(drive));
}

// PUT /api/drives/:id -> change a drive.
// returnDocument: 'after' returns the updated drive (not the old one).
// runValidators: true applies the schema rules on updates too.
async function updateDrive(req, res) {
  const existing = await Drive.findOne({ _id: req.params.id, user: req.user._id });
  if (!existing) {
    return sendError(res, 404, 'Drive not found');
  }

  // A tracked campus drive belongs to the placement office: the student owns only the stage and
  // the notes, so everything else in the request is ignored. An off-campus drive is fully theirs.
  let changes = withoutProtectedFields(req.body);
  if (existing.source === 'campus') {
    changes = {};
    if (req.body.stage !== undefined) changes.stage = req.body.stage;
    if (req.body.notes !== undefined) changes.notes = req.body.notes;
  }

  const drive = await Drive.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    changes,
    { returnDocument: 'after', runValidators: true }
  ).populate(WITH_CAMPUS);
  res.json(toDriveView(drive));
}

// PATCH /api/drives/:id/stage -> change only the stage, e.g. { "stage": "applied" }.
async function updateDriveStage(req, res) {
  const stage = req.body?.stage;
  if (!STAGES.includes(stage)) {
    return sendError(res, 400, 'Stage must be one of: ' + STAGES.join(', '));
  }
  const drive = await Drive.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { stage },
    { returnDocument: 'after', runValidators: true }
  ).populate(WITH_CAMPUS);
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.json(toDriveView(drive));
}

// DELETE /api/drives/:id -> remove a drive. 204 means "done, nothing to send back".
// For a tracked campus drive this is "untrack": only the student's own entry is deleted, the
// campus drive and everyone else's tracking stay.
async function deleteDrive(req, res) {
  const drive = await Drive.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.status(204).send();
}

module.exports = {
  getDrives,
  getUpcomingDrives,
  getDriveById,
  createDrive,
  updateDrive,
  updateDriveStage,
  deleteDrive,
};
