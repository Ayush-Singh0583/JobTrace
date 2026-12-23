import { BRANCHES } from '../constants.js'
import { checkOptionalNumber, validateDriveFields } from './driveValidation.js'
import { toDateInputValue } from './format.js'

const EMPTY_VALUES = {
  company: '',
  role: '',
  ctcLPA: '',
  stipendPerMonth: '',
  applyDeadline: '',
  testDate: '',
  hasCodingTest: false,
  link: '',
  description: '',
  branches: [],
  minCgpa: '',
}

// Turns a campus drive from the API into form values (branches are a list of codes).
export function toFormValues(drive) {
  if (!drive) return EMPTY_VALUES
  const branches = drive.eligibility?.branches ?? []
  return {
    company: drive.company,
    role: drive.role,
    ctcLPA: drive.ctcLPA != null ? String(drive.ctcLPA) : '',
    stipendPerMonth: drive.stipendPerMonth != null ? String(drive.stipendPerMonth) : '',
    applyDeadline: toDateInputValue(drive.applyDeadline),
    testDate: toDateInputValue(drive.testDate),
    hasCodingTest: drive.hasCodingTest,
    link: drive.link ?? '',
    description: drive.description ?? '',
    branches: Array.isArray(branches) ? branches : [branches],
    minCgpa: drive.eligibility?.minCgpa != null ? String(drive.eligibility.minCgpa) : '',
  }
}

// An old restriction needs a deliberate choice before the drive can be saved.
export function branchError(branches) {
  return branches.some((code) => !BRANCHES.includes(code))
    ? 'A saved branch is no longer listed. Pick the eligible branches again or clear the list.'
    : ''
}

// The same rules as the server (models/CampusDrive.js). Returns { field: message }.
export function validate(values) {
  const errors = validateDriveFields(values)
  if (values.description.length > 2000) errors.description = 'Description must be at most 2000 characters'

  const branches = branchError(values.branches)
  if (branches) errors['eligibility.branches'] = branches

  // An optional number typed as text (see DriveForm for why these are text inputs).
  const cgpa = checkOptionalNumber('Minimum CGPA', values.minCgpa)
  if (cgpa) errors['eligibility.minCgpa'] = cgpa
  else if (Number(values.minCgpa) > 10) errors['eligibility.minCgpa'] = 'Minimum CGPA must be between 0 and 10'
  return errors
}

// Form values -> what the API expects (real numbers, null for an empty optional field).
export function toPayload(values) {
  return {
    company: values.company.trim(),
    role: values.role.trim(),
    ctcLPA: values.ctcLPA.trim() === '' ? null : Number(values.ctcLPA),
    stipendPerMonth: values.stipendPerMonth.trim() === '' ? null : Number(values.stipendPerMonth),
    applyDeadline: values.applyDeadline,
    testDate: values.testDate || null,
    hasCodingTest: values.hasCodingTest,
    link: values.link.trim(),
    description: values.description.trim(),
    eligibility: {
      branches: BRANCHES.filter((code) => values.branches.includes(code)),
      minCgpa: values.minCgpa.trim() === '' ? null : Number(values.minCgpa),
    },
  }
}
