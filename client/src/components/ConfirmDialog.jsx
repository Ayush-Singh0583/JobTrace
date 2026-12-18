import { useEffect, useRef } from 'react'
import ErrorMessage from './ErrorMessage'

// A pop-up that asks "are you sure?". It uses the browser's built-in <dialog> element,
// which already gives us a dark backdrop, focus trapping and the Esc key.
// Props:
//   open         true shows the dialog, false hides it
//   title        heading text
//   message      explanation text
//   confirmLabel text on the main button, e.g. "Delete drive"
//   busy         true while the action is running (disables the buttons)
//   error        an error message to show inside the dialog, if the action failed
//   onConfirm    called when the user clicks the main button
//   onCancel     called when the user clicks Cancel or presses Esc
function ConfirmDialog({ open, title, message, confirmLabel, busy = false, error = '', onConfirm, onCancel }) {
  const dialogRef = useRef(null)

  // Keep the real <dialog> in step with the "open" prop.
  // showModal() and close() are methods of the browser's dialog element.
  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Pressing Esc fires "cancel". We stop the browser closing it itself,
  // and tell the page instead, so the page stays in charge of "open".
  function handleCancelEvent(event) {
    event.preventDefault()
    if (!busy) {
      onCancel()
    }
  }

  return (
    <dialog ref={dialogRef} className="dialog" onCancel={handleCancelEvent}>
      <h2>{title}</h2>
      <p>{message}</p>
      {error && <ErrorMessage message={error} />}
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog
