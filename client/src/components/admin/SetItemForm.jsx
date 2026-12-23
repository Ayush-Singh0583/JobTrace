import { useEffect, useRef, useState } from 'react'
import { toFormValues, toPayload, validate } from '../../utils/setItemValidation'
import QuestionFields from '../QuestionFields'
import ErrorMessage from '../ErrorMessage'

// Add a question to a set, or change one. All the text is sent as typed (trimmed); an emptied box
// is sent as "" and the server clears that field.
//   item      the item being edited, or null to add a new one
//   onSubmit  async (payload) => ...; if it throws, the message (or field details) is shown
//   onCancel  called by the Cancel button
function SetItemForm({ item, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(item))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false)

  const titleRef = useRef(null)

  // Each question opens a fresh form, even when Edit was far down the table.
  useEffect(() => {
    titleRef.current.form.scrollIntoView({ block: 'start' })
    titleRef.current.focus({ preventScroll: true })
  }, [])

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
      await onSubmit(toPayload(values))
    } catch (err) {
      if (err.details && typeof err.details === 'object') setErrors(err.details)
      else setSubmitError(err.message)
      submittingRef.current = false
      setBusy(false)
    }
  }

  const common = (name) => ({
    id: `item-${name}`,
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
  })

  return (
    <form className="form set-item-form" onSubmit={handleSubmit} noValidate aria-label={item ? 'Edit question' : 'Add a question'}>
      <h3>{item ? 'Edit question' : 'Add a question'}</h3>
      {submitError && <ErrorMessage message={submitError} />}
      <div className="form-grid">
        <QuestionFields titleRef={titleRef} fieldProps={common} />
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
