import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from '../ErrorMessage'
import { toDateInputValue } from '../../utils/format'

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
  branches: '', // typed as text, "ISE, CSE"
  minCgpa: '',
}

// Turns a campus drive from the API into form values (everything is text, or true/false).
function toFormValues(drive) {
  if (!drive) return EMPTY_VALUES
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
    branches: (drive.eligibility?.branches ?? []).join(', '),
    minCgpa: drive.eligibility?.minCgpa != null ? String(drive.eligibility.minCgpa) : '',
  }
}

function checkName(label, value) {
  const text = value.trim()
  if (!text) return `${label} is required`
  if (text.length < 2) return `${label} must be at least 2 characters`
  if (text.length > 80) return `${label} must be at most 80 characters`
  return ''
}

// An optional number typed as text (see DriveForm for why these are text inputs).
function checkOptionalNumber(label, value) {
  const text = value.trim()
  if (text === '') return ''
  if (!/^-?\d+(\.\d+)?$/.test(text)) return `${label} must be a number, like 8 or 7.5`
  if (Number(text) < 0) return `${label} cannot be negative`
  return ''
}

// The branch names typed as "ISE, CSE": trimmed, no empty names.
function parseBranches(text) {
  return text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
}

// The same rules as the server (models/CampusDrive.js). Returns { field: message }.
function validate(values) {
  const errors = {}
  const company = checkName('Company', values.company)
  if (company) errors.company = company
  const role = checkName('Role', values.role)
  if (role) errors.role = role

  const ctc = checkOptionalNumber('CTC', values.ctcLPA)
  if (ctc) errors.ctcLPA = ctc
  else if (Number(values.ctcLPA) > 100) errors.ctcLPA = 'CTC cannot be more than 100 LPA'
  const stipend = checkOptionalNumber('Stipend', values.stipendPerMonth)
  if (stipend) errors.stipendPerMonth = stipend

  if (!values.applyDeadline) errors.applyDeadline = 'Apply deadline is required'
  if (values.link.trim() && !/^https?:\/\//.test(values.link.trim())) errors.link = 'Link must start with http:// or https://'
  if (values.description.length > 2000) errors.description = 'Description must be at most 2000 characters'

  const branches = parseBranches(values.branches)
  if (branches.length > 20) errors['eligibility.branches'] = 'At most 20 branches'
  else if (branches.some((b) => b.length > 40)) errors['eligibility.branches'] = 'A branch name must be at most 40 characters'

  const cgpa = checkOptionalNumber('Minimum CGPA', values.minCgpa)
  if (cgpa) errors['eligibility.minCgpa'] = cgpa
  else if (Number(values.minCgpa) > 10) errors['eligibility.minCgpa'] = 'Minimum CGPA must be between 0 and 10'
  return errors
}

// Form values -> what the API expects (real numbers, null for an empty optional field).
function toPayload(values) {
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
      branches: parseBranches(values.branches),
      minCgpa: values.minCgpa.trim() === '' ? null : Number(values.minCgpa),
    },
  }
}

// Add or edit a campus drive.
//   drive        the drive being edited, or null to add a new one
//   onSubmit     async (payload) => ...; if it throws, the message (or field details) is shown
//   submitLabel  text of the Save button
//   cancelTo     where Cancel goes
function CampusDriveForm({ drive, onSubmit, submitLabel, cancelTo }) {
  const [values, setValues] = useState(toFormValues(drive))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false) // changes instantly, so two fast clicks cannot save twice

  function handleChange(event) {
    const { name, value, type, checked } = event.target
    setValues({ ...values, [name]: type === 'checkbox' ? checked : value })
    if (errors[name]) setErrors({ ...errors, [name]: '' })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return
    const found = validate(values)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }
    submittingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      await onSubmit(toPayload(values))
    } catch (err) {
      if (err.details && typeof err.details === 'object') setErrors(err.details)
      else setSubmitError(err.message)
    } finally {
      submittingRef.current = false
      setBusy(false)
    }
  }

  function field(name, label, input, hint, errorKey = name) {
    return (
      <div className="field">
        <label htmlFor={`cd-${name}`}>{label}</label>
        {input}
        {errors[errorKey] ? <p className="field-error">{errors[errorKey]}</p> : hint && <p className="field-hint">{hint}</p>}
      </div>
    )
  }
  const common = (name, errorKey = name) => ({
    id: `cd-${name}`,
    name,
    value: values[name],
    onChange: handleChange,
    'aria-invalid': errors[errorKey] ? 'true' : undefined,
  })

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}
      <div className="form-grid">
        {field('company', 'Company', <input type="text" {...common('company')} />)}
        {field('role', 'Role', <input type="text" {...common('role')} />)}
        {field('ctcLPA', 'CTC (LPA)', <input type="text" inputMode="decimal" {...common('ctcLPA')} />, 'Optional. At 8 LPA or more students see the cap warning.')}
        {field('stipendPerMonth', 'Stipend per month (₹)', <input type="text" inputMode="decimal" {...common('stipendPerMonth')} />, 'Optional.')}
        {field('applyDeadline', 'Apply deadline', <input type="date" {...common('applyDeadline')} />)}
        {field('testDate', 'Test date', <input type="date" {...common('testDate')} />, 'Optional.')}
        {field('link', 'Link', <input type="text" {...common('link')} />, 'Optional. Starts with http:// or https://')}
        {field('branches', 'Eligible branches', <input type="text" {...common('branches', 'eligibility.branches')} />, 'Separate with commas, like ISE, CSE. Empty means every branch.', 'eligibility.branches')}
        {field('minCgpa', 'Minimum CGPA', <input type="text" inputMode="decimal" {...common('minCgpa', 'eligibility.minCgpa')} />, 'Optional, 0 to 10. Empty means any CGPA.', 'eligibility.minCgpa')}
      </div>
      <div className="field">
        <label className="checkbox-label">
          <input type="checkbox" name="hasCodingTest" checked={values.hasCodingTest} onChange={handleChange} />
          This drive has a coding test
        </label>
      </div>
      {field(
        'description',
        'Description',
        <textarea rows="4" {...common('description')} />,
        `${values.description.length} / 2000 characters`
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        <Link to={cancelTo} className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  )
}

export default CampusDriveForm
