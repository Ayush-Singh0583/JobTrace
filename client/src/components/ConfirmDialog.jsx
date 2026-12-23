import useDialog from '../hooks/useDialog'
import ErrorMessage from './ErrorMessage'

// A pop-up that asks "are you sure?". It uses the browser's built-in <dialog> element,
// which already gives us a dark backdrop, focus trapping and the Esc key.
// Props:
//   open         true shows the dialog, false hides it
//   title        heading text
//   message      explanation text
//   confirmLabel text on the main button, e.g. "Delete drive"
//   danger       true for destructive actions
//   busy         true while the action is running (disables the buttons)
//   error        an error message to show inside the dialog, if the action failed
//   onConfirm    called when the user clicks the main button
//   onCancel     called when the user clicks Cancel or presses Esc
function ConfirmDialog({ open, title, message, confirmLabel, danger = false, busy = false, error = '', onConfirm, onCancel }) {
  const { dialogRef, titleId, handleCancelEvent } = useDialog(open, busy, onCancel)

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} className="dialog" onCancel={handleCancelEvent}>
      <h2 id={titleId}>{title}</h2>
      <p>{message}</p>
      {error && <ErrorMessage message={error} />}
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog
