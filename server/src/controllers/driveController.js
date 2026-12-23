const Drive = require('../models/Drive');
const { DRIVE_SOURCES, MAX_DRIVES_PER_USER, STAGES } = require('../config/constants');
const { WITH_CAMPUS, toDriveView } = require('../utils/driveView');
const pickFields = require('../utils/pickFields');
const { daysUntil } = require('../utils/plainDate');
const { roomLeft, limitMessage } = require('../utils/accountLimit');
const { needsCapConfirm, hasConfirmed, sendCapQuestion } = require('../utils/capRule');
const sendError = require('../utils/sendError');

// Every function below only touches the logged-in person's drives. requireAuth (see app.js) has
// already put that person on req.user. A drive that belongs to someone else is answered with
// 404 "not found", the same as a drive that does not exist, so nobody can learn that it is there.

// A student's drive comes in two kinds (see utils/driveView.js). The deadline of a campus drive lives
// on the CampusDrive, so lists are sorted here and not in the database.
const byDeadline = (a, b) => new Date(a.applyDeadline) - new Date(b.applyDeadline);

// The fields a student may send. (The owner comes from the token; the kind and the campus link are only
// set by "Track".) A tracked campus drive belongs to the placement office: there the student owns only
// the stage and the notes.
const OWN_DRIVE_FIELDS = [
  'company',
  'role',
  'ctcLPA',
  'stipendPerMonth',
  'applyDeadline',
  'testDate',
  'stage',
  'hasCodingTest',
  'link',
  'notes',
];
const CAMPUS_DRIVE_FIELDS = ['stage', 'notes'];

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

  // The deadline of a campus drive is on the CampusDrive, so the window is applied after loading.
  // A closed or cancelled campus drive is not worth a reminder.
  const drives = await Drive.find({ user: req.user._id, stage: 'interested' }).populate(WITH_CAMPUS); // "not applied yet"
  const upcoming = drives
    .map(toDriveView)
    .filter((drive) => !drive.campusStatus || drive.campusStatus === 'published')
    .filter((drive) => daysUntil(drive.applyDeadline) >= 0 && daysUntil(drive.applyDeadline) <= days); // today counts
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
  const drive = new Drive({ ...pickFields(req.body, OWN_DRIVE_FIELDS), user: req.user._id, source: 'offcampus' });
  await drive.validate(); // mistakes in the form come first (errorHandler answers with a 400)

  if ((await roomLeft(Drive, req.user._id, MAX_DRIVES_PER_USER)) < 1) {
    return sendError(res, 400, limitMessage(MAX_DRIVES_PER_USER, 'drives'));
  }
  if (needsCapConfirm(drive.isAboveCap, null, drive.stage) && !hasConfirmed(req)) {
    return sendCapQuestion(res);
  }
  await drive.save();
  res.status(201).json(toDriveView(drive));
}

// PUT /api/drives/:id -> change a drive.
async function updateDrive(req, res) {
  const drive = await Drive.findOne({ _id: req.params.id, user: req.user._id }).populate(WITH_CAMPUS);
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  const allowed = drive.source === 'campus' ? CAMPUS_DRIVE_FIELDS : OWN_DRIVE_FIELDS;
  await changeDrive(req, res, drive, pickFields(req.body, allowed));
}

// PATCH /api/drives/:id/stage -> change only the stage, e.g. { "stage": "applied" }.
async function updateDriveStage(req, res) {
  const stage = req.body?.stage;
  if (!STAGES.includes(stage)) {
    return sendError(res, 400, 'Stage must be one of: ' + STAGES.join(', '));
  }
  const drive = await Drive.findOne({ _id: req.params.id, user: req.user._id }).populate(WITH_CAMPUS);
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  await changeDrive(req, res, drive, { stage });
}

// Applies the changes to a loaded drive, checks them, saves it and sends the answer.
async function changeDrive(req, res, drive, changes) {
  const oldStage = drive.stage;
  drive.set(changes);
  await drive.validate(); // the rules of the model, on the whole drive

  // toDriveView knows the CTC of both kinds: the student's own, or the placement office's.
  if (needsCapConfirm(toDriveView(drive).isAboveCap, oldStage, drive.stage) && !hasConfirmed(req)) {
    return sendCapQuestion(res);
  }
  await drive.save();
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
