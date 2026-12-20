// The student's side of campus drives: see what the placement office published, and track a drive.
// (The office's own screens are in adminCampusDriveController.js.)
const CampusDrive = require('../models/CampusDrive');
const Drive = require('../models/Drive');
const Application = require('../models/Application');
const Profile = require('../models/Profile');
const { WITH_CAMPUS, toDriveView } = require('../utils/driveView');
const { getApplyBlock, isDeadlinePassed, makeSnapshot } = require('../utils/applyRules');

function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// GET /api/campus-drives -> the published drives, newest first. For THIS student each one says:
//   tracked             the id of their own drive, or null
//   application         "applied", "withdrawn", or null (never applied)
//   applyBlockedReason  why they cannot apply right now (profile, deadline, branch, CGPA), or null
async function listCampusDrives(req, res) {
  const drives = await CampusDrive.find({ status: 'published', isArchived: { $ne: true } }).sort({
    publishedAt: -1,
    createdAt: -1,
  });
  const mine = await Drive.find({ user: req.user._id, campusDrive: { $in: drives.map((d) => d._id) } }, 'campusDrive');
  const trackedBy = new Map(mine.map((d) => [String(d.campusDrive), String(d._id)]));
  const applications = await Application.find({ user: req.user._id, campusDrive: { $in: drives.map((d) => d._id) } }, 'campusDrive status');
  const applicationBy = new Map(applications.map((a) => [String(a.campusDrive), a.status]));
  const profile = await Profile.findOne({ user: req.user._id });

  res.json(
    drives.map((drive) => {
      const application = applicationBy.get(String(drive._id)) || null;
      return {
        ...drive.toJSON(),
        tracked: trackedBy.get(String(drive._id)) || null,
        application,
        applyBlockedReason: application === 'applied' ? null : getApplyBlock(drive, profile) || null,
      };
    })
  );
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

// POST /api/campus-drives/:id/apply -> "Apply via placement office". Sends a COPY of the student's
// profile to the office (the snapshot), tracks the drive, and moves it to "applied".
async function applyToCampusDrive(req, res) {
  const campusDrive = await CampusDrive.findOne({ _id: req.params.id, status: { $ne: 'draft' }, isArchived: { $ne: true } });
  if (!campusDrive) {
    return sendError(res, 404, 'Campus drive not found');
  }

  const existing = await Application.findOne({ user: req.user._id, campusDrive: campusDrive._id });
  if (existing && existing.status === 'applied') {
    return sendError(res, 409, 'You have already applied to this drive');
  }

  const profile = await Profile.findOne({ user: req.user._id });
  const block = getApplyBlock(campusDrive, profile);
  if (block) {
    return sendError(res, 400, block);
  }

  // The snapshot is the only personal data the office ever gets, and it is built here from the saved profile.
  const snapshot = makeSnapshot(profile, req.user.email);
  let application = existing;
  try {
    if (application) {
      // They withdrew earlier and are applying again: the old row is reused with a fresh copy of the profile.
      application.set({ profileSnapshot: snapshot, appliedAt: new Date(), status: 'applied' });
      await application.save();
    } else {
      application = await Application.create({ user: req.user._id, campusDrive: campusDrive._id, profileSnapshot: snapshot });
    }
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'You have already applied to this drive');
    }
    throw err;
  }

  // Applying also tracks the drive, and moves it to "applied". A drive that is already further along
  // (test, interview, ...) is left where it is.
  await Drive.findOneAndUpdate(
    { user: req.user._id, campusDrive: campusDrive._id },
    { $setOnInsert: { source: 'campus', stage: 'applied' } },
    { upsert: true }
  );
  await Drive.updateOne({ user: req.user._id, campusDrive: campusDrive._id, stage: 'interested' }, { stage: 'applied' });

  const drive = await Drive.findOne({ user: req.user._id, campusDrive: campusDrive._id }).populate(WITH_CAMPUS);
  res.status(201).json({ application: { status: application.status, appliedAt: application.appliedAt }, drive: toDriveView(drive) });
}

// POST /api/campus-drives/:id/withdraw -> take the application back, until the deadline has passed.
// The office's list no longer shows it, and the stage goes back from "applied" to "interested".
async function withdrawFromCampusDrive(req, res) {
  const campusDrive = await CampusDrive.findOne({ _id: req.params.id, status: { $ne: 'draft' } });
  const application = campusDrive && (await Application.findOne({ user: req.user._id, campusDrive: campusDrive._id, status: 'applied' }));
  if (!application) {
    return sendError(res, 404, 'You have not applied to this drive');
  }
  if (isDeadlinePassed(campusDrive.applyDeadline)) {
    return sendError(res, 400, 'The apply deadline has passed, so the application can no longer be withdrawn');
  }

  application.status = 'withdrawn';
  await application.save();
  await Drive.updateOne({ user: req.user._id, campusDrive: campusDrive._id, stage: 'applied' }, { stage: 'interested' });
  res.json({ application: { status: application.status, appliedAt: application.appliedAt } });
}

module.exports = { listCampusDrives, trackCampusDrive, applyToCampusDrive, withdrawFromCampusDrive };
