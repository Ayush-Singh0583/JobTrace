// The placement office's side of campus drives. Everything here is about the DRIVE itself.
// The only things said about students are counts: how many track a drive, how many are at each
// stage, how many applied. No student id, name, notes or stage-by-person ever leaves this file.
const CampusDrive = require('../models/CampusDrive');
const Drive = require('../models/Drive');
const Application = require('../models/Application');
const ExportLog = require('../models/ExportLog');
const { toCsv } = require('../utils/csv');
const ProblemSet = require('../models/ProblemSet');
const User = require('../models/User');
const { STAGES } = require('../config/constants');

function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// The only fields an admin may send. (status, publishedAt and isArchived change through their own routes.)
const EDITABLE_FIELDS = [
  'company',
  'role',
  'ctcLPA',
  'stipendPerMonth',
  'applyDeadline',
  'testDate',
  'hasCodingTest',
  'link',
  'description',
  'eligibility',
];

function pickEditable(body) {
  const picked = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) picked[field] = body[field];
  }
  return picked;
}

// An empty text box arrives as "". For the optional fields that means "no value".
// (Mongoose would cast "" to null for a number or a date, but would keep "" for a text.)
const OPTIONAL_TEXT = ['link', 'description'];
function clearEmptyOptionals(doc, picked) {
  for (const field of OPTIONAL_TEXT) {
    if (picked[field] === '') doc.set(field, undefined);
  }
  for (const field of ['ctcLPA', 'stipendPerMonth', 'testDate']) {
    if (picked[field] === '' || picked[field] === null) doc.set(field, undefined);
  }
  if (picked.eligibility && (picked.eligibility.minCgpa === '' || picked.eligibility.minCgpa === null)) {
    doc.set('eligibility.minCgpa', undefined);
  }
}

// How many students track each of these campus drives: Map of "driveId" -> count.
async function trackerCounts(ids) {
  const rows = await Drive.aggregate([
    { $match: { campusDrive: { $in: ids } } },
    { $group: { _id: '$campusDrive', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

// GET /api/admin/overview -> totals only.
async function getOverview(req, res) {
  const [students, publishedDrives, problemSets, applications] = await Promise.all([
    User.countDocuments(),
    CampusDrive.countDocuments({ status: 'published', isArchived: { $ne: true } }),
    ProblemSet.countDocuments(),
    Application.countDocuments({ status: 'applied' }),
  ]);
  res.json({ students, publishedDrives, problemSets, applications });
}

// GET /api/admin/campus-drives?archived=true -> newest first. Archived drives only with ?archived=true.
async function listCampusDrives(req, res) {
  const archived = req.query.archived === 'true';
  const drives = await CampusDrive.find({ isArchived: archived }).sort({ createdAt: -1 });
  const counts = await trackerCounts(drives.map((d) => d._id));
  res.json(drives.map((drive) => ({ ...drive.toJSON(), studentsTracking: counts.get(String(drive._id)) || 0 })));
}

// POST /api/admin/campus-drives -> a new drive, always a draft (students cannot see it yet).
async function createCampusDrive(req, res) {
  const drive = new CampusDrive(pickEditable(req.body));
  clearEmptyOptionals(drive, pickEditable(req.body));
  await drive.save();
  res.status(201).json(drive);
}

// Finds one drive or answers 404 (returns null, so the caller stops).
async function findDrive(req, res) {
  const drive = await CampusDrive.findById(req.params.id);
  if (!drive) sendError(res, 404, 'Campus drive not found');
  return drive;
}

// GET /api/admin/campus-drives/:id
async function getCampusDrive(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  res.json(drive);
}

// PUT /api/admin/campus-drives/:id -> change a draft or a published drive. Students who track a
// published drive see the change at once, and "Updated by placement office" appears for them.
async function updateCampusDrive(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  if (drive.status === 'closed' || drive.status === 'cancelled') {
    return sendError(res, 409, `A ${drive.status} drive can no longer be edited`);
  }
  const picked = pickEditable(req.body);
  drive.set(picked);
  clearEmptyOptionals(drive, picked);
  await drive.save(); // save() checks every rule on the whole drive
  res.json(drive);
}

// Moves a drive from one status to another, only if it is in one of the allowed statuses.
async function changeStatus(req, res, { from, to, message, extra }) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  if (!from.includes(drive.status)) {
    return sendError(res, 409, message(drive.status));
  }
  drive.status = to;
  if (extra) extra(drive);
  await drive.save();
  res.json(drive);
}

// POST /api/admin/campus-drives/:id/publish -> students can see and track it.
const publishCampusDrive = (req, res) =>
  changeStatus(req, res, {
    from: ['draft'],
    to: 'published',
    message: (status) => `Only a draft can be published (this drive is ${status})`,
    extra: (drive) => {
      drive.publishedAt = new Date();
    },
  });

// POST /api/admin/campus-drives/:id/close -> applications are over. Trackers see "Closed".
const closeCampusDrive = (req, res) =>
  changeStatus(req, res, {
    from: ['published'],
    to: 'closed',
    message: (status) => `Only a published drive can be closed (this drive is ${status})`,
  });

// POST /api/admin/campus-drives/:id/cancel -> the company called it off. Trackers see "Cancelled".
const cancelCampusDrive = (req, res) =>
  changeStatus(req, res, {
    from: ['published'],
    to: 'cancelled',
    message: (status) => `Only a published drive can be cancelled (this drive is ${status})`,
  });

// POST /api/admin/campus-drives/:id/archive -> hides a finished drive from the office's list.
// Trackers keep their entry. A drive that is still open must be closed or cancelled first.
async function archiveCampusDrive(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  if (drive.status !== 'closed' && drive.status !== 'cancelled') {
    return sendError(res, 409, 'Close or cancel the drive before archiving it');
  }
  drive.isArchived = true;
  await drive.save();
  res.json(drive);
}

// DELETE /api/admin/campus-drives/:id -> only a draft (nobody can be tracking it). After that a
// drive is closed or cancelled and archived, never deleted.
async function deleteCampusDrive(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  if (drive.status !== 'draft') {
    return sendError(res, 409, 'Only a draft can be deleted. Close or cancel the drive, then archive it');
  }
  await drive.deleteOne();
  res.status(204).send();
}

// GET /api/admin/campus-drives/:id/stats -> counts only:
// { studentsTracking, byStage: { interested: 3, applied: 1, ... }, applications }
async function getCampusDriveStats(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;

  const stageRows = await Drive.aggregate([
    { $match: { campusDrive: drive._id } },
    { $group: { _id: '$stage', count: { $sum: 1 } } },
  ]);
  const byStage = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
  for (const row of stageRows) byStage[row._id] = row.count;

  res.json({
    studentsTracking: Object.values(byStage).reduce((sum, n) => sum + n, 0),
    byStage,
    applications: await Application.countDocuments({ campusDrive: drive._id, status: 'applied' }),
  });
}

// The students who applied through the office (not the withdrawn ones), in the order they applied.
// This is the ONLY personal data the office sees: the profile snapshot each student chose to share by
// applying. No user id, and nothing from the student's own drives, stages, notes or problems.
// The fields are copied one by one on purpose, so a new field never leaks by accident.
// The list and the CSV export both use this, so they always hold the same people.
async function loadApplicants(campusDriveId) {
  const applications = await Application.find({ campusDrive: campusDriveId, status: 'applied' }).sort({ appliedAt: 1 }).lean();
  return applications.map((application) => ({
    fullName: application.profileSnapshot.fullName,
    usn: application.profileSnapshot.usn,
    branch: application.profileSnapshot.branch,
    phone: application.profileSnapshot.phone,
    email: application.profileSnapshot.email,
    cgpa: application.profileSnapshot.cgpa,
    tenthPercent: application.profileSnapshot.tenthPercent,
    twelfthPercent: application.profileSnapshot.twelfthPercent,
    appliedAt: application.appliedAt,
  }));
}

// GET /api/admin/campus-drives/:id/applicants
async function getApplicants(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;
  res.json(await loadApplicants(drive._id));
}

// The columns of the CSV file, in order: the heading and where the value comes from.
const EXPORT_COLUMNS = [
  ['Full name', (a) => a.fullName],
  ['USN', (a) => a.usn],
  ['Branch', (a) => a.branch],
  ['Phone', (a) => a.phone],
  ['Email', (a) => a.email],
  ['CGPA', (a) => a.cgpa],
  ['10th %', (a) => a.tenthPercent],
  ['12th %', (a) => a.twelfthPercent],
  ['Applied at', (a) => a.appliedAt.toISOString()],
];

// The CSV text for a list of applicants (see loadApplicants).
function applicantsToCsv(applicants) {
  return toCsv(
    EXPORT_COLUMNS.map(([heading]) => heading),
    applicants.map((applicant) => EXPORT_COLUMNS.map(([, getValue]) => getValue(applicant)))
  );
}

// GET /api/admin/campus-drives/:id/export -> the applicants as a CSV file.
// The same people as the applicants list (withdrawn students are not in it). Every download is
// written to the export log FIRST: if the log cannot be saved, no file is sent.
async function exportApplicants(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;

  const applicants = await loadApplicants(drive._id);
  await ExportLog.create({ admin: req.admin._id, campusDrive: drive._id, rowCount: applicants.length });

  const csv = applicantsToCsv(applicants);
  // The file name uses only letters, digits and dashes, so a company name cannot break the header.
  const company = drive.company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'drive';
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="applicants-${company}.csv"`);
  res.send(csv);
}

// GET /api/admin/campus-drives/:id/exports -> who downloaded the applicants, newest first.
// Shows the admin's NAME (admins are staff, not students) and how many students were in the file.
async function getExportHistory(req, res) {
  const drive = await findDrive(req, res);
  if (!drive) return;

  const logs = await ExportLog.find({ campusDrive: drive._id }).sort({ exportedAt: -1 }).limit(50).populate('admin', 'name').lean();
  res.json(
    logs.map((log) => ({
      _id: log._id,
      exportedAt: log.exportedAt,
      rowCount: log.rowCount,
      adminName: log.admin ? log.admin.name : 'Removed admin',
    }))
  );
}

module.exports = {
  getOverview,
  listCampusDrives,
  createCampusDrive,
  getCampusDrive,
  updateCampusDrive,
  publishCampusDrive,
  closeCampusDrive,
  cancelCampusDrive,
  archiveCampusDrive,
  deleteCampusDrive,
  getCampusDriveStats,
  getApplicants,
  exportApplicants,
  getExportHistory,
  loadApplicants,
  applicantsToCsv,
};
