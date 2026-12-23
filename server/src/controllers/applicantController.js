// The students who applied to a campus drive through the placement office: the list, the CSV download and
// the record of who downloaded it.
const Application = require('../models/Application');
const ExportLog = require('../models/ExportLog');
const { toCsv } = require('../utils/csv');
const findDrive = require('../utils/findCampusDrive');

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

module.exports = { getApplicants, exportApplicants, getExportHistory, loadApplicants, applicantsToCsv };
