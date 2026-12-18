import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from './ErrorMessage'
import { STAGES } from '../constants'
import { formatStage, toDateInputValue } from '../utils/format'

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
// "?? ''" means: if the value is missing (null or undefined), use an empty string.
function toFormValues(drive) {
  if (!drive) {
    return EMPTY_VALUES
  }
  return {
    company: drive.company,
    role: drive.role,
    ctcLPA: drive.ctcLPA ?? '',
    stipendPerMonth: drive.stipendPerMonth ?? '',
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

// Checks every field with the same rules as the server (see models/Drive.js).
// Returns an object like { company: "Company is required" }. Empty object = no problems.
function validate(values) {
  const errors = {}

  const companyError = checkName('Company', values.company)
  if (companyError) errors.company = companyError

  const roleError = checkName('Role', values.role)
  if (roleError) errors.role = roleError

  if (values.ctcLPA !== '') {
    const ctc = Number(values.ctcLPA)
    if (Number.isNaN(ctc)) errors.ctcLPA = 'CTC must be a number'
    else if (ctc < 0) errors.ctcLPA = 'CTC cannot be negative'
    else if (ctc > 100) errors.ctcLPA = 'CTC cannot be more than 100 LPA'
  }

  if (values.stipendPerMonth !== '') {
    const stipend = Number(values.stipendPerMonth)
    if (Number.isNaN(stipend)) errors.stipendPerMonth = 'Stipend must be a number'
    else if (stipend < 0) errors.stipendPerMonth = 'Stipend cannot be negative'
  }

  if (!values.applyDeadline) {
    errors.applyDeadline = 'Apply deadline is required'
  }

  const link = values.link.trim()
  if (link && !/^https?:\/\//.test(link)) {
    errors.link = 'Link must start with http:// or https://'
  }

  if (values.notes.length > 500) {
    errors.notes = 'Notes must be at most 500 characters'
  }

  return errors
}

// Turns form values (all text) into the data the API expects (real numbers, null for empty).
function toPayload(values) {
  return {
    company: values.company.trim(),
    role: values.role.trim(),
    ctcLPA: values.ctcLPA === '' ? null : Number(values.ctcLPA),
    stipendPerMonth: values.stipendPerMonth === '' ? null : Number(values.stipendPerMonth),
    applyDeadline: values.applyDeadline,
    testDate: values.testDate || null,
    stage: values.stage,
    hasCodingTest: values.hasCodingTest,
    link: values.link.trim(),
    notes: values.notes.trim(),
  }
}

// A label, the input (passed in as children) and the error message under it.
// htmlFor/id connect the label to the input, so clicking the label focuses the input.
function FormField({ name, label, error, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

// One form used for both "add" and "edit".
//   drive       the drive being edited, or null/undefined when adding
//   onSubmit    async function that saves the data. If it throws, we show the error.
//   submitLabel text on the Save button
function DriveForm({ drive, onSubmit, submitLabel }) {
  const [values, setValues] = useState(toFormValues(drive))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  // A ref changes instantly, while state only changes after React re-renders.
  // So two clicks in the same moment cannot both get past the check in handleSubmit.
  const isSubmittingRef = useRef(false)

  // Runs on every keystroke. e.target is the input that changed.
  // Checkboxes use "checked", everything else uses "value".
  function handleChange(event) {
    const { name, type, value, checked } = event.target
    setValues({ ...values, [name]: type === 'checkbox' ? checked : value })
    // Typing in a field clears that field's error straight away.
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' })
    }
  }

  async function handleSubmit(event) {
    event.preventDefault() // stop the browser from reloading the page
    if (isSubmittingRef.current) return // a second click while saving does nothing

    const foundErrors = validate(values)
    if (Object.keys(foundErrors).length > 0) {
      setErrors(foundErrors)
      setSubmitError('')
      return
    }

    isSubmittingRef.current = true
    setSaving(true) // this one only disables the button and changes its text
    setSubmitError('')
    try {
      await onSubmit(toPayload(values))
      // Success: the page moves away, so we leave "saving" on to block any extra clicks.
    } catch (err) {
      if (err.status === 400 && err.details) {
        // The server found field problems our checks missed. Show them under the fields.
        setErrors(err.details)
        setSubmitError('Some fields need fixing. Check the messages below.')
      } else {
        setSubmitError(err.message)
      }
      isSubmittingRef.current = false // the user may fix things and try again
      setSaving(false)
    }
  }

  // Props shared by every input: its name, current value, and change handler.
  // aria-invalid / aria-describedby tell screen readers about the error under the field.
  function inputProps(name) {
    return {
      id: name,
      name,
      value: values[name],
      onChange: handleChange,
      'aria-invalid': errors[name] ? 'true' : 'false',
      'aria-describedby': errors[name] ? `${name}-error` : undefined,
    }
  }

  return (
    // noValidate turns off the browser's own pop-up errors, so only ours show.
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}

      <div className="form-grid">
        <FormField name="company" label="Company" error={errors.company}>
          <input type="text" {...inputProps('company')} />
        </FormField>

        <FormField name="role" label="Role" error={errors.role}>
          <input type="text" {...inputProps('role')} />
        </FormField>

        <FormField name="ctcLPA" label="CTC (LPA)" error={errors.ctcLPA} hint="Optional. 0 to 100.">
          <input type="number" step="any" {...inputProps('ctcLPA')} />
        </FormField>

        <FormField
          name="stipendPerMonth"
          label="Stipend per month (₹)"
          error={errors.stipendPerMonth}
          hint="Optional."
        >
          <input type="number" step="any" {...inputProps('stipendPerMonth')} />
        </FormField>

        <FormField name="applyDeadline" label="Apply deadline" error={errors.applyDeadline}>
          <input type="date" {...inputProps('applyDeadline')} />
        </FormField>

        <FormField name="testDate" label="Test date" error={errors.testDate} hint="Optional.">
          <input type="date" {...inputProps('testDate')} />
        </FormField>

        <FormField name="stage" label="Stage" error={errors.stage}>
          <select {...inputProps('stage')}>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {formatStage(stage)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField name="link" label="Link" error={errors.link} hint="Optional. Starts with http:// or https://">
          <input type="text" inputMode="url" {...inputProps('link')} />
        </FormField>
      </div>

      <div className="field">
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="hasCodingTest"
            checked={values.hasCodingTest}
            onChange={handleChange}
          />
          This drive has a coding test
        </label>
      </div>

      <FormField
        name="notes"
        label="Notes"
        error={errors.notes}
        hint={`${values.notes.length} / 500 characters`}
      >
        <textarea rows="4" {...inputProps('notes')} />
      </FormField>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        <Link to="/drives" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  )
}

export default DriveForm
