const { PLACEMENT_CAP_LPA } = require('../config/constants');

// What the app sends for one of a student's drives.
//
// An off-campus drive is sent as it is stored. A campus drive stores only the student's own part
// (stage, notes) and a pointer to the CampusDrive, so here the official fields are copied in from
// the CampusDrive (it must be populated). The client then sees the same field names for both kinds,
// and when the placement office changes something, every student who tracks it sees the change.

// Use this when loading drives that will be shown: it fills in drive.campusDrive.
const WITH_CAMPUS = { path: 'campusDrive' };

// Fields the placement office owns on a tracked campus drive.
const OFFICIAL_FIELDS = ['company', 'role', 'ctcLPA', 'stipendPerMonth', 'applyDeadline', 'testDate', 'hasCodingTest', 'link'];

function toDriveView(drive) {
  const view = drive.toJSON();
  if (drive.source !== 'campus') {
    return view;
  }

  const campus = drive.campusDrive && drive.campusDrive.company ? drive.campusDrive.toObject() : null;
  if (!campus) {
    // The campus drive is gone (it cannot be deleted once published, so this should not happen).
    return { ...view, campusDrive: null, company: 'Campus drive (removed)', role: '', applyDeadline: view.createdAt, campusStatus: 'cancelled' };
  }

  for (const field of OFFICIAL_FIELDS) {
    view[field] = campus[field];
  }
  view.campusDrive = String(campus._id);
  view.description = campus.description;
  view.eligibility = campus.eligibility;
  view.campusStatus = campus.status; // published, closed or cancelled
  // True when the office changed the drive after the student started tracking it.
  view.officeUpdated = campus.updatedAt > drive.createdAt;
  view.officeUpdatedAt = campus.updatedAt;
  view.isAboveCap = campus.ctcLPA != null && campus.ctcLPA >= PLACEMENT_CAP_LPA;
  return view;
}

module.exports = { WITH_CAMPUS, OFFICIAL_FIELDS, toDriveView };
