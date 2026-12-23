// The student's side of campus drives: see what the placement office published, and track a drive.
// (The office's own screens are in adminCampusDriveController.js.)
const mongoose = require('mongoose');
const { MAX_DRIVES_PER_USER } = require('../config/constants');
const CampusDrive = require('../models/CampusDrive');
const Drive = require('../models/Drive');
const Application = require('../models/Application');
const Profile = require('../models/Profile');
const { WITH_CAMPUS, toDriveView } = require('../utils/driveView');
const { getApplyBlock, isDeadlinePassed, makeSnapshot } = require('../utils/applyRules');
const { roomLeft, limitMessage } = require('../utils/accountLimit');
const { hasConfirmed, sendCapQuestion } = require('../utils/capRule');
const sendError = require('../utils/sendError');

const ALREADY_APPLIED = 'You have already applied to this drive';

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
  if ((await roomLeft(Drive, req.user._id, MAX_DRIVES_PER_USER)) < 1) {
    return sendError(res, 400, limitMessage(MAX_DRIVES_PER_USER, 'drives'));
  }

  const drive = await Drive.create({ user: req.user._id, source: 'campus', campusDrive: campusDrive._id });
  await drive.populate(WITH_CAMPUS);
  res.status(201).json(toDriveView(drive));
}

// POST /api/campus-drives/:id/apply -> "Apply via placement office". Sends a COPY of the student's
// profile to the office (the snapshot), tracks the drive, and moves it to "applied".
//
// Everything happens in one transaction: either all of it is saved, or nothing. Without it, a crash after
// the first save would leave an application at the office while the student's own list still says
// "interested". When two requests get in each other's way, MongoDB runs the function again from the top,
// and then it sees what the other one did. (A transaction needs a MongoDB "replica set". Atlas is one.)
// The function returns what to answer, and the answer is sent after the save has really happened.
async function applyToCampusDrive(req, res) {
  const user = req.user._id;
  const result = await mongoose.connection.transaction(async (session) => {
    const campusDrive = await CampusDrive.findOne({ _id: req.params.id, status: { $ne: 'draft' }, isArchived: { $ne: true } }).session(session);
    if (!campusDrive) {
      return { status: 404, message: 'Campus drive not found' };
    }

    let application = await Application.findOne({ user, campusDrive: campusDrive._id }).session(session);
    if (application?.status === 'applied') {
      return { status: 409, message: ALREADY_APPLIED };
    }

    const profile = await Profile.findOne({ user }).session(session);
    const block = getApplyBlock(campusDrive, profile);
    if (block) {
      return { status: 400, message: block };
    }
    const tracked = await Drive.exists({ user, campusDrive: campusDrive._id }).session(session);
    if (!tracked && (await roomLeft(Drive, user, MAX_DRIVES_PER_USER)) < 1) {
      return { status: 400, message: limitMessage(MAX_DRIVES_PER_USER, 'drives') };
    }
    if (campusDrive.isAboveCap && !hasConfirmed(req)) {
      return { capQuestion: true };
    }

    // The snapshot is the only personal data the office ever gets, and it is built here from the saved
    // profile. After a withdrawal the old application is used again, with a fresh copy of the profile.
    if (!application) {
      application = new Application({ user, campusDrive: campusDrive._id });
    }
    application.set({ profileSnapshot: makeSnapshot(profile, req.user.email), appliedAt: new Date(), status: 'applied' });
    await application.save({ session });

    // Applying also tracks the drive, and moves it to "applied". A drive that is already further along
    // (test, interview, ...) is left where it is.
    const drive = await Drive.findOneAndUpdate(
      { user, campusDrive: campusDrive._id },
      { $setOnInsert: { source: 'campus', stage: 'applied' } },
      { upsert: true, returnDocument: 'after', session }
    );
    if (drive.stage === 'interested') {
      drive.stage = 'applied';
      await drive.save({ session });
    }
    await drive.populate({ ...WITH_CAMPUS, options: { session } });
    return { application, drive };
  });

  if (result.capQuestion) return sendCapQuestion(res);
  if (result.message) return sendError(res, result.status, result.message);
  const { application, drive } = result;
  res.status(201).json({ application: { status: application.status, appliedAt: application.appliedAt }, drive: toDriveView(drive) });
}

// POST /api/campus-drives/:id/withdraw -> take the application back, until the deadline has passed.
// The office's list no longer shows it, and the stage goes back from "applied" to "interested". Both or
// neither, like applying.
async function withdrawFromCampusDrive(req, res) {
  const user = req.user._id;
  const result = await mongoose.connection.transaction(async (session) => {
    const campusDrive = await CampusDrive.findOne({ _id: req.params.id, status: { $ne: 'draft' } }).session(session);
    const application = campusDrive && (await Application.findOne({ user, campusDrive: campusDrive._id, status: 'applied' }).session(session));
    if (!application) {
      return { status: 404, message: 'You have not applied to this drive' };
    }
    if (isDeadlinePassed(campusDrive.applyDeadline)) {
      return { status: 400, message: 'The apply deadline has passed, so the application can no longer be withdrawn' };
    }

    application.status = 'withdrawn';
    await application.save({ session });
    await Drive.updateOne({ user, campusDrive: campusDrive._id, stage: 'applied' }, { stage: 'interested' }, { session });
    return { application };
  });

  if (result.message) return sendError(res, result.status, result.message);
  res.json({ application: { status: result.application.status, appliedAt: result.application.appliedAt } });
}

module.exports = { listCampusDrives, trackCampusDrive, applyToCampusDrive, withdrawFromCampusDrive };
