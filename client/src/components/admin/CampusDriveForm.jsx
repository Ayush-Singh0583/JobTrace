import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from '../ErrorMessage'
import FormField from '../FormField'
import BranchCheckboxes from './BranchCheckboxes'
import { branchError, toFormValues, toPayload, validate } from '../../utils/campusDriveValidation'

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
    const key = name === 'minCgpa' ? 'eligibility.minCgpa' : name
    if (errors[key]) setErrors({ ...errors, [key]: '' })
  }

  function changeBranches(branches) {
    setValues({ ...values, branches })
    setErrors({ ...errors, 'eligibility.branches': '' })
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

  const common = (name, errorKey = name) => ({
    id: `cd-${name}`,
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[errorKey],
  })

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}
      <div className="form-grid">
        <FormField label="Company" {...common('company')} />
        <FormField label="Role" {...common('role')} />
        <FormField label="CTC (LPA)" inputMode="decimal" {...common('ctcLPA')} hint="Optional. At 8 LPA or more students see the cap warning." />
        <FormField label="Stipend per month (₹)" inputMode="decimal" {...common('stipendPerMonth')} hint="Optional." />
        <FormField label="Apply deadline" type="date" {...common('applyDeadline')} />
        <FormField label="Test date" type="date" {...common('testDate')} hint="Optional." />
        <FormField label="Link" inputMode="url" {...common('link')} hint="Optional. Starts with http:// or https://" />
        <FormField label="Minimum CGPA" inputMode="decimal" {...common('minCgpa', 'eligibility.minCgpa')} hint="Optional, 0 to 10. Empty means any CGPA." />
      </div>
      <BranchCheckboxes
        values={values.branches}
        onChange={changeBranches}
        error={errors['eligibility.branches'] || branchError(values.branches)}
        disabled={busy}
      />
      <div className="field">
        <label className="checkbox-label">
          <input type="checkbox" name="hasCodingTest" checked={values.hasCodingTest} onChange={handleChange} />
          This drive has a coding test
        </label>
      </div>
      <FormField label="Description" as="textarea" rows="4" {...common('description')} hint={`${values.description.length} / 2000 characters`} />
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
