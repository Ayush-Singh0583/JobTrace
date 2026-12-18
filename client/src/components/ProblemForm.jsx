import { useEffect, useRef, useState } from 'react'
import ErrorMessage from './ErrorMessage'
import { LEVELS, PROBLEM_STATUSES, TOPICS } from '../constants'
import { capitalize, formatLevel, formatTopic, todayInputValue, toDateInputValue } from '../utils/format'

// What an empty form looks like. It is a function so "today" is worked out fresh each time.
function emptyValues() {
  return {
    title: '',
    link: '',
    topic: '',
    level: '',
    status: 'solved',
    solvedOn: todayInputValue(),
    minutesTaken: '',
  }
}

// Turns a saved problem into form values (used when editing). Every value is text.
function toFormValues(problem) {
  if (!problem) {
    return emptyValues()
  }
  return {
    title: problem.title,
    link: problem.link ?? '',
    topic: problem.topic,
    level: problem.level,
    status: problem.status,
    solvedOn: toDateInputValue(problem.solvedOn),
    minutesTaken: problem.minutesTaken != null ? String(problem.minutesTaken) : '',
  }
}

// Checks every field with the same rules as the server (see models/Problem.js).
// Returns an object like { title: "Title is required" }. Empty object = no problems.
function validate(values) {
  const errors = {}

  const title = values.title.trim()
  if (!title) errors.title = 'Title is required'
  else if (title.length < 2) errors.title = 'Title must be at least 2 characters'
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters'

  const link = values.link.trim()
  if (link && !/^https?:\/\//.test(link)) {
    errors.link = 'Link must start with http:// or https://'
  }

  if (!values.topic) errors.topic = 'Topic is required'
  if (!values.level) errors.level = 'Level is required'

  // Dates here are "2026-12-20" text, so comparing them as text compares them as dates.
  if (!values.solvedOn) errors.solvedOn = 'Solved date is required'
  else if (values.solvedOn > todayInputValue()) errors.solvedOn = 'Solved date cannot be in the future'

  // A text input, so we see exactly what was typed (a number input hides things like "1e").
  const minutes = values.minutesTaken.trim()
  if (minutes !== '') {
    if (!/^\d+$/.test(minutes)) errors.minutesTaken = 'Minutes must be a whole number, like 25'
    else if (Number(minutes) < 1 || Number(minutes) > 300) {
      errors.minutesTaken = 'Minutes must be between 1 and 300'
    }
  }

  return errors
}

// Turns form values (all text) into the data the API expects.
function toPayload(values) {
  return {
    title: values.title.trim(),
    link: values.link.trim(),
    topic: values.topic,
    level: values.level,
    status: values.status,
    solvedOn: values.solvedOn,
    minutesTaken: values.minutesTaken.trim() === '' ? null : Number(values.minutesTaken),
  }
}

// A label, the input (children) and the hint or error under it. Same idea as in DriveForm.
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

// One form for logging a new problem and for editing an existing one.
//   problem   the problem being edited, or null when logging a new one
//   onSubmit  async function that saves the data. If it throws, we show the error.
//   onCancel  only used when editing: called by the Cancel button
function ProblemForm({ problem, onSubmit, onCancel }) {
  const isEdit = Boolean(problem)
  const [values, setValues] = useState(toFormValues(problem))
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
    setValues({ ...values, [name]: value })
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
    <form className="form" onSubmit={handleSubmit} noValidate>
      {submitError && <ErrorMessage message={submitError} />}
      {notice && (
        <p className="success-note" role="status">
          {notice}
        </p>
      )}

      <div className="form-grid">
        <FormField name="title" label="Title" error={errors.title}>
          <input type="text" ref={titleRef} {...inputProps('title')} />
        </FormField>

        <FormField name="link" label="Link" error={errors.link} hint="Optional. Starts with http:// or https://">
          <input type="text" inputMode="url" {...inputProps('link')} />
        </FormField>

        <FormField name="topic" label="Topic" error={errors.topic}>
          <select {...inputProps('topic')}>
            <option value="">Choose a topic</option>
            {TOPICS.map((topic) => (
              <option key={topic} value={topic}>
                {formatTopic(topic)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField name="level" label="Level" error={errors.level}>
          <select {...inputProps('level')}>
            <option value="">Choose a level</option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {formatLevel(level)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField name="status" label="Status" error={errors.status} hint="Only solved problems count in your stats.">
          <select {...inputProps('status')}>
            {PROBLEM_STATUSES.map((status) => (
              <option key={status} value={status}>
                {capitalize(status)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField name="solvedOn" label="Date" error={errors.solvedOn}>
          {/* max stops the date picker from offering days in the future */}
          <input type="date" max={todayInputValue()} {...inputProps('solvedOn')} />
        </FormField>

        <FormField
          name="minutesTaken"
          label="Minutes taken"
          error={errors.minutesTaken}
          hint="Optional. 1 to 300."
        >
          <input type="text" inputMode="numeric" {...inputProps('minutesTaken')} />
        </FormField>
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
