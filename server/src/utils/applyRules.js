// The rules for applying to a campus drive through the placement office.
// One place, used by the apply route (to refuse) and by the drive list (to say why the button is off).

const { daysUntil } = require('./plainDate');

// The profile fields the office receives. (The email comes from the account.)
const PROFILE_FIELDS = ['fullName', 'usn', 'branch', 'phone', 'cgpa', 'tenthPercent', 'twelfthPercent'];

// True when every profile field has a value.
function isProfileComplete(profile) {
  return Boolean(profile) && PROFILE_FIELDS.every((field) => profile[field] !== undefined && profile[field] !== null && profile[field] !== '');
}

// The deadline DAY itself is still open. It has passed once that day is over in India.
function isDeadlinePassed(applyDeadline, now = new Date()) {
  return daysUntil(applyDeadline, now) < 0;
}

// The copy of the profile that the office receives when the student applies.
function makeSnapshot(profile, email) {
  return {
    fullName: profile.fullName,
    usn: profile.usn,
    branch: profile.branch,
    phone: profile.phone,
    email,
    cgpa: profile.cgpa,
    tenthPercent: profile.tenthPercent,
    twelfthPercent: profile.twelfthPercent,
  };
}

// Why this student cannot apply right now, as a message, or '' when they can.
// Checked in this order: drive status, profile, deadline, branch, CGPA.
function getApplyBlock(campusDrive, profile, now = new Date()) {
  if (campusDrive.status === 'closed') return 'This drive is closed, so applications are over';
  if (campusDrive.status === 'cancelled') return 'This drive was cancelled';
  if (campusDrive.status !== 'published') return 'This drive is not open for applications';

  if (!isProfileComplete(profile)) {
    return 'Complete your profile first: the placement office needs your name, USN, branch, phone, CGPA and 10th and 12th percentages';
  }
  if (isDeadlinePassed(campusDrive.applyDeadline, now)) return 'The apply deadline has passed';

  const branches = campusDrive.eligibility?.branches ?? [];
  if (branches.length > 0 && !branches.some((b) => b.toLowerCase() === profile.branch.trim().toLowerCase())) {
    return `This drive is open only to these branches: ${branches.join(', ')} (your profile says ${profile.branch})`;
  }
  const minCgpa = campusDrive.eligibility?.minCgpa;
  if (minCgpa !== undefined && minCgpa !== null && profile.cgpa < minCgpa) {
    const limit = Number.isInteger(minCgpa) ? minCgpa.toFixed(1) : minCgpa; // 8 -> "8.0", but 7.75 stays 7.75
    return `This drive needs a CGPA of at least ${limit} (your profile says ${profile.cgpa})`;
  }
  return '';
}

module.exports = { PROFILE_FIELDS, isProfileComplete, isDeadlinePassed, makeSnapshot, getApplyBlock };
