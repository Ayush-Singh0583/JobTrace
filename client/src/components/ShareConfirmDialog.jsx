import { useEffect, useRef } from 'react'
import ErrorMessage from './ErrorMessage'
import CapWarning from './CapWarning'
import { sharedFields } from '../utils/profileValidation'

// "Apply via placement office": shows EXACTLY which details the office will receive, and asks to confirm.
// It uses the browser's <dialog> element like ConfirmDialog.
//   open       true shows the dialog
//   drive      the campus drive being applied to
//   profile    the student's saved profile
//   email      the account email (part of what is shared)
//   busy       true while the application is being sent
//   error      an error to show inside the dialog
//   onConfirm  called by "Share and apply"
//   onCancel   called by Cancel or Esc
function ShareConfirmDialog({ open, drive, profile, email, busy = false, error = '', onConfirm, onCancel }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleCancelEvent(event) {
    event.preventDefault()
    if (!busy) onCancel()
  }

  return (
    <dialog ref={dialogRef} className="dialog dialog-wide" onCancel={handleCancelEvent}>
      <h2>Share your details with the placement office?</h2>
      {drive && profile && (
        <>
          <p>
            Applying to <strong>{drive.company}</strong> – {drive.role} sends the placement office a copy of these
            details:
          </p>
          <dl className="share-list">
            {sharedFields(profile, email).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {drive.isAboveCap && <CapWarning />}
          <p>
            Nothing else is shared: not your drives, stages, notes or practice problems. The copy is sent now. Later
            changes to your profile are not sent. This drive is also added to your drives as Applied.
          </p>
        </>
      )}
      {error && <ErrorMessage message={error} />}
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={busy}>
          {busy ? 'Applying…' : 'Share and apply'}
        </button>
      </div>
    </dialog>
  )
}

export default ShareConfirmDialog
