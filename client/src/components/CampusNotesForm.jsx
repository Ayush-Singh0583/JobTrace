import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from './ErrorMessage'
import SourceTag from './SourceTag'

// The edit form of a tracked campus drive. The placement office owns the details, so the student
// can edit only their notes here (the stage is changed on the drive's page, where the 8 LPA question is asked).
//   drive     the tracked campus drive
//   onSubmit  async function that saves { notes }. If it throws, the message is shown.
function CampusNotesForm({ drive, onSubmit }) {
  const [notes, setNotes] = useState(drive.notes ?? '')
  const [error, setError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return
    if (notes.length > 500) {
      setError('Notes must be at most 500 characters')
      return
    }
    submittingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      await onSubmit({ notes: notes.trim() })
    } catch (err) {
      setSubmitError(err.message)
      submittingRef.current = false
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <p>
        <strong>{drive.company}</strong> – {drive.role} <SourceTag drive={drive} />
      </p>
      <p className="card-note">The placement office manages this drive's details. Only your notes can be edited.</p>
      {submitError && <ErrorMessage message={submitError} />}
      <div className="field">
        <label htmlFor="campus-notes">Notes</label>
        <textarea
          id="campus-notes"
          rows="4"
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value)
            setError('')
          }}
          aria-invalid={error ? 'true' : undefined}
        />
        {error ? <p className="field-error">{error}</p> : <p className="field-hint">{notes.length} / 500 characters</p>}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save notes'}
        </button>
        <Link to="/drives" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  )
}

export default CampusNotesForm
