const Drive = require('../models/Drive');
const { STAGES } = require('../config/constants');

// Sends an error in our standard shape. Used for errors we detect ourselves.
// Mongoose errors (bad id, validation, duplicate) are handled by errorHandler.js instead.
function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// GET /api/drives?stage=applied  -> all drives, earliest deadline first.
async function getDrives(req, res) {
  const filter = {};
  if (req.query.stage) {
    if (!STAGES.includes(req.query.stage)) {
      return sendError(res, 400, 'Stage must be one of: ' + STAGES.join(', '));
    }
    filter.stage = req.query.stage;
  }
  const drives = await Drive.find(filter).sort({ applyDeadline: 1 });
  res.json(drives);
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

  const drives = await Drive.find({
    stage: 'interested', // "not applied yet"
    applyDeadline: { $gte: startOfToday, $lt: endOfWindow },
  }).sort({ applyDeadline: 1 });
  res.json(drives);
}

// GET /api/drives/:id -> one drive.
// A badly formed id makes Mongoose throw a CastError, which errorHandler turns into a 400.
async function getDriveById(req, res) {
  const drive = await Drive.findById(req.params.id);
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.json(drive);
}

// POST /api/drives -> create a drive. 201 means "created".
async function createDrive(req, res) {
  const drive = await Drive.create(req.body);
  res.status(201).json(drive);
}

// PUT /api/drives/:id -> change a drive.
// returnDocument: 'after' returns the updated drive (not the old one).
// runValidators: true applies the schema rules on updates too.
async function updateDrive(req, res) {
  const drive = await Drive.findByIdAndUpdate(req.params.id, req.body ?? {}, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.json(drive);
}

// PATCH /api/drives/:id/stage -> change only the stage, e.g. { "stage": "applied" }.
async function updateDriveStage(req, res) {
  const stage = req.body?.stage;
  if (!STAGES.includes(stage)) {
    return sendError(res, 400, 'Stage must be one of: ' + STAGES.join(', '));
  }
  const drive = await Drive.findByIdAndUpdate(
    req.params.id,
    { stage },
    { returnDocument: 'after', runValidators: true }
  );
  if (!drive) {
    return sendError(res, 404, 'Drive not found');
  }
  res.json(drive);
}

// DELETE /api/drives/:id -> remove a drive. 204 means "done, nothing to send back".
async function deleteDrive(req, res) {
  const drive = await Drive.findByIdAndDelete(req.params.id);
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
