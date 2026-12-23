import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CapWarning from './CapWarning'
import ConfirmDialog from './ConfirmDialog'
import FormField from './FormField'
import ErrorMessage from './ErrorMessage'
import { STAGES } from '../constants'
import { capConfirmText, isAtOrAboveCap, needsCapConfirm } from '../utils/cap'
import { toFormValues, toPayload, validate } from '../utils/driveValidation'
import { formatStage } from '../utils/format'

// One form used for both "add" and "edit".
//   drive       the drive being edited, or null/undefined when adding
//   onSubmit    async function that saves the data. If it throws, we show the error.
//   submitLabel text on the Save button
function DriveForm({ drive, onSubmit, submitLabel }) {
  const [values, setValues] = useState(() => toFormValues(drive))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [confirmingApply, setConfirmingApply] = useState(false) // is the 8 LPA question open?
  // A ref changes instantly, while state only changes after React re-renders.
  // So two clicks in the same moment cannot both get past the check in save().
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

  // The Save button was clicked: check the fields, ask the 8 LPA question if needed, then save.
  async function handleSubmit(event) {
    event.preventDefault() // stop the browser from reloading the page

    const foundErrors = validate(values)
    if (Object.keys(foundErrors).length > 0) {
      setErrors(foundErrors)
      setSubmitError('')
      return
    }

    // Saving a drive at 8 LPA or more as "applied" needs a yes from the user first.
    // drive?.stage is the stage already saved (undefined when adding a new drive).
    if (needsCapConfirm(isAtOrAboveCap(values.ctcLPA), drive?.stage, values.stage)) {
      setConfirmingApply(true)
      return
    }

    await save()
  }

  // Sends the data to the page's onSubmit. Called straight from handleSubmit,
  // or from the dialog's "Move to Applied" button.
  async function save(confirmAboveCap = false) {
    if (isSubmittingRef.current) return // a second click while saving does nothing
    isSubmittingRef.current = true
    setSaving(true) // this one only disables the button and changes its text
    setSubmitError('')
    try {
      await onSubmit(toPayload(values, confirmAboveCap))
      // Success: the page moves away, so we leave "saving" on to block any extra clicks.
    } catch (err) {
      if (err.details?.confirmAboveCap && !confirmAboveCap) {
        setConfirmingApply(true)
      } else if (err.status === 400 && err.details) {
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

  function handleConfirmApply() {
    setConfirmingApply(false)
    save(true)
  }

  // Props shared by every input: its name, current value, and change handler.
  function inputProps(name) {
    return { name, value: values[name], onChange: handleChange, error: errors[name] }
  }

  const capText = capConfirmText(values.company.trim() || 'This drive', values.ctcLPA.trim())

  return (
    // noValidate turns off the browser's own pop-up errors, so only ours show.
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}

      <div className="form-grid">
        <FormField label="Company" {...inputProps('company')} />
        <FormField label="Role" {...inputProps('role')} />

        <div>
          <FormField label="CTC (LPA)" inputMode="decimal" {...inputProps('ctcLPA')} hint="Optional. 0 to 100." />
          {/* Warn as soon as the typed CTC reaches the cap. */}
          {isAtOrAboveCap(values.ctcLPA) && <CapWarning />}
        </div>

        <FormField label="Stipend per month (₹)" inputMode="decimal" {...inputProps('stipendPerMonth')} hint="Optional." />
        <FormField label="Apply deadline" type="date" {...inputProps('applyDeadline')} />
        <FormField label="Test date" type="date" {...inputProps('testDate')} hint="Optional." />

        <FormField label="Stage" as="select" {...inputProps('stage')}>
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {formatStage(stage)}
            </option>
          ))}
        </FormField>

        <FormField label="Link" inputMode="url" {...inputProps('link')} hint="Optional. Starts with http:// or https://" />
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

      <FormField label="Notes" as="textarea" rows="4" {...inputProps('notes')} hint={`${values.notes.length} / 500 characters`} />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        <Link to="/drives" className="btn btn-secondary">
          Cancel
        </Link>
      </div>

      <ConfirmDialog
        open={confirmingApply}
        title={capText.title}
        message={capText.message}
        confirmLabel={capText.confirmLabel}
        onConfirm={handleConfirmApply}
        onCancel={() => setConfirmingApply(false)}
      />
    </form>
  )
}

export default DriveForm
