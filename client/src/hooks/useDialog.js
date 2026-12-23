import { useEffect, useId, useRef } from 'react'

export default function useDialog(open, busy, onCancel) {
  const dialogRef = useRef(null)
  const titleId = useId()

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

  return { dialogRef, titleId, handleCancelEvent }
}
