import { useRef, useState } from 'react'
import { LEVELS, TOPICS } from '../../constants'
import { formatLevel, formatTopic } from '../../utils/format'
import ErrorMessage from '../ErrorMessage'

function toValues(item) {
  return {
    title: item?.title ?? '',
    link: item?.link ?? '',
    topic: item?.topic ?? '',
    level: item?.level ?? '',
    number: item?.number != null ? String(item.number) : '',
    companies: item?.companies ?? '',
    notes: item?.notes ?? '',
  }
}

// The same rules as the server (models/ProblemSet.js). Returns { field: message }.
function validate(values) {
  const errors = {}
  const title = values.title.trim()
  if (!title) errors.title = 'Title is required'
  else if (title.length < 2) errors.title = 'Title must be at least 2 characters'
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters'
  if (values.link.trim() && !/^https?:\/\//.test(values.link.trim())) errors.link = 'Link must start with http:// or https://'
  if (!values.topic) errors.topic = 'Topic is required'
  if (!values.level) errors.level = 'Level is required'
  if (values.number.trim() && !/^[1-9]\d*$/.test(values.number.trim())) errors.number = 'Number must be a whole number, 1 or more'
  if (values.companies.length > 300) errors.companies = 'Companies must be at most 300 characters'
  if (values.notes.length > 500) errors.notes = 'Notes must be at most 500 characters'
  return errors
}

// Add a question to a set, or change one. All the text is sent as typed (trimmed); an emptied box
// is sent as "" and the server clears that field.
//   item      the item being edited, or null to add a new one
//   onSubmit  async (payload) => ...; if it throws, the message (or field details) is shown
//   onCancel  called by the Cancel button
function SetItemForm({ item, onSubmit, onCancel }) {
  const [values, setValues] = useState(toValues(item))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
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
      await onSubmit({
        title: values.title.trim(),
        link: values.link.trim(),
        topic: values.topic,
        level: values.level,
        number: values.number.trim(),
        companies: values.companies.trim(),
        notes: values.notes.trim(),
      })
    } catch (err) {
      if (err.details && typeof err.details === 'object') setErrors(err.details)
      else setSubmitError(err.message)
      submittingRef.current = false
      setBusy(false)
    }
  }

  function field(name, label, input, hint) {
    return (
      <div className="field">
        <label htmlFor={`item-${name}`}>{label}</label>
        {input}
        {errors[name] ? <p className="field-error">{errors[name]}</p> : hint && <p className="field-hint">{hint}</p>}
      </div>
    )
  }
  const common = (name) => ({
    id: `item-${name}`,
    name,
    value: values[name],
    onChange: handleChange,
    'aria-invalid': errors[name] ? 'true' : undefined,
  })

  return (
    <form className="form" onSubmit={handleSubmit} noValidate aria-label={item ? 'Edit question' : 'Add a question'}>
      <h3>{item ? 'Edit question' : 'Add a question'}</h3>
      {submitError && <ErrorMessage message={submitError} />}
      <div className="form-grid">
        {field('title', 'Title', <input type="text" {...common('title')} />)}
        {field('link', 'Link', <input type="text" {...common('link')} />, 'Optional. Starts with http:// or https://')}
        {field(
          'topic',
          'Topic',
          <select {...common('topic')}>
            <option value="">Choose a topic</option>
            {TOPICS.map((t) => (
              <option key={t} value={t}>
                {formatTopic(t)}
              </option>
            ))}
          </select>,
        )}
        {field(
          'level',
          'Level',
          <select {...common('level')}>
            <option value="">Choose a level</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {formatLevel(l)}
              </option>
            ))}
          </select>,
        )}
        {field('number', '#', <input type="text" inputMode="numeric" {...common('number')} />, 'Optional. The number in the sheet.')}
        {field('companies', 'Companies', <input type="text" {...common('companies')} />, 'Optional. Up to 300 characters.')}
        {field('notes', 'Remarks', <textarea rows="2" {...common('notes')} />, 'Optional. Up to 500 characters.')}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : item ? 'Save question' : 'Add question'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default SetItemForm
