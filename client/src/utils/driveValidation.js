import { toDateInputValue } from './format.js'

// What an empty form looks like. Inputs always hold text, so numbers start as ''.
const EMPTY_VALUES = {
  company: '',
  role: '',
  ctcLPA: '',
  stipendPerMonth: '',
  applyDeadline: '',
  testDate: '',
  stage: 'interested',
  hasCodingTest: false,
  link: '',
  notes: '',
}

// Turns a drive from the API into form values (used when editing).
// Every value must be text (or true/false for the checkbox), because that is what inputs hold.
// "?? ''" means: if the value is missing (null or undefined), use an empty string.
export function toFormValues(drive) {
  if (!drive) {
    return EMPTY_VALUES
  }
  return {
    company: drive.company,
    role: drive.role,
    ctcLPA: drive.ctcLPA != null ? String(drive.ctcLPA) : '',
    stipendPerMonth: drive.stipendPerMonth != null ? String(drive.stipendPerMonth) : '',
    applyDeadline: toDateInputValue(drive.applyDeadline),
    testDate: toDateInputValue(drive.testDate),
    stage: drive.stage,
    hasCodingTest: drive.hasCodingTest,
    link: drive.link ?? '',
    notes: drive.notes ?? '',
  }
}

// Checks company/role. Returns an error message, or '' when the text is fine.
function checkName(label, value) {
  const text = value.trim()
  if (!text) return `${label} is required`
  if (text.length < 2) return `${label} must be at least 2 characters`
  if (text.length > 80) return `${label} must be at most 80 characters`
  return ''
}

// Checks an optional number typed as text. Returns an error message, or '' when fine.
// The number fields are plain text inputs on purpose. A browser "number" input hides
// bad text like "1e" (it reports an empty value), so the form would silently save nothing.
// With a text input we always see exactly what the user typed.
// The pattern allows: 8, 7.5, -1 (an optional minus, digits, optionally a dot and digits).
export function checkOptionalNumber(label, value) {
  const text = value.trim()
  if (text === '') return '' // optional, so empty is fine
  if (!/^-?\d+(\.\d+)?$/.test(text)) return `${label} must be a number, like 8 or 7.5`
  if (Number(text) < 0) return `${label} cannot be negative`
  return ''
}

// Checks every field with the same rules as the server (see models/Drive.js).
// Returns an object like { company: "Company is required" }. Empty object = no problems.
export function validateDriveFields(values) {
  const errors = {}

  const companyError = checkName('Company', values.company)
  if (companyError) errors.company = companyError

  const roleError = checkName('Role', values.role)
  if (roleError) errors.role = roleError

  const ctcError = checkOptionalNumber('CTC', values.ctcLPA)
  if (ctcError) errors.ctcLPA = ctcError
  else if (Number(values.ctcLPA) > 100) errors.ctcLPA = 'CTC cannot be more than 100 LPA'

  const stipendError = checkOptionalNumber('Stipend', values.stipendPerMonth)
  if (stipendError) errors.stipendPerMonth = stipendError

  if (!values.applyDeadline) {
    errors.applyDeadline = 'Apply deadline is required'
  }

  const link = values.link.trim()
  if (link && !/^https?:\/\//.test(link)) {
    errors.link = 'Link must start with http:// or https://'
  }

  return errors
}

export function validate(values) {
  const errors = validateDriveFields(values)
  if (values.notes.length > 500) {
    errors.notes = 'Notes must be at most 500 characters'
  }

  return errors
}

// Turns form values (all text) into the data the API expects (real numbers, null for empty).
export function toPayload(values, confirmAboveCap = false) {
  const payload = {
    company: values.company.trim(),
    role: values.role.trim(),
    ctcLPA: values.ctcLPA.trim() === '' ? null : Number(values.ctcLPA),
    stipendPerMonth: values.stipendPerMonth.trim() === '' ? null : Number(values.stipendPerMonth),
    applyDeadline: values.applyDeadline,
    testDate: values.testDate || null,
    stage: values.stage,
    hasCodingTest: values.hasCodingTest,
    link: values.link.trim(),
    notes: values.notes.trim(),
  }
  if (confirmAboveCap) payload.confirmAboveCap = true
  return payload
}
