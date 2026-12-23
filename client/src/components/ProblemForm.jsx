import { useEffect, useRef, useState } from 'react'
import ErrorMessage from './ErrorMessage'
import FormField from './FormField'
import QuestionFields from './QuestionFields'
import { PROBLEM_STATUSES } from '../constants'
import { formatStatus, todayInputValue } from '../utils/format'
import { emptyValues, toFormValues, toPayload, validate } from '../utils/problemValidation'

// One form for logging a new problem and for editing an existing one.
//   problem   the problem being edited, or null when logging a new one
//   onSubmit  async function that saves the data. If it throws, we show the error.
//   onCancel  only used when editing: called by the Cancel button
function ProblemForm({ problem, onSubmit, onCancel }) {
  const isEdit = Boolean(problem)
  const [values, setValues] = useState(() => toFormValues(problem))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [notice, setNotice] = useState('') // "Logged ..." message after a successful add
  // A ref changes instantly (state does not), so two fast clicks cannot both start a save.
  const isSubmittingRef = useRef(false)
  const titleRef = useRef(null) // the title input, so we can move the keyboard focus to it

  // The page gives this form a new key for each problem being edited, so it starts fresh
  // (mounts) every time Edit is clicked. Moving the focus to the first field then lets a
  // keyboard or screen reader user start typing, instead of being left on the Edit button
  // far down the page. It does nothing for the plain "log a problem" form.
  useEffect(() => {
    if (isEdit) {
      titleRef.current.focus()
    }
  }, [isEdit])

  function handleChange(event) {
    const { name, value } = event.target
    const next = { ...values, [name]: value }
    // Moving a problem off the to-do list: start the date at today, so the field is not empty.
    if (name === 'status' && value !== 'todo' && !next.solvedOn) {
      next.solvedOn = todayInputValue()
    }
    setValues(next)
    // Typing in a field clears that field's error and the old success message.
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' })
    }
    setNotice('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmittingRef.current) return // a second click while saving does nothing

    const foundErrors = validate(values)
    if (Object.keys(foundErrors).length > 0) {
      setErrors(foundErrors)
      setSubmitError('')
      return
    }

    isSubmittingRef.current = true
    setSaving(true)
    setSubmitError('')
    setNotice('')
    try {
      await onSubmit(toPayload(values))
      if (!isEdit) {
        // This form stays on the page, so empty it, ready for the next problem.
        setNotice(`Logged "${values.title.trim()}".`)
        setValues(emptyValues())
        setErrors({})
      }
    } catch (err) {
      if (err.status === 400 && err.details) {
        setErrors(err.details)
        setSubmitError('Some fields need fixing. Check the messages below.')
      } else {
        setSubmitError(err.message)
      }
    } finally {
      // Unlike DriveForm, this form does not navigate away, so it is always ready again.
      isSubmittingRef.current = false
      setSaving(false)
    }
  }

  function inputProps(name) {
    return { name, value: values[name], onChange: handleChange, error: errors[name] }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}
      {notice && (
        <p className="success-note" role="status">
          {notice}
        </p>
      )}

      <div className="form-grid">
        <QuestionFields titleRef={titleRef} fieldProps={inputProps}>
          <FormField label="Status" as="select" {...inputProps('status')} hint="Only solved problems count in your stats.">
            {PROBLEM_STATUSES.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </FormField>

          {/* A problem on the to-do list has no date yet, so the field is only shown for the others.
              max stops the date picker from offering days in the future. */}
          {values.status !== 'todo' && (
            <FormField label="Date" type="date" max={todayInputValue()} {...inputProps('solvedOn')} />
          )}
        </QuestionFields>

        <FormField label="Minutes taken" inputMode="numeric" {...inputProps('minutesTaken')} hint="Optional. 1 to 300." />
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Log problem'}
        </button>
        {isEdit && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

export default ProblemForm
