// The rules for the student profile. The same rules as the server (models/Profile.js), so the form
// can show a message before anything is sent. The server checks everything again.

export const PROFILE_FIELDS = ['fullName', 'usn', 'branch', 'phone', 'cgpa', 'tenthPercent', 'twelfthPercent']

export const EMPTY_PROFILE = {
  fullName: '',
  usn: '',
  branch: '',
  phone: '',
  cgpa: '',
  tenthPercent: '',
  twelfthPercent: '',
}

// A profile from the API (or null) -> form values. Every value is text, because that is what inputs hold.
export function toFormValues(profile) {
  if (!profile) return EMPTY_PROFILE
  return {
    fullName: profile.fullName ?? '',
    usn: profile.usn ?? '',
    branch: profile.branch ?? '',
    phone: profile.phone ?? '',
    cgpa: profile.cgpa != null ? String(profile.cgpa) : '',
    tenthPercent: profile.tenthPercent != null ? String(profile.tenthPercent) : '',
    twelfthPercent: profile.twelfthPercent != null ? String(profile.twelfthPercent) : '',
  }
}

// A number typed as text, from 0 up to `max`, with at most 2 decimals (8, 8.5, 8.75). '' means missing.
function checkNumber(label, text, max) {
  const value = text.trim()
  if (value === '') return `${label} is required`
  if (!/^\d+(\.\d+)?$/.test(value)) return `${label} must be a number, like 8.5`
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return `${label} can have at most 2 decimal places`
  if (Number(value) > max) return `${label} must be between 0 and ${max}`
  return ''
}

// Returns { field: message } for every field that breaks a rule. {} means the profile is fine.
export function validateProfile(values) {
  const errors = {}

  const name = values.fullName.trim()
  if (!name) errors.fullName = 'Full name is required'
  else if (name.length < 2) errors.fullName = 'Full name must be at least 2 characters'
  else if (name.length > 80) errors.fullName = 'Full name must be at most 80 characters'

  const usn = values.usn.trim()
  if (!usn) errors.usn = 'USN is required'
  else if (!/^[A-Za-z0-9]{6,20}$/.test(usn)) errors.usn = 'USN must be 6 to 20 letters and digits, like 1RV23IS001'

  const branch = values.branch.trim()
  if (!branch) errors.branch = 'Branch is required'
  else if (branch.length < 2) errors.branch = 'Branch must be at least 2 characters'
  else if (branch.length > 40) errors.branch = 'Branch must be at most 40 characters'

  const phone = values.phone.trim()
  if (!phone) errors.phone = 'Phone is required'
  else if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Phone must be a 10-digit Indian mobile number'

  const cgpa = checkNumber('CGPA', values.cgpa, 10)
  if (cgpa) errors.cgpa = cgpa
  const tenth = checkNumber('10th %', values.tenthPercent, 100)
  if (tenth) errors.tenthPercent = tenth
  const twelfth = checkNumber('12th %', values.twelfthPercent, 100)
  if (twelfth) errors.twelfthPercent = twelfth

  return errors
}

// Form values (text) -> what the API expects (numbers).
export function toPayload(values) {
  return {
    fullName: values.fullName.trim(),
    usn: values.usn.trim(),
    branch: values.branch.trim(),
    phone: values.phone.trim(),
    cgpa: Number(values.cgpa),
    tenthPercent: Number(values.tenthPercent),
    twelfthPercent: Number(values.twelfthPercent),
  }
}

// The fields the placement office receives when a student applies, in the order they are shown.
// The email comes from the account. `profile` is what the API returned, `email` the account email.
export function sharedFields(profile, email) {
  return [
    ['Full name', profile.fullName],
    ['USN', profile.usn],
    ['Branch', profile.branch],
    ['Phone', profile.phone],
    ['Email', email],
    ['CGPA', profile.cgpa],
    ['10th %', profile.tenthPercent],
    ['12th %', profile.twelfthPercent],
  ]
}
